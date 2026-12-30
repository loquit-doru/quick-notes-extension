import { test, expect } from '@playwright/test';

const CHROME_STORE_URL =
  'https://chromewebstore.google.com/detail/quick-notes/nompejhpnnehhnedkgklfgpdgcfhkfem';
const EDGE_STORE_URL =
  'https://microsoftedge.microsoft.com/addons/detail/quick-notes/bpflnjinelkgbnbbjjddggnahdjhmadn';
const FIREFOX_STORE_URL =
  'https://addons.mozilla.org/en-US/firefox/addon/quick-notes-web-clipper/';
const CONTACT_MAILTO = 'mailto:quicknotes.extension@gmail.com';

test.describe('Quick Notes landing page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('homepage loads with Quick Notes in title', async ({ page }) => {
    await expect(page).toHaveTitle(/Quick Notes/i);
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Add to Chrome link points to Chrome Web Store', async ({ page }) => {
    const chrome = page.getByRole('link', { name: /Add to Chrome/i }).first();
    await expect(chrome).toHaveAttribute('href', CHROME_STORE_URL);
    await expect(chrome).toHaveAttribute('target', '_blank');
  });

  test('Add to Edge link points to Microsoft Edge Add-ons', async ({ page }) => {
    const edge = page.getByRole('link', { name: /Add to Edge/i }).first();
    await expect(edge).toHaveAttribute('href', EDGE_STORE_URL);
    await expect(edge).toHaveAttribute('target', '_blank');
  });

  test('Add to Firefox link points to Mozilla Add-ons', async ({ page }) => {
    const firefox = page.getByRole('link', { name: /Add to Firefox/i }).first();
    await expect(firefox).toHaveAttribute('href', FIREFOX_STORE_URL);
    await expect(firefox).toHaveAttribute('target', '_blank');
  });

  test('Privacy Policy link is present and valid', async ({ page }) => {
    const privacy = page.getByRole('link', { name: /Privacy Policy/i }).first();
    await expect(privacy).toBeVisible();
    const href = await privacy.getAttribute('href');
    expect(href).toBeTruthy();
    expect(href).not.toBe('#');
    if (href!.startsWith('http')) {
      expect(href).toMatch(/^https?:\/\//);
    }
  });

  test('Contact link uses mailto', async ({ page }) => {
    const contact = page.getByRole('link', { name: /^Contact$/i }).first();
    await expect(contact).toHaveAttribute('href', CONTACT_MAILTO);
  });

  test('layout is usable at 390px mobile width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('h1').first()).toBeVisible();
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    });
    expect(overflow).toBe(false);
  });

  test('no Chrome-only positioning in body copy', async ({ page }) => {
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/chrome\s+only/i);
    expect(bodyText).not.toMatch(/only\s+for\s+google\s+chrome/i);
    expect(bodyText).toMatch(/Add to Chrome/);
    expect(bodyText).toMatch(/Edge/i);
  });
});

test('clip demo handles optional context, editing and reset at all widths', async ({page},info) => {
  for (const width of [1440,390,320]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/');
    await page.screenshot({path:info.outputPath('landing-'+width+'.png'),animations:'disabled'});
    await page.getByLabel('Keep source link').uncheck();
    await page.getByRole('button',{name:/Save to Quick Notes/}).click();
    await expect(page.locator('.saved small')).toHaveCount(0);
    await page.getByLabel('Edit sample note').fill('Testing');
    await page.getByLabel('Complete sample task').check();
    await expect(page.locator('.saved')).toContainText('1 / 1');
    await page.getByText('Reset demo').click();
    await page.getByRole('button',{name:/Save to Quick Notes/}).click();
    await expect(page.locator('.saved small')).toBeVisible();
    await expect(page.getByLabel('Edit sample note')).not.toHaveValue('Testing');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
});
test('all guides have canonical links, sitemap entries and both stores',async ({page,request})=>{
  await page.goto('/');
  const links=await page.locator('#guides a').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('href')!));
  expect(links).toHaveLength(5);
  const index=await (await request.get('/llms.txt')).text();
  const sitemap=await (await request.get('/sitemap.xml')).text();
  const data=await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(data!)['@graph'][0].offers[1].price).toBe(2.99);
  for(const path of links){
    expect(sitemap).toContain(path);
    expect(index).toContain(path);
    await page.goto(path);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',new RegExp(path+'$'));
    await expect(page.locator('article h2')).toHaveCount(3);
    await expect(page.getByText('Add to Edge')).toHaveAttribute('href', EDGE_STORE_URL);
    await expect(page.getByText('Add to Firefox')).toHaveAttribute('href', FIREFOX_STORE_URL);
    await expect(page.getByText('Add to Chrome')).toHaveAttribute('href',CHROME_STORE_URL);
  }
});