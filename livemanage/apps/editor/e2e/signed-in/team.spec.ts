// Someone picked from a team: their details are copied once, and what is made in a team is the team's.
import type { APIRequestContext, Page } from '@playwright/test';
import type { PersonDTO } from '@livemanage/api-schema';
import { expect, test } from '../fixtures';
import { apart, madePerson, signIn, someone, type Someone } from './people';

async function seed<T>(request: APIRequestContext, route: string, data: unknown): Promise<T> {
  const res = await request.post(`/e2e/accounts/__seed/${route}`, { data });
  expect(res.ok()).toBe(true);
  return (await res.json()) as T;
}

/** A team of these people. Seeded before they sign in, as a token names the teams its account is in. */
async function teamOf(page: Page, admin: Someone, ...others: Someone[]) {
  const team = await seed<{ id: string }>(page.request, 'team', {
    name: 'Storefront',
    admin: { userId: admin.id, email: admin.email },
  });
  for (const who of others)
    await seed(page.request, 'member', { teamId: team.id, userId: who.id, email: who.email });
  return team;
}

const pick = async (page: Page, who: Someone) => {
  const name = page.getByRole('combobox', { name: 'Name' });
  await expect(name).toHaveAttribute('placeholder', 'Type a name, or pick from your teams');
  await name.fill(who.email.slice(0, 8));
  await page.getByRole('option', { name: new RegExp(who.email) }).click();
};

test('picking a teammate copies their details, and neither shares nor tells them', async ({
  page,
  browser,
}) => {
  const sam = someone('Sam', 'Okafor');
  const maya = someone('Maya', 'Lind');
  await teamOf(page, sam, maya);
  const api = await signIn(page, sam);
  await page.goto('/new');
  await pick(page, maya);
  await expect(page.getByPlaceholder('name@example.com')).toHaveValue(maya.email);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Create Person' }).click();
  await page.waitForURL(/\/person\//);
  const id = new URL(page.url()).pathname.split('/').pop()!;
  const { body } = await api<PersonDTO>('GET', `persons/${id}`);
  expect(body.teamId).toBeNull();
  expect(body.details).toMatchObject({ email: maya.email, team: 'Storefront' });

  const theirs = await apart(browser, maya);
  expect((await theirs.api('GET', `persons/${id}`)).status).toBe(404);
  const listed = await theirs.api<{ persons: unknown[] }>('GET', 'persons');
  expect(listed.body.persons).toEqual([]);
});

test('someone made in a team says who will see it all, and only that team can open it', async ({
  page,
  browser,
}) => {
  const sam = someone('Sam', 'Okafor');
  const maya = someone('Maya', 'Lind');
  const team = await teamOf(page, sam, maya);
  await signIn(page, sam);
  await page.goto(`/new?team=${team.id}`);
  await expect(page.getByText(/Everyone in Storefront will see everything/)).toBeVisible();
  await page.getByRole('combobox', { name: 'Name' }).fill('Robin Vale');
  await page.getByRole('combobox', { name: 'Team' }).fill('Payments');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Create Person' }).click();
  await page.waitForURL(/\/person\//);
  const id = new URL(page.url()).pathname.split('/').pop()!;

  const theirs = await apart(browser, maya);
  const read = await theirs.api<PersonDTO>('GET', `persons/${id}`);
  expect(read.body).toMatchObject({ name: 'Robin Vale', level: 'edit' });
  const outside = await apart(browser, someone('Noor', 'Haddad'));
  expect((await outside.api('GET', `persons/${id}`)).status).toBe(404);
});

test('moving someone into a team says who will see it all, and the page says so at once', async ({
  page,
}) => {
  const sam = someone('Sam', 'Okafor');
  await teamOf(page, sam);
  const api = await signIn(page, sam);
  const { id } = await madePerson(api);
  await page.goto(`/person/${id}`);
  await expect(page.getByRole('button', { name: 'Share, Private' })).toBeVisible();

  await page
    .getByRole('button', { name: /^Explorer/ })
    .first()
    .click();
  const panel = page.getByRole('region', { name: 'Current person' });
  await panel.getByRole('button', { name: 'Person menu' }).click();
  await page.getByRole('menuitem', { name: 'Change Folder' }).click();
  const move = page.getByRole('dialog', { name: /^Move/ });
  await move.getByText('Choose a Space').click();
  await move.getByText('Storefront').first().click();
  await move.getByRole('button', { name: 'Continue' }).click();
  // The index hears how many records there are a moment after they are saved; until then it says everything.
  await expect(move).toContainText(/will see (all 3 records|everything) about/);
  await move.getByRole('button', { name: 'Move to the Team' }).click();
  await expect(move).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Share, Team' })).toBeVisible();
});
