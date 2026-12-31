// Someone kept in this browser only, then brought into the account.
import { expect, test } from '../fixtures';
import { signIn, someone } from './people';

test('someone kept Offline reaches the server only when they are synced', async ({ page }) => {
  const api = await signIn(page, someone('Sam', 'Okafor'));
  const sent: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET' && /\/api\/(persons|index)/.test(r.url())) sent.push(r.url());
  });
  await page.goto('/new?offline=1');
  await page.getByRole('combobox', { name: 'Name' }).fill('Robin Vale');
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
