// Keeping one person's file, start to finish, as its owner.
import { expect, test } from '../fixtures';
import { madePerson, SECRET, signIn, someone } from './people';

test('a new person, a catchup and what it leaves behind', async ({ page }) => {
  const api = await signIn(page, someone('Sam', 'Okafor'));
  await page.goto('/new');
  await page.getByRole('combobox', { name: 'Name' }).fill('Priya Nair');
  await page.getByRole('combobox', { name: 'Team' }).fill('Payments');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Create Person' }).click();
  await expect(page.getByRole('heading', { name: 'Priya Nair', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share, Private' })).toBeVisible();

  await page.getByRole('button', { name: 'Log Catchup' }).first().click();
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('button', { name: 'Great', exact: true }).click();
  await drawer.getByLabel('Topic', { exact: true }).fill('Projects');
  await drawer.getByPlaceholder('What was said').fill('Wants to lead the next one.');
  await drawer.getByLabel('In one line').fill('Ready to lead');
  await drawer.getByRole('button', { name: 'Add Action' }).click();
  await drawer.getByLabel('Action', { exact: true }).fill('Find a project');
  await drawer.getByRole('button', { name: 'Add a reminder for next time' }).click();
  await drawer.getByLabel('Reminder for next time').fill('Ask about the course');
  await drawer.getByRole('button', { name: 'Add', exact: true }).click();
  await drawer.getByRole('button', { name: 'Finish Catchup' }).click();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole('main').getByText('Ready to lead').first()).toBeVisible();

  // The next one opens on what was left: the reminder, the open action and how it went.
  await page.getByRole('button', { name: 'Log Catchup' }).first().click();
  await expect(drawer.getByText('Ask about the course')).toBeVisible();
  await expect(drawer.getByText('Find a project')).toBeVisible();
  await expect(drawer.getByText('Ready to lead')).toBeVisible();
  // Opened and closed with nothing written, it leaves nothing.
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(drawer).toBeHidden();
  const id = new URL(page.url()).pathname.split('/').pop()!;
  const { body } = await api<{ records: unknown[] }>('GET', `persons/${id}`);
  expect(body.records).toHaveLength(1);
});

test('the summary shows only what was agreed or marked to share', async ({ page }) => {
  const api = await signIn(page, someone('Sam', 'Okafor'));
  const { id, catchup } = await madePerson(api);
  await page.goto(`/person/${id}#r=${catchup}`);
  await page.getByRole('button', { name: 'Preview Summary' }).click();
  const preview = page.getByRole('dialog').frameLocator('iframe');
  await expect(preview.getByText('Book a mentor')).toBeVisible();
  await expect(preview.getByText('Shadow the release')).toBeVisible();
  await expect(preview.getByText(SECRET.note)).toHaveCount(0);
  await expect(preview.getByText(SECRET.performance)).toHaveCount(0);
  await expect(preview.getByText(/okay/i)).toHaveCount(0);
});

test('a review gathers its period and keeps its rating', async ({ page }) => {
  const api = await signIn(page, someone('Sam', 'Okafor'));
  const { id } = await madePerson(api);
  await page.goto(`/person/${id}#v=performance`);
  await page.getByRole('button', { name: 'Start a Review' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start Review' }).click();
  await expect(page.getByRole('main').getByText(SECRET.performance).first()).toBeVisible();
  await page
    .getByRole('radio', { name: /Strong/ })
    .or(page.getByRole('button', { name: /Strong/ }))
    .first()
    .click();
  await page.getByRole('textbox', { name: 'Strengths' }).fill('Learns quickly.');
  await page.getByRole('button', { name: 'Complete Review' }).click();
  await expect(page.getByText('Completed', { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Completed', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Strengths' })).toHaveValue('Learns quickly.');
});

test('two windows never overwrite each other', async ({ page }) => {
  const api = await signIn(page, someone('Sam', 'Okafor'));
  const { id, catchup } = await madePerson(api);
  await page.goto(`/person/${id}#r=${catchup}`);
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByLabel('In one line')).toHaveValue('Ready for more');
  const { body } = await api<{ records: { id: string; version: number; record: object }[] }>(
    'GET',
    `persons/${id}`,
  );
  const held = body.records.find((r) => r.id === catchup)!;
  await api('PUT', `persons/${id}/records/${catchup}`, {
    version: held.version,
    record: { ...held.record, headline: 'Saved elsewhere' },
  });
  await drawer.getByLabel('In one line').fill('Typed here');
  await expect(drawer.getByRole('button', { name: 'Keep Mine' })).toBeVisible();
  await drawer.getByRole('button', { name: 'Use Theirs' }).click();
  await expect(drawer.getByLabel('In one line')).toHaveValue('Saved elsewhere');
});

test('someone in the Trash comes back whole', async ({ page }) => {
  const api = await signIn(page, someone('Sam', 'Okafor'));
  const { id } = await madePerson(api);
  expect((await api('DELETE', `persons/${id}`)).status).toBeLessThan(300);
  await page.goto(`/person/${id}`);
  await expect(page.getByText('Ready for more')).toHaveCount(0);
  await page.getByRole('button', { name: /Restore/ }).click();
  await expect(page.getByRole('main').getByText('Ready for more').first()).toBeVisible();
});
