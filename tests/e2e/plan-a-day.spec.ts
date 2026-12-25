import { expect, test } from '@playwright/test';

test('plan a day in under 2 minutes, and it is still there after reopening', async ({ page }) => {
  const start = Date.now();
  await page.goto('/#/today');
  const quick = page.getByLabel('Quick add task').first();
  for (const t of ['Submit assignment 11am', 'Buy vegetables easy', 'Call ammi 6pm']) {
    await quick.fill(t);
    await quick.press('Enter');
  }
  await expect(page.getByText('Submit assignment')).toBeVisible();
  await expect(page.getByText('11:00 AM')).toBeVisible();

  // Mark one as top 3 with the editor.
  await page.getByRole('button', { name: 'Edit Call ammi' }).click();
  await page.getByLabel("One of today's top 3").check();
  await page.getByRole('button', { name: 'Save' }).click();

  await page.getByRole('checkbox', { name: 'Fajr' }).click();
  await page.getByRole('button', { name: 'Add one glass of water' }).click();
  await page.getByRole('button', { name: 'Good' }).click();
  await page.getByRole('checkbox', { name: 'Done: Submit assignment' }).click();

  // Low energy shows only easy tasks and changes nothing.
  await page.getByRole('button', { name: 'Low energy' }).click();
  await expect(page.getByText('Buy vegetables')).toBeVisible();
  await expect(page.getByText('Call ammi')).toHaveCount(0);
  await page.getByRole('button', { name: /Low energy/ }).click();
  await expect(page.getByText('Call ammi')).toBeVisible();

  expect(Date.now() - start).toBeLessThan(120_000);

  await page.reload();
  await expect(page.getByRole('checkbox', { name: /Submit assignment/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('checkbox', { name: /^Fajr/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('of 8 glasses')).toBeVisible();
});
