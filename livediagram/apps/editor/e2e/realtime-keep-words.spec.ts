import type { Browser, Page } from '@playwright/test';
import {
  cutConnection,
  holdLiveConnection,
  makeCuttable,
  restoreConnection,
} from '@liveworkspace/e2e-kit/connection';
import {
  dismissQuickTour,
  expect,
  test,
  adoptGuest,
  mintGuest,
  documentHeaders,
  seedDocumentItem,
} from './fixtures';

// Two people on one document, and nobody's words lost (docs/specs/012-collaboration/resync-without-reload.md,
// realtime-conflict-resolution.md "Two people in one element"): typing in one table at the same moment, working while
// disconnected, and joining on a slow connection. Each used to lose one person's work without a word.

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
const CANVAS = '[data-canvas-a11y-root]';
// What a change takes to reach the other screen: a save and the room, or a reconnect's backoff before them.
const SETTLED_MS = 25_000;
const WHY = 'Someone else has changed this since, so their change stays.';

const shape = (id: string, x: number, label: string) => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 560,
  width: 120,
  height: 80,
  label,
});
const ELEMENTS = [
  {
    id: 'table',
    type: 'table',
    x: 400,
    y: 200,
    width: 480,
    height: 240,
    cells: [
      ['r1', '', ''],
      ['r2', '', ''],
      ['r3', '', ''],
    ],
  },
  shape('words', 400, 'first'),
  shape('mover', 580, 'mover'),
  shape('goner', 760, 'goner'),
];

async function openAs(
  browser: Browser,
  baseURL: string,
  url: string,
  owner: string | null,
  holdMs = 0,
) {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 860 } });
  await makeCuttable(ctx);
  if (owner) {
    await adoptGuest(ctx, owner);
    await ctx.addInitScript(() => localStorage.setItem('livediagram:v2:name-confirmed', '1'));
  }
  const page = await ctx.newPage();
  if (holdMs > 0) await holdLiveConnection(page, holdMs);
  await page.goto(url);
  if (!owner) await page.getByRole('button', { name: 'Keep It' }).click();
  await page.locator(CANVAS).waitFor();
  await dismissQuickTour(page);
  await page.keyboard.press('v');
  return page;
}

// A seeded document and its edit link.
async function shared(page: Page, baseURL: string) {
  const owner = await mintGuest(page.request);
  const id = crypto.randomUUID();
  const seeded = await seedDocumentItem(page.request, owner, {
    id,
    name: 'Room',
    tabs: [{ id: crypto.randomUUID(), name: 'Board', elements: ELEMENTS }],
  });
  expect(seeded.ok()).toBe(true);
  const headers = await documentHeaders(page.request, owner, id, {
    Origin: new URL(baseURL).origin,
  });
  const share = await page.request.post(`${apiBase}/documents/${id}/share`, {
    headers,
    data: { role: 'edit' },
  });
  const code = ((await share.json()) as { link: { code: string } }).link.code;
  return { owner, mine: `/document/${id}`, theirs: `/document/shared?s=${code}` };
}

async function together(page: Page, browser: Browser, baseURL: string) {
  const { owner, mine, theirs } = await shared(page, baseURL);
  const a = await openAs(browser, baseURL, mine, owner);
  const b = await openAs(browser, baseURL, theirs, null);
  // Both are in the room: a word of each reaches the other.
  await typeIn(a, 0, 1, 'a-here');
  await shows(b, ['r1', 'a-here', 'r2', 'r3']);
  await typeIn(b, 0, 2, 'b-here');
  await shows(a, ['r1', 'a-here', 'b-here', 'r2', 'r3']);
  return { a, b };
}

const on = (page: Page, id: string) => page.locator(`${CANVAS} [data-element-id="${id}"]`).first();
const words = (page: Page) =>
  on(page, 'table').evaluate((el) => (el as HTMLElement).innerText.split(/\s+/).filter(Boolean));
const shows = (page: Page, list: string[]) =>
  expect.poll(() => words(page), { timeout: SETTLED_MS }).toEqual(list);

async function openCell(page: Page, row: number, col: number) {
  const box = (await on(page, 'table').boundingBox())!;
  await page.mouse.dblclick(
    box.x + (box.width * (col + 0.5)) / 3,
    box.y + (box.height * (row + 0.5)) / 3,
  );
  await expect(page.locator('[data-table-cell-editor]')).toBeFocused();
}
async function leaveCell(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-table-cell-editor]')).toHaveCount(0);
  await page.keyboard.press('Escape');
}
async function typeIn(page: Page, row: number, col: number, text: string) {
  await openCell(page, row, col);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
  await leaveCell(page);
}
async function rename(page: Page, id: string, text: string) {
  await on(page, id).dblclick();
  await expect(page.locator(`${CANVAS} [contenteditable="true"]`).first()).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
}
async function drag(page: Page, id: string, dx: number) {
  const box = (await on(page, id).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height - 10];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 4 });
  await page.mouse.move(x + dx, y, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press('Escape');
}
// How far `id` stands from the table, in the table's widths (the two windows zoom on their own).
async function away(page: Page, id: string) {
  const [box, table] = [
    (await on(page, id).boundingBox())!,
    (await on(page, 'table').boundingBox())!,
  ];
  return Math.round(((box.x - table.x) / table.width) * 100) / 100;
}
// Shapes as another canvas's copy puts them on the clipboard.
const paste = (page: Page, ...names: string[]) =>
  page.evaluate((labels) => {
    const data = new DataTransfer();
    const elements = labels.map((label, i) => ({
      id: label,
      type: 'shape',
      shape: 'square',
      x: 1000 + i * 160,
      y: 200,
      width: 120,
      height: 60,
      label,
    }));
    data.setData(
      'text/plain',
      JSON.stringify({ kind: 'livediagram.elements', schemaVersion: 2, copiedAt: 0, elements }),
    );
    (document.activeElement ?? document.body).dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, names);
// Its words, and beside them the initials of whoever holds it.
const labelled = (page: Page, label: string) =>
  page.locator(`${CANVAS} [data-element-id]`).filter({ hasText: new RegExp(`^${label}`) });

test.describe('two people in one table', () => {
  for (const wait of [0, 100, 500, 1_500])
    test(`words in two cells ${wait} ms apart both stay`, async ({ page, browser, baseURL }) => {
      test.setTimeout(90_000);
      const { a, b } = await together(page, browser, baseURL!);
      await typeIn(a, 1, 1, 'from-a');
      if (wait) await b.waitForTimeout(wait);
      await typeIn(b, 2, 2, 'from-b');
      const both = ['r1', 'a-here', 'b-here', 'r2', 'from-a', 'r3', 'from-b'];
      for (const p of [a, b]) await shows(p, both);
      await b.waitForTimeout(3_000);
      for (const p of [a, b]) {
        expect(await words(p)).toEqual(both);
        await p.reload();
        await shows(p, both);
      }
    });

  test('words arriving while a cell is open stay, and so do the ones being typed', async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(90_000);
    const { a, b } = await together(page, browser, baseURL!);
    await openCell(b, 2, 2);
    await b.keyboard.type('from');
    await typeIn(a, 1, 1, 'from-a');
    await expect(on(b, 'table')).toContainText('from-a', { timeout: SETTLED_MS });
    await b.keyboard.type('-b');
    await leaveCell(b);
    const both = ['r1', 'a-here', 'b-here', 'r2', 'from-a', 'r3', 'from-b'];
    for (const p of [a, b]) await shows(p, both);
    await b.reload();
    await shows(b, both);
  });
});

test.describe('working while disconnected', () => {
  test('everything done on both sides is there after the reconnect', async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const { a, b } = await together(page, browser, baseURL!);
    const [moverWas, gonerWas] = [await away(b, 'mover'), await away(a, 'goner')];
    await cutConnection(b);
    await b.waitForTimeout(1_500);
    await typeIn(b, 1, 1, 'b-offline');
    await rename(b, 'words', 'offline');
    await drag(b, 'mover', 60);
    await paste(b, 'made-offline');
    await expect(labelled(b, 'made-offline')).toHaveCount(1);
    await typeIn(a, 2, 0, 'a-while');
    await drag(a, 'goner', 60);
    await paste(a, 'made-meanwhile');
    await b.waitForTimeout(1_500);
    await restoreConnection(b);
    const both = ['r1', 'a-here', 'b-here', 'r2', 'b-offline', 'a-while'];
    const check = async (p: Page) => {
      await shows(p, both);
      await expect(on(p, 'words')).toContainText('offline', { timeout: SETTLED_MS });
      for (const label of ['made-offline', 'made-meanwhile'])
        await expect(labelled(p, label)).toHaveCount(1, { timeout: SETTLED_MS });
      await expect.poll(() => away(p, 'mover'), { timeout: SETTLED_MS }).toBeGreaterThan(moverWas);
      await expect.poll(() => away(p, 'goner'), { timeout: SETTLED_MS }).toBeGreaterThan(gonerWas);
    };
    for (const p of [a, b]) await check(p);
    await expect(b.getByText(WHY)).toHaveCount(0);
    for (const p of [a, b]) {
      await p.reload();
      await check(p);
    }
  });

  test('with nobody else editing, what was typed is saved', async ({ page, browser, baseURL }) => {
    test.setTimeout(90_000);
    const { a, b } = await together(page, browser, baseURL!);
    await cutConnection(b);
    await b.waitForTimeout(1_500);
    await typeIn(b, 1, 1, 'b-offline');
    await b.waitForTimeout(1_500);
    await restoreConnection(b);
    const list = ['r1', 'a-here', 'b-here', 'r2', 'b-offline', 'r3'];
    for (const p of [a, b]) await shows(p, list);
    await b.reload();
    await shows(b, list);
  });

  test('where both changed one cell, theirs stays and the one who was away is told', async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(90_000);
    const { a, b } = await together(page, browser, baseURL!);
    await cutConnection(b);
    await b.waitForTimeout(1_500);
    await typeIn(b, 1, 1, 'b-offline');
    await typeIn(b, 2, 2, 'b-other');
    await typeIn(a, 1, 1, 'a-while');
    await b.waitForTimeout(1_500);
    await restoreConnection(b);
    await expect(b.getByText(WHY).first()).toBeVisible({ timeout: SETTLED_MS });
    const list = ['r1', 'a-here', 'b-here', 'r2', 'a-while', 'r3', 'b-other'];
    for (const p of [a, b]) await shows(p, list);
    await b.reload();
    await shows(b, list);
  });
});

test.describe('joining on a slow connection', () => {
  for (const hold of [1_000, 5_000, 15_000])
    test(`edits made in the ${hold / 1000} s before the join reach the one joining`, async ({
      page,
      browser,
      baseURL,
    }) => {
      test.setTimeout(120_000);
      const { owner, mine, theirs } = await shared(page, baseURL!);
      const a = await openAs(browser, baseURL!, mine, owner);
      const b = await openAs(browser, baseURL!, theirs, null, hold);
      const moverWas = await away(b, 'mover');
      await paste(a, 'pasted-one', 'pasted-two');
      await drag(a, 'mover', 50);
      await on(a, 'goner').click();
      await a.keyboard.press('Delete');
      await typeIn(a, 1, 1, 'from-a');
      await expect(labelled(b, 'pasted-one')).toHaveCount(1, { timeout: hold + 12_000 });
      await expect(labelled(b, 'pasted-two')).toHaveCount(1);
      await shows(b, ['r1', 'r2', 'from-a', 'r3']);
      await expect(on(b, 'goner')).toHaveCount(0);
      expect(await away(b, 'mover')).toBeGreaterThan(moverWas);
    });

  test('what the one joining typed first is kept', async ({ page, browser, baseURL }) => {
    test.setTimeout(90_000);
    const { owner, mine, theirs } = await shared(page, baseURL!);
    const a = await openAs(browser, baseURL!, mine, owner);
    const b = await openAs(browser, baseURL!, theirs, null, 5_000);
    await typeIn(a, 1, 1, 'from-a');
    await typeIn(b, 2, 2, 'from-b');
    for (const p of [a, b]) await shows(p, ['r1', 'r2', 'from-a', 'r3', 'from-b']);
    await b.reload();
    await shows(b, ['r1', 'r2', 'from-a', 'r3', 'from-b']);
  });
});
