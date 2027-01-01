// Someone kept in this browser only, then brought into the account.
import { expect, test } from '../fixtures';
import { madePerson, signIn, someone } from './people';

test('its owner takes someone out of the account and into this browser', async ({ page }) => {
  const api = await signIn(page, someone('Sam', 'Okafor'));
  const { id } = await madePerson(api);
  await page.goto(`/person/${id}`);
  await page.getByRole('button', { name: 'More Options' }).first().click();
  await page.getByRole('menuitem', { name: 'Take Offline' }).click();
  const sure = page.getByRole('dialog', { name: /Offline\?/ });
  await expect(sure).toContainText('no backup');
  await sure.getByRole('button', { name: 'Take Offline' }).click();
  await expect.poll(async () => (await api('GET', `persons/${id}`)).status).toBeGreaterThan(399);
  // The page starts again by itself, now from this browser.
  await expect(page.getByText('This Browser', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('main').getByText('Ready for more').first()).toBeVisible();
});

test('someone kept Offline reaches the server only when they are synced', async ({ page }) => {
  const api = await signIn(page, someone('Sam', 'Okafor'));
  const sent: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET' && /\/api\/(persons|index)/.test(r.url())) sent.push(r.url());
  });
  await page.goto('/new?offline=1');
  await page.getByRole('combobox', { name: 'Name' }).fill('Robin Vale');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Create Person' }).click();
  await expect(page.getByText('This Browser', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Comment', exact: true }).click();
  await page.getByRole('dialog').locator('textarea').fill('Kept to myself');
  await page.getByRole('dialog').getByRole('button', { name: 'Add Comment' }).click();
  await expect(page.getByRole('main').getByText('Kept to myself')).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').pop()!;
  expect((await api('GET', `persons/${id}`)).status).toBe(404);
  expect(sent).toEqual([]);

  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Sync/ }).click();
  await expect(page.getByRole('button', { name: /^Private\./ })).toBeVisible();
  const synced = await api<{ records: { record: { text: string } }[] }>('GET', `persons/${id}`);
  expect(synced.body.records.map((r) => r.record.text)).toEqual(['Kept to myself']);
});
