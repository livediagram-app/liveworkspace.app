import type { Browser, Page } from '@playwright/test';
import {
  dismissQuickTour,
  expect,
  test,
  adoptGuest,
  mintGuest,
  documentHeaders,
  seedDocumentItem,
} from './fixtures';

// Two people on one table (liveworkspace/docs/specs/011-workbench/undo-with-others.md): Undo takes back a person's own
// cell after the other typed in another one, never the other's words, and says why when it can't. Undo used to do
// nothing at all once anybody else had touched the table.

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
const CANVAS = '[data-canvas-a11y-root]';
const SAVED_MS = 10_000;

async function openAs(browser: Browser, baseURL: string, url: string, owner: string | null) {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 860 } });
  if (owner) {
    await adoptGuest(ctx, owner);
    await ctx.addInitScript(() => localStorage.setItem('livediagram:v2:name-confirmed', '1'));
  }
  const page = await ctx.newPage();
  await page.goto(url);
  return page;
}

const tableOn = (page: Page) => page.locator(`${CANVAS} [data-element-id="table"]`).first();

// The words of the table on a page, in reading order.
const words = (page: Page) =>
  tableOn(page).evaluate((el) => (el as HTMLElement).innerText.split(/\s+/).filter(Boolean));

// Types in the cell at `row`, `col` of the 3 by 3 table, and lets go of it.
async function typeIn(page: Page, row: number, col: number, text: string) {
  const box = (await tableOn(page).boundingBox())!;
  await page.mouse.dblclick(
    box.x + (box.width * (col + 0.5)) / 3,
    box.y + (box.height * (row + 0.5)) / 3,
  );
  const editor = page.locator('[data-table-cell-editor]');
  await expect(editor).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0);
  await page.keyboard.press('Escape');
}

const undo = (page: Page) => page.keyboard.press('ControlOrMeta+z');
const redo = (page: Page) => page.keyboard.press('ControlOrMeta+Shift+z');
const shows = (page: Page, list: string[]) =>
  expect.poll(() => words(page), { timeout: SAVED_MS }).toEqual(list);

test('undo takes back my own cell after someone else typed in the same table', async ({
  page,
  browser,
  baseURL,
}) => {
  const owner = await mintGuest(page.request);
  const id = crypto.randomUUID();
  const seeded = await seedDocumentItem(page.request, owner, {
    id,
    name: 'Room',
    tabs: [
      {
        id: crypto.randomUUID(),
        name: 'Board',
        elements: [
          {
            id: 'table',
            type: 'table',
            x: 400,
            y: 200,
            width: 480,
            height: 240,
            cells: [
              ['One', 'Two', 'Three'],
              ['', '', ''],
              ['', '', ''],
            ],
          },
        ],
      },
    ],
  });
  expect(seeded.ok()).toBe(true);
  const headers = await documentHeaders(page.request, owner, id, {
    Origin: new URL(baseURL!).origin,
  });
  const share = await page.request.post(`${apiBase}/documents/${id}/share`, {
    headers,
    data: { role: 'edit' },
  });
  const code = ((await share.json()) as { link: { code: string } }).link.code;
  const mine = await openAs(browser, baseURL!, `/document/${id}`, owner);
  await mine.locator(CANVAS).waitFor();
  const theirs = await openAs(browser, baseURL!, `/document/shared?s=${code}`, null);
  await theirs.getByRole('button', { name: 'Keep It' }).click();
  await theirs.locator(CANVAS).waitFor();
  for (const p of [mine, theirs]) {
    await dismissQuickTour(p);
    await p.keyboard.press('v');
  }
  const head = ['One', 'Two', 'Three'];

  // A different cell: mine comes off on both screens, theirs stays, and Redo brings mine back.
  await typeIn(mine, 1, 0, 'mine');
  await shows(theirs, [...head, 'mine']);
  await typeIn(theirs, 2, 2, 'theirs');
  await shows(mine, [...head, 'mine', 'theirs']);
  await undo(mine);
  for (const p of [mine, theirs]) await shows(p, [...head, 'theirs']);
  await redo(mine);
  for (const p of [mine, theirs]) await shows(p, [...head, 'mine', 'theirs']);
  const why = mine.getByText('Someone else has changed this since, so their change stays.');
  await expect(why).toHaveCount(0);

  // The same cell: theirs stays, and Undo says why.
  await typeIn(theirs, 1, 0, 'over');
  await shows(mine, [...head, 'over', 'theirs']);
  await undo(mine);
  await expect(why.first()).toBeVisible();
  for (const p of [mine, theirs]) await shows(p, [...head, 'over', 'theirs']);

  await mine.context().close();
  await theirs.context().close();
});
