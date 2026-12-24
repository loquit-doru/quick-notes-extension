import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { applyPlaywrightBrowserPath } from './lib/playwright-env.js';
import { languages } from '../shared/language.js';
applyPlaywrightBrowserPath();
const { chromium } = await import('playwright');

for (const language of languages) {
  const folder = language === 'pt' ? 'pt_BR' : language;
  const messages = JSON.parse(readFileSync('_locales/'+folder+'/messages.json','utf8'));
  const [name, description] = readFileSync('docs/marketing/listings/'+folder+'.txt','utf8').trim().split(/\r?\n\r?\n/);
  assert.equal(name,messages.appName.message);
  assert.equal(description,messages.appDescription.message);
}

function png(path,w,h) {
  const file=readFileSync(path);
  assert.equal(file.readUInt32BE(16),w);
  assert.equal(file.readUInt32BE(20),h);
  return file;
}
for (const i of [1,2,3,4,5]) {
  const store=png('screenshots/quick_notes_screenshot_'+i+'_1280x800.png',1280,800);
  assert.ok(store.equals(png('landing/public/assets/quick-notes/screenshot-'+i+'.png',1280,800)));
  png('screenshots/social-'+i+'.png',1080,1080);
  png('screenshots/vertical-'+i+'.png',1080,1920);
}
png('quick_notes_promo_small_440x280.png',440,280);
png('quick_notes_promo_marquee_1400x560.png',1400,560);
for (const [file,width,height] of [['screenshots/quick-notes-shorts.mp4',1080,1920],['landing/public/assets/quick-notes/quick-notes.mp4',1280,720]]) {
  const stream=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v','-of','json','-show_entries','stream=duration,width,height,codec_name',file])).streams[0];
  assert.deepEqual([stream.width,stream.height,Number(stream.duration),stream.codec_name],[width,height,30,'h264']);
}
const browser=await chromium.launch({headless:true});
try {
  const p=await browser.newPage();
  const remote=[];
  p.on('request',req=>{if(req.url().startsWith('http'))remote.push(req.url())});
  await p.goto(pathToFileURL(resolve('docs/marketing/raport.html')).href);
  const fields=p.locator('tbody tr').first().locator('input');
  const results=p.locator('tbody tr').first().locator('td');
  await fields.nth(0).fill('100');
  await fields.nth(2).fill('15');
  await fields.nth(3).fill('6');
  assert.equal(await results.nth(7).innerText(),'9');
  assert.equal(await results.nth(8).innerText(),'15.00%');
  await p.reload();
  assert.equal(await fields.nth(0).inputValue(),'100');
  await p.selectOption('#store','Edge');
  assert.equal(await fields.nth(0).inputValue(),'');
  await fields.nth(0).fill('0');
  await fields.nth(2).fill('2');
  assert.equal(await results.nth(8).innerText(),'—');
  const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);
  const rows=readFileSync(await file.path(),'utf8').split(/\r?\n/);
  assert.equal(rows.length,11);
  assert.ok(rows[1].endsWith('9,15.00%'));
  assert.equal(remote.length,0);
} finally { await browser.close(); }
console.log('Pass — listings, media, offline report, persistence, CSV export');
