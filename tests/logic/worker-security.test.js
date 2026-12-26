import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import worker from '../../workers/src/index.js';

function makeEnv(extra = {}) {
  const kv = new Map();
  return {
    kv,
    env: {
      STRIPE_WEBHOOK_SECRET: 'whsec_test',
      STRIPE_ALLOWLIST: '',
      LICENSES: {
        async get(k) { return kv.get(k) ?? null; },
        async put(k, v) { kv.set(k, v); },
        async delete(k) { kv.delete(k); }
      },
      ...extra
    }
  };
}

function signedWebhook(payloadObj, secret) {
  const body = JSON.stringify(payloadObj);
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
  return new Request('https://worker.test/webhook/stripe', {
    method: 'POST',
    headers: { 'Stripe-Signature': `t=${ts},v1=${sig}` },
    body
  });
}

function postJson(path, body, ip = '198.51.100.1') {
  return new Request(`https://worker.test${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify(body)
  });
}

describe('stripe webhook hardening', () => {
  it('returns 500 when webhook secret is missing and 400 on invalid signature', async () => {
    const { env } = makeEnv({ STRIPE_WEBHOOK_SECRET: '' });
    const missing = await worker.fetch(new Request('https://worker.test/webhook/stripe', { method: 'POST', body: '{}' }), env);
    assert.equal(missing.status, 500);

    const { env: env2 } = makeEnv();
    const bad = await worker.fetch(
      new Request('https://worker.test/webhook/stripe', {
        method: 'POST',
        headers: { 'Stripe-Signature': `t=${Math.floor(Date.now() / 1000)},v1=deadbeef` },
        body: '{}'
      }),
      env2
    );
    assert.equal(bad.status, 400);
  });

  it('ignores failed and unpaid events and grants only paid ones', async () => {
    const { env, kv } = makeEnv();

    const failed = await worker.fetch(
      signedWebhook({
        id: 'evt_fail',
        type: 'payment_intent.payment_failed',
        data: { object: { object: 'payment_intent', status: 'requires_payment_method', receipt_email: 'fail@example.com' } }
      }, env.STRIPE_WEBHOOK_SECRET),
      env
    );
    assert.equal(failed.status, 200);
    assert.equal(kv.get('stripe-email:fail@example.com'), undefined);

    const unpaidSession = await worker.fetch(
      signedWebhook({
        id: 'evt_unpaid',
        type: 'checkout.session.completed',
        data: { object: { object: 'checkout.session', status: 'complete', payment_status: 'unpaid', customer_email: 'pending@example.com' } }
      }, env.STRIPE_WEBHOOK_SECRET),
      env
    );
    assert.equal(unpaidSession.status, 200);
    assert.equal(kv.get('stripe-email:pending@example.com'), undefined);

    const paid = await worker.fetch(
      signedWebhook({
        id: 'evt_paid',
        type: 'payment_intent.succeeded',
        data: { object: { object: 'payment_intent', status: 'succeeded', receipt_email: 'buyer@example.com' } }
      }, env.STRIPE_WEBHOOK_SECRET),
      env
    );
    assert.equal(paid.status, 200);
    assert.equal(kv.get('stripe-email:buyer@example.com'), '1');
  });
});

describe('stripe restore rate limiting', () => {
  it('rate-limits /register-stripe-license and failed /activate-stripe attempts by email', async () => {
    const { env } = makeEnv();
    for (let i = 0; i < 10; i++) {
      const res = await worker.fetch(postJson('/register-stripe-license', { extensionId: `qn_${i}`, email: 'x@example.com' }), env);
      assert.equal(res.status, 200);
    }
    const blockedRegister = await worker.fetch(postJson('/register-stripe-license', { extensionId: 'qn_10', email: 'x@example.com' }), env);
    assert.equal(blockedRegister.status, 429);
    assert.equal((await blockedRegister.json()).code, 'rate_limited');

    const blockedActivate = await worker.fetch(postJson('/activate-stripe', { extensionId: 'qn_11', email: 'x@example.com' }), env);
    assert.equal(blockedActivate.status, 429);
    assert.equal((await blockedActivate.json()).code, 'rate_limited');
  });

  it('rate-limits repeated lookups across emails from the same IP', async () => {
    const { env } = makeEnv();
    for (let i = 0; i < 30; i++) {
      const res = await worker.fetch(postJson('/activate-stripe', { extensionId: `qn_${i}`, email: `u${i}@example.com` }, '203.0.113.9'), env);
      assert.equal(res.status, 200);
    }
    const blocked = await worker.fetch(postJson('/activate-stripe', { extensionId: 'qn_30', email: 'u30@example.com' }, '203.0.113.9'), env);
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, 'rate_limited');
  });
});

describe('stripe email verification queries', () => {
  it('uses valid Stripe endpoints and matches Checkout Session line items without calling removed search routes', async () => {
    const seenUrls = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const s = String(url);
      seenUrls.push(s);
      if (s.includes('/v1/checkout/sessions') && s.includes('customer_details')) {
        return new Response(JSON.stringify({
          data: [{
            id: 'cs_live_1',
            object: 'checkout.session',
            payment_status: 'paid',
            currency: 'eur',
            amount_total: 299,
            customer_details: { email: 'buyer@example.com' },
            line_items: { data: [{ description: 'Quick Notes Pro' }] }
          }]
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    try {
      const { env } = makeEnv({ STRIPE_SECRET_KEY: 'sk_test_fake123' });
      const res = await worker.fetch(postJson('/activate-stripe', { extensionId: 'qn_ok', email: 'buyer@example.com' }, '203.0.113.55'), env);
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.success, true);
      assert.ok(seenUrls.some((u) => u.includes('/v1/checkout/sessions?') && u.includes('expand%5B%5D=data.line_items')));
      assert.ok(!seenUrls.some((u) => u.includes('/checkout/sessions/search')));
      assert.ok(!seenUrls.some((u) => u.includes('/charges/search')));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('uses receipt_email for payment_intents search and customers/search on fallback', async () => {
    const seenUrls = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      seenUrls.push(String(url));
      return new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    try {
      const { env } = makeEnv({ STRIPE_SECRET_KEY: 'sk_test_fake123' });
      const res = await worker.fetch(postJson('/activate-stripe', { extensionId: 'qn_miss', email: 'miss@example.com' }, '203.0.113.56'), env);
      assert.equal((await res.json()).success, false);
      assert.ok(seenUrls.some((u) => u.includes('/v1/payment_intents/search') && u.includes('receipt_email%3A')));
      assert.ok(seenUrls.some((u) => u.includes('/v1/customers/search') && u.includes('email%3A')));
      assert.ok(!seenUrls.some((u) => u.includes('/checkout/sessions/search')));
      assert.ok(!seenUrls.some((u) => u.includes('/charges/search')));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
