import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('back up everything, then restore on a fresh device', async ({ browser }, info) => {
  const a = await browser.newContext({ acceptDownloads: true });
  const page = await a.newPage();
  await page.goto('/#/today');
  await page.getByLabel('Quick add task').first().fill('Backed up task');
  await page.getByLabel('Quick add task').first().press('Enter');
  await page.goto('/#/money');
  await page.getByLabel('Amount and what for').fill('250 lunch');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.goto('/#/journal');
  await page.getByLabel('A few lines').fill('Private line for backup');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.goto('/#/me/vision');
  await page.getByTestId('vision-photo-input').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: readFileSync('public/icon-512.png') });
  await expect(page.getByText(/Photo saved/)).toBeVisible();

  await page.goto('/#/me/backup');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download backup' }).click()]);
  const path = info.outputPath('backup.json');
  await dl.saveAs(path);
  const file = JSON.parse(readFileSync(path, 'utf8'));
  expect(Object.keys(file.photos)).toHaveLength(1);
  await a.close();

  const b = await browser.newContext();
  const p2 = await b.newPage();
  await p2.goto('/#/me/backup');
  await p2.getByTestId('restore-input').setInputFiles(path);
  await expect(p2.getByText(/Restored\./)).toBeVisible();
  await p2.goto('/#/today');
  await expect(p2.getByText('Backed up task')).toBeVisible();
  await p2.goto('/#/money');
  await expect(p2.getByText('Rs 250').first()).toBeVisible();
  await p2.goto('/#/journal');
  await expect(p2.getByLabel('A few lines')).toHaveValue('Private line for backup');
  await p2.goto('/#/me/vision');
  await expect(p2.locator('.vision-card img')).toBeVisible();
  await b.close();
});
