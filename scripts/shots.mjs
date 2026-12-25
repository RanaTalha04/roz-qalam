// Takes screenshots of every tab at phone and computer sizes. Usage: node scripts/shots.mjs [url] [outdir]
import { chromium } from '@playwright/test';
const url = process.argv[2] ?? 'http://localhost:4173';
const out = process.argv[3] ?? 'shots';
const tabs = (process.env.TABS ?? 'today,plan,money,journal,me').split(',');
const browser = await chromium.launch();
for (const [name, vp] of [['phone', { width: 412, height: 915 }], ['desktop', { width: 1366, height: 768 }]]) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
  await page.goto(url + '/#/today');
  if (process.env.SEED) await page.evaluate(process.env.SEED);
  for (const t of tabs) {
    await page.goto(url + '/#/' + t);
    await page.waitForTimeout(500);
    const w = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (w) console.log('HORIZONTAL SCROLL on', t, name);
    await page.screenshot({ path: `${out}/${t}-${name}.png`, fullPage: true });
  }
  await page.close();
}
await browser.close();
console.log('done');
