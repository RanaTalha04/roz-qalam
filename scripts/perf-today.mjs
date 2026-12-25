// Measures how fast Today opens on a slowed-down phone (4x CPU) after the first visit.
import { chromium, devices } from '@playwright/test';
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'] });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/#/today');
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForTimeout(1000);
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const times = [];
for (let i = 0; i < 3; i++) {
  const t = Date.now();
  await page.reload();
  await page.getByRole('heading', { name: 'Prayers' }).waitFor();
  times.push(Date.now() - t);
}
console.log('Today ready in ms (4x slower CPU, warm cache):', times.join(', '));
await browser.close();
