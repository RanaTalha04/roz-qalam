import { expect, test } from '@playwright/test';

const server = 'http://localhost:8787';
async function serverTasks(user: string) {
  const all = await (await fetch(server + '/debug')).json();
  return ((all.tasks ?? []) as { user_id: string; title: string }[]).filter((t) => t.user_id === user);
}

test('work offline, then sync when back online', async ({ browser }, info) => {
  const user = `e2e-${info.project.name}-${Date.now()}`;
  const phone = await browser.newContext();
  const page = await phone.newPage();
  await page.goto('/#/me/sync');
  await page.getByLabel('Email').fill(user + '@test.local');
  await page.getByLabel('Password').fill('test-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('Logged in as')).toBeVisible();
  // Let the service worker take control so the app opens offline.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();

  await phone.setOffline(true);
  await page.goto('/#/today');
  await expect(page.getByText('You are offline')).toBeVisible();
  await page.reload(); // opens from the device with no network
  await page.getByLabel('Quick add task').first().fill('Offline task');
  await page.getByLabel('Quick add task').first().press('Enter');
  await expect(page.getByText('Offline task')).toBeVisible();
  // Give it a time tomorrow, so it always has a reminder waiting.
  const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
  await page.getByRole('button', { name: 'Edit Offline task' }).click();
  await page.getByLabel('Day', { exact: true }).fill(tomorrow);
  await page.getByLabel('Time (one reminder)').fill('09:00');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.goto('/#/plan');
  await expect(page.getByText('Reminder not synced yet')).toBeVisible();
  expect(await serverTasks(user)).toHaveLength(0);

  await phone.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(async () => (await serverTasks(user)).map((t) => t.title), { timeout: 20_000 }).toContain('Offline task');
  await expect(page.getByText('Reminder not synced yet')).toHaveCount(0, { timeout: 20_000 });

  // A second device logs in and sees the task.
  const laptop = await browser.newContext();
  const page2 = await laptop.newPage();
  await page2.goto('/#/me/sync');
  await page2.getByLabel('Email').fill(user + '@test.local');
  await page2.getByLabel('Password').fill('test-password');
  await page2.getByRole('button', { name: 'Log in' }).click();
  await page2.goto('/#/plan');
  await expect(page2.getByText('Offline task')).toBeVisible({ timeout: 20_000 });
  await phone.close();
  await laptop.close();
});
