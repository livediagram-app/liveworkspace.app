import type { Browser, Page } from '@playwright/test';
import {
  dismissQuickTour,
  expect,
  test,
  mintGuest,
  adoptGuest,
  documentHeaders,
  seedDocumentItem,
} from './fixtures';
import { ensureEditMode } from './knowledgebase';

// Two people dragging ONE element at the same moment (docs/specs/012-collaboration/realtime-conflict-resolution.md
// "Same-element edits converge"): the room orders the two moves, and both screens end on the later one. Each used
// to end on the other person's move, and stay there until a reload.

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
const CANVAS = '[data-canvas-a11y-root]';

async function openAs(browser: Browser, baseURL: string, url: string, owner: string | null) {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 860 } });
  if (owner) await adoptGuest(ctx, owner);
  await ctx.addInitScript(
    ({ o }) => {
      if (o) {
        localStorage.setItem('liveknowledge:v2:name-confirmed', '1');
      }
    },
    { o: owner },
  );
  const page = await ctx.newPage();
  await page.goto(url);
  return page;
}

// Where `id` sits, relative to the element that nobody moves, in that element's widths (zoom-proof).
async function offset(page: Page, id: string): Promise<[number, number]> {
  const box = async (el: string) =>
    (await page.locator(`${CANVAS} [data-element-id="${el}"]`).first().boundingBox())!;
  const [moved, still] = [await box(id), await box('still')];
  return [(moved.x - still.x) / still.width, (moved.y - still.y) / still.width];
}

async function drag(page: Page, id: string, dx: number) {
  const box = (await page.locator(`${CANVAS} [data-element-id="${id}"]`).first().boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 3 });
  await page.mouse.move(x + dx, y, { steps: 3 });
  await page.mouse.up();
  await page.keyboard.press('Escape');
}

// A seeded board with both of them on it: the owner, and a visitor by its share link.
async function twoOnOneBoard(
  page: Page,
  browser: Browser,
  baseURL: string | undefined,
  // Where the squares sit: a page opens with the board's origin in its middle.
  at = { x: 500, y: 200 },
) {
  const owner = await mintGuest(page.request);
  const id = crypto.randomUUID();
  const square = (elId: string, x: number) => ({
    id: elId,
    type: 'shape',
    shape: 'square',
    x,
    y: at.y,
    width: 160,
    height: 100,
  });
  const seeded = await seedDocumentItem(page.request, owner, {
    id,
    name: 'Room',
    tabs: [
      {
        id: crypto.randomUUID(),
        name: 'Board',
        elements: [square('a', at.x), square('still', at.x + 500)],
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

  const ownerPage = await openAs(browser, baseURL!, `/document/${id}`, owner);
  await ownerPage.locator(CANVAS).waitFor();
  const peerPage = await openAs(browser, baseURL!, `/document/${id}?s=${code}`, null);
  // A visitor joins at once under a defaulted name (first-edit.md); Keep It confirms it from the name tray.
  await peerPage.getByRole('button', { name: 'Keep It' }).click();
  await peerPage.locator(CANVAS).waitFor();
  for (const p of [ownerPage, peerPage]) {
    await dismissQuickTour(p);
    await p.keyboard.press('v');
  }
  return { ownerPage, peerPage };
}

test('two peers dragging the same element at once end on the same position', async ({
  page,
  browser,
  baseURL,
}) => {
  const { ownerPage, peerPage } = await twoOnOneBoard(page, browser, baseURL);

  // Three rounds: each one a fresh race for the room's order.
  for (let round = 0; round < 3; round++) {
    await Promise.all([drag(ownerPage, 'a', 120), drag(peerPage, 'a', -120)]);
    // Both screens agree, to within a rounding of one tenth of the element's width (the zooms differ).
    await expect
      .poll(
        async () => {
          const [mine, theirs] = [await offset(ownerPage, 'a'), await offset(peerPage, 'a')];
          return Math.max(Math.abs(mine[0] - theirs[0]), Math.abs(mine[1] - theirs[1]));
        },
        { timeout: 10_000 },
      )
      .toBeLessThan(0.15);
  }

  await ownerPage.context().close();
  await peerPage.context().close();
});

// Undo takes back a person's own move after the other changed the same element, and never the other's change
// (liveworkspace/docs/specs/011-workbench/undo-with-others.md). It used to do nothing once anybody else had.
test('undo takes back my own move after someone else changed the same element', async ({
  page,
  browser,
  baseURL,
}) => {
  const { ownerPage, peerPage } = await twoOnOneBoard(page, browser, baseURL, {
    x: -250,
    y: -300,
  });
  // A drawing changes in edit mode (docs/specs/030-knowledgebase/editing.md); the other joins it on their own.
  await ensureEditMode(ownerPage);
  await expect(peerPage.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  for (const p of [ownerPage, peerPage]) await p.keyboard.press('v');
  const moved = `${CANVAS} [data-element-id="a"]`;
  const at = async (p: Page) => Math.round((await offset(p, 'a'))[0] * 10) / 10;
  const start = await at(ownerPage);
  await expect(async () => {
    await drag(ownerPage, 'a', 120);
    await expect.poll(() => at(ownerPage), { timeout: 2_000 }).not.toBe(start);
  }).toPass({ timeout: 10_000 });
  await expect.poll(() => at(peerPage), { timeout: 10_000 }).not.toBe(start);
  // Named by the peer: the element reaches the owner whole, their move in it.
  await expect(async () => {
    await peerPage.locator(moved).first().dblclick();
    await expect(peerPage.locator(`${CANVAS} [contenteditable="true"]`).first()).toBeFocused({
      timeout: 1_000,
    });
  }).toPass({ timeout: 10_000 });
  await peerPage.keyboard.type('theirs');
  await peerPage.keyboard.press('Escape');
  await peerPage.keyboard.press('Escape');
  await expect(ownerPage.locator(moved).first()).toContainText('theirs', { timeout: 10_000 });
  await ownerPage.keyboard.press('ControlOrMeta+z');
  for (const p of [ownerPage, peerPage]) {
    await expect.poll(() => at(p), { timeout: 10_000 }).toBe(start);
    await expect(p.locator(moved).first()).toContainText('theirs');
  }

  await ownerPage.context().close();
  await peerPage.context().close();
});
