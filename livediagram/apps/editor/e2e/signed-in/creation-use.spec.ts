import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, test } from '../fixtures';
import { syntheticExportZip } from '../ms-whiteboard-board';
import { freshUserId, installSession, type StubUser } from './session';

// Making a document is a use, a bulk import is not (docs/specs/013-workspace/explorer-home.md
// "Making a document"; docs/specs/015-api/api.md "Marking a document used"), signed in, against the
// signed-in export: a board imported on its own and a document an API client makes are in Home's Recent read (the
// person's opens) unopened; one the API client makes with markUsed: false is not, nor a two-board import.

test.use({ colorScheme: 'dark', viewport: { width: 1280, height: 800 } });

function stubUser(id: string): StubUser {
  return {
    id,
    firstName: 'Ida',
    lastName: 'Maker',
    email: `${id}@example.com`,
  };
}

async function signedIn(page: Page, userId: string): Promise<Record<string, string>> {
  await page.addInitScript(() => {
    localStorage.setItem('livediagram:v2:name-confirmed', '1');
    localStorage.setItem('livediagram:user-preferences:v1', JSON.stringify({ tourSeen: true }));
  });
  await installSession(page, stubUser(userId));
  const token = await (await page.request.get(`/e2e/token?sub=${userId}`)).text();
  return { Authorization: `Bearer ${token}` };
}

async function apiCreate(
  page: Page,
  headers: Record<string, string>,
  name: string,
  extra: Record<string, unknown> = {},
): Promise<void> {
  const id = crypto.randomUUID();
  const res = await page.request.post('/api/documents', {
    headers,
    data: { id, name, tabs: [{ id: crypto.randomUUID(), name: 'Tab 1', elements: [] }], ...extra },
  });
  expect(res.status(), `create ${name}`).toBe(201);
}

async function importBoards(page: Page, boards: 1 | 2): Promise<void> {
  // The Explorer's Import from opens the /import page for its source.
  await page.goto('/import?source=microsoft-whiteboard');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a .zip' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'boards.zip',
    mimeType: 'application/zip',
    buffer: syntheticExportZip(boards),
  });
  // One board imports at once; several are listed first, to choose from.
  if (boards === 2) await page.getByRole('button', { name: 'Import 2 boards' }).click();
  await expect(page.getByTestId('import-documents')).toContainText('Sprint board');
}

// Home shows each item once (liveworkspace/docs/specs/004-index/one-explorer.md "Each item shows once"): Continue takes
// the latest activity. Four newer ones, made with markUsed: false (never a use), are later, so Continue is one of
// them and the earlier ones are in Live Now (made this hour, whether used or not) or Recent and Most Used.
async function fillNew(page: Page, headers: Record<string, string>): Promise<void> {
  for (let i = 1; i <= 4; i++) await apiCreate(page, headers, `Newer ${i}`, { markUsed: false });
}

// What Home's Recent and Most Used read: the person's opens (Recent's first page) and its Most Used, each item once. A
// use is an open, so it is read here: Home's Live Now lists every document edited in the past hour, used or not, and
// claims it first.
async function homeOpened(page: Page, headers: Record<string, string>): Promise<string[]> {
  const res = await page.request.get(
    '/api/index/items?app=livediagram&view=recent&limit=10&used=5',
    {
      headers,
    },
  );
  expect(res.ok(), `index recent: ${res.status()}`).toBe(true);
  type Row = { id: string; title: string };
  const body = (await res.json()) as { items: Row[]; mostUsed?: Row[] };
  // Most Used and Recent's page are two lists in one answer (one-explorer-contracts.md, `used=N`): an opened item is
  // in both, and Home shows it once. Read each item once, by id (the two-board import's are also "Sprint board").
  const byId = new Map(
    [...(body.mostUsed ?? []), ...body.items].map((item) => [item.id, item.title]),
  );
  return [...byId.values()];
}

// On Home, wherever it shows: a Live Now row, a Continue or Recent card, or a Most Used row. Names match exactly:
// Continue's button is a second link, "Continue <name>".
const onHome = (page: Page) =>
  page.locator(
    '[data-live-row], [data-activity], [data-home-section="most-used"] [data-item-card]',
  );

test('an API client’s document is in Home’s Recent read unless it says markUsed: false', async ({
  page,
  pageErrors,
}) => {
  const headers = await signedIn(page, freshUserId('maker'));
  await apiCreate(page, headers, 'Made by a script');
  await apiCreate(page, headers, 'One of a batch', { markUsed: false });
  await fillNew(page, headers);

  await expect
    .poll(() => homeOpened(page, headers), { timeout: 30_000 })
    .toContain('Made by a script');
  expect(await homeOpened(page, headers)).not.toContain('One of a batch');
  await page.goto('/explorer/home');
  await expect(
    onHome(page).getByRole('link', { name: 'Made by a script', exact: true }),
  ).toBeVisible({
    timeout: 30_000,
  });
  expectNoPageErrors(pageErrors);
});

test('signed in, a single imported board is in Home’s Recent read; a two-board import is not', async ({
  page,
  pageErrors,
}) => {
  const headers = await signedIn(page, freshUserId('importer'));
  await importBoards(page, 2);
  await page.goto('/explorer/home');
  // Both are made, never opened: on Home (Continue and Live Now), and in neither Recent's read nor Most Used.
  await expect(
    onHome(page).getByRole('link', { name: 'Sprint board', exact: true }).first(),
  ).toBeVisible({
    timeout: 30_000,
  });
  expect(await homeOpened(page, headers)).toEqual([]);

  await importBoards(page, 1);
  await fillNew(page, headers);
  // The one imported alone is a use: Recent's read holds it, and only it.
  await expect.poll(() => homeOpened(page, headers), { timeout: 30_000 }).toEqual(['Sprint board']);
  await page.goto('/explorer/home');
  await expect(
    onHome(page).getByRole('link', { name: 'Sprint board', exact: true }).first(),
  ).toBeVisible({
    timeout: 30_000,
  });
  await page.screenshot({ path: test.info().outputPath('signed-in-import-home.png') });
  expectNoPageErrors(pageErrors);
});
