// A page left open hears of what Claude, a teammate or another tab changes (docs/specs/007-editor/screens.md "Two people at
// once"). Claude's own tools run here against the real API, index and sockets; nothing is pressed or reloaded in the page.
import { TOOLS } from '@livemanage/agent-verbs';
import type { PersonDTO } from '@livemanage/api-schema';
import { createApiClient } from '@liveworkspace/api-client';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { apart, signIn, someone, type Door, type Someone } from './people';

/** The tools Claude has, as this account. */
async function claudeFor(page: Page, who: Someone) {
  const seeded = await page.request.post('/e2e/accounts/__seed/token', {
    data: { userId: who.id, email: who.email, name: 'Claude' },
  });
  const { secret } = (await seeded.json()) as { secret: string };
  const host = new URL(page.url()).origin;
  const api = createApiClient({
    baseUrl: `${host}/api`,
    fetch: (request) => fetch(request),
    headers: () => ({ Authorization: `Bearer ${secret}` }),
  });
  return async (name: string, input: Record<string, unknown>) => {
    const { run } = TOOLS.find(({ tool }) => tool.mcp.tool === name)!;
    return run({ api, now: Date.now, newId: () => crypto.randomUUID(), host }, input);
  };
}
const made = async (api: Door, name: string, details = {}) =>
  (await api<PersonDTO>('POST', 'persons', { name, details })).body.id;
/** The list is told and reads itself within this. */
const SOON = { timeout: 4_000 };
const sidebar = (page: Page) => page.getByRole('navigation', { name: 'People' });
/** Opens them and waits until the page is listening to both of its sockets. */
async function openListening(page: Page, id: string) {
  const opened: Promise<unknown>[] = [];
  page.on('websocket', (ws) => void opened.push(ws.waitForEvent('framereceived')));
  await page.goto(`/person/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect.poll(() => opened.length).toBe(2);
  await Promise.all(opened);
}

test('what Claude does to anyone shows beside an open person', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const sam = someone('Sam', 'Okafor');
  const api = await signIn(page, sam);
  const open = await made(api, 'Ada Open');
  const other = await made(api, 'Bo Before', { team: 'Web' });
  await openListening(page, open);
  const claude = await claudeFor(page, sam);
  const people = sidebar(page);
  await expect(people.getByText('Bo Before')).toBeVisible();

  await claude('rename_person', { personId: other, name: 'Bo After' });
  await expect(people.getByText('Bo After')).toBeVisible(SOON);
  await expect(people.getByText('Bo Before')).toHaveCount(0);

  await claude('change_person_details', { personId: other, team: 'Payments' });
  await expect(people.getByRole('list', { name: 'Payments' })).toContainText('Bo After', SOON);
  await claude('create_person', { name: 'Cy New', team: 'Payments' });
  await expect(people.getByRole('list', { name: 'Payments' })).toContainText('Cy New', SOON);

  await claude('rename_person', { personId: open, name: 'Ada Renamed' });
  await expect(page.getByRole('heading', { level: 1, name: 'Ada Renamed' })).toBeVisible(SOON);
  await expect(page).toHaveTitle('Ada Renamed | livemanage');
});

test('someone put away goes from beside an open person, and comes back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const api = await signIn(page, someone('Sam', 'Okafor'));
  const open = await made(api, 'Ada Open');
  const other = await made(api, 'Bo Before');
  await openListening(page, open);
  const row = sidebar(page).getByText('Bo Before');
  for (const [method, away, back] of [
    ['DELETE', `persons/${other}`, `trash/${other}/restore`],
    ['POST', `persons/${other}/archive`, `persons/${other}/unarchive`],
  ] as const) {
    expect((await api(method, away)).status).toBeLessThan(300);
    await expect(row).toHaveCount(0, SOON);
    expect((await api('POST', back, {})).status).toBeLessThan(300);
    await expect(row).toBeVisible(SOON);
  }
});

test('a dropped connection is caught up with by itself, and what is typed stays', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const sam = someone('Sam', 'Okafor');
  const api = await signIn(page, sam);
  const open = await made(api, 'Ada Open');
  const other = await made(api, 'Bo Before');
  await openListening(page, open);
  await page.getByRole('button', { name: 'Log Catchup' }).first().click();
  const line = page.getByRole('dialog').getByLabel('In one line');
  await line.fill('Half a sent');

  await page.context().setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await api('PATCH', `persons/${other}`, { name: 'Bo While Away' }).catch(() => {});
  await page.context().setOffline(false);
  await api('PATCH', `persons/${other}`, { name: 'Bo After' });
  await api('PATCH', `persons/${open}`, { name: 'Ada Renamed' });
  await expect(page).toHaveTitle('Ada Renamed | livemanage', { timeout: 10_000 });
  await expect(sidebar(page).getByText('Bo After')).toBeVisible({ timeout: 10_000 });
  await expect(line).toHaveValue('Half a sent');
  await expect(line).toBeFocused();
});

test('a teammate hears it, and nobody outside is let listen', async ({ page, browser }) => {
  const sam = someone('Sam', 'Okafor');
  const maya = someone('Maya', 'Lind');
  const seed = async (route: string, data: object) =>
    (await (await page.request.post(`/e2e/accounts/__seed/${route}`, { data })).json()) as {
      id: string;
    };
  const team = await seed('team', {
    name: 'Storefront',
    admin: { userId: sam.id, email: sam.email },
  });
  await seed('member', { teamId: team.id, userId: maya.id, email: maya.email });
  const api = await signIn(page, sam);
  const inTeam = async (name: string) =>
    (await api<PersonDTO>('POST', 'persons', { name, teamId: team.id })).body.id;
  const open = await inTeam('Ada Open');
  const other = await inTeam('Bo Before');
  const theirs = await apart(browser, maya);
  await theirs.page.setViewportSize({ width: 1440, height: 900 });
  await openListening(theirs.page, open);
  await api('PATCH', `persons/${other}`, { name: 'Bo After' });
  await expect(sidebar(theirs.page).getByText('Bo After')).toBeVisible(SOON);

  const outside = await apart(browser, someone('Noor', 'Haddad'));
  expect((await outside.api('POST', 'live', { space: team.id })).status).toBe(403);
  expect((await outside.api('POST', `persons/${open}/live`)).status).toBe(404);
});
