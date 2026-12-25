// Fills the app with sample data and screenshots every page at phone and computer sizes.
// Usage: npm run build && npx vite preview --port 4173 & node scripts/seed-shots.mjs <outdir>
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? 'shots';
const base = process.env.BASE_URL ?? 'http://localhost:4173';
const browser = await chromium.launch();
for (const [name, vp] of [
  ['phone', { width: 412, height: 915 }],
  ['desktop', { width: 1366, height: 768 }],
]) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()));
  await page.goto(base + '/#/today');
  for (const t of ['Pay electricity bill 5pm', 'Call ammi easy', 'Read 10 pages', 'Walk 20 min 7pm']) {
    await page.getByLabel('Quick add task').first().fill(t);
    await page.getByRole('button', { name: 'Add task' }).first().click();
  }
  await page.getByRole('checkbox', { name: /Done: Read 10 pages/ }).click();
  await page.getByRole('checkbox', { name: 'Fajr' }).click();
  await page.getByRole('button', { name: 'Add one glass of water' }).click();
  await page.getByRole('button', { name: 'Good' }).click();
  const shots = [
    ['today', '#/today'], ['plan', '#/plan'], ['money', '#/money'], ['journal', '#/journal'], ['me', '#/me'],
    ['charts', '#/me/charts'], ['settings', '#/me/settings'], ['reminders', '#/me/reminders'], ['vision', '#/me/vision'],
    ['review', '#/me/review'], ['goals', '#/me/goals'], ['backup', '#/me/backup'], ['sync', '#/me/sync'],
  ];
  for (const [n, h] of shots) {
    await page.goto(base + '/' + h);
    await page.waitForTimeout(300);
    if (n === 'money') {
      await page.getByLabel('Amount and what for').fill('250 lunch');
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByLabel('Amount and what for').fill('Rs 1,200 bijli bill');
      await page.getByRole('button', { name: 'Save' }).click();
      await page.getByLabel('Amount and what for').fill('480 careem');
    }
    if (n === 'journal') await page.getByLabel('A few lines').fill('A calm day. Finished reading.');
    if (n === 'vision') {
      await page.getByLabel('Words for the board').fill('Be gentle with yourself');
      await page.getByRole('button', { name: 'Add words' }).click();
    }
    await page.waitForTimeout(400);
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) console.log('HORIZONTAL SCROLL', n, name);
    await page.screenshot({ path: `${out}/${n}-${name}.png`, fullPage: true });
  }
  await ctx.close();
}
await browser.close();
console.log('ok');
