import type { BrowserContext, Page } from '@playwright/test';
import { expect, expectNoPageErrors, pageOwnerHeaders, paletteTile, test } from './fixtures';

// An edit made while a canvas moves between this browser and the server is never lost
// (docs/specs/006-document/offline-mode.md "Edits made while it moves"), with the canvas open in two tabs of one browser.

const CANVAS = '[data-canvas-a11y-root]';
const shapes = (page: Page, name: string) =>
  page.locator(CANVAS).locator(`[data-element-id][aria-label^="${name}"]`);

// Where each shape lands, so none is dropped on another.
const AT: Record<string, { x: number; y: number }> = {
  Square: { x: 300, y: 250 },
  Circle: { x: 600, y: 250 },
  Diamond: { x: 900, y: 250 },
  Triangle: { x: 300, y: 480 },
  Hexagon: { x: 600, y: 480 },
};

async function add(page: Page, name: string, at = AT[name]!) {
  const before = await shapes(page, name).count();
  await page.bringToFront();
  await (await paletteTile(page, name)).dragTo(page.locator(CANVAS), { targetPosition: at });
  await expect(shapes(page, name)).toHaveCount(before + 1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
}

// The record this browser holds, or null.
const recordOf = (page: Page) =>
  page.evaluate(async () => {
    const id = location.pathname.split('/').pop()!;
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('livediagram-offline');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(new Error(String(open.error)));
    });
    const rec = await new Promise<{ tabs: { elements: { shape?: string }[] }[] } | undefined>(
      (resolve) => {
        const get = db.transaction('documents').objectStore('documents').get(id);
        get.onsuccess = () => resolve(get.result as never);
      },
    );
    db.close();
    return rec ? rec.tabs.flatMap((t) => t.elements.map((e) => e.shape)) : null;
  });

// What the server stores of the page's canvas.
async function storedOf(page: Page): Promise<(string | undefined)[]> {
  const id = new URL(page.url()).pathname.split('/').pop()!;
  const headers = await pageOwnerHeaders(page, {}, id);
  const read = async <T>(path: string) =>
    (await (await page.request.get(`/api/documents/${id}${path}`, { headers })).json()) as T;
  const doc = await read<{ document: { tabs: { id: string }[] } }>('');
  const tabs = await Promise.all(
    doc.document.tabs.map((t) =>
      read<{ tab: { elements: { shape?: string }[] } }>(`/tabs/${t.id}`),
    ),
  );
  return tabs.flatMap((t) => t.tab.elements.map((e) => e.shape));
}

async function openTwice(context: BrowserContext, page: Page): Promise<Page> {
  await page.goto('/new?blank=1');
  await page.waitForURL(/\/document\/[^/?#]+/, { timeout: 30_000 });
  await page.locator(CANVAS).waitFor({ timeout: 30_000 });
  await add(page, 'Square');
  await expect.poll(() => recordOf(page)).toEqual(['square']);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(shapes(other, 'Square')).toHaveCount(1);
  return other;
}

async function save(page: Page) {
  await page.getByRole('button', { name: 'Share, Offline' }).click();
  await page.getByRole('button', { name: 'Sync Canvas' }).click();
}

// The Share dialog stays open over the canvas once it has synced.
async function closeShare(page: Page) {
  const dialog = page.getByRole('dialog', { name: /^Share / });
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();
}

const sorted = async (read: Promise<(string | undefined)[]>) => (await read).sort();

test('the second tab’s edits are in the canvas after the first tab saves it to the server', async ({
  page,
  context,
  pageErrors,
}) => {
  test.setTimeout(90_000);
  const other = await openTwice(context, page);
  // Before the move: saved in this browser, and not on the first tab's screen.
  await add(other, 'Circle');
  await expect.poll(() => recordOf(other)).toEqual(['square', 'circle']);
  await add(page, 'Diamond');
  await expect.poll(async () => (await recordOf(page))?.length ?? 0).toBe(3);

  // During it: the create is held while the second tab draws.
  let letGo!: () => void;
  const held = new Promise<void>((resolve) => (letGo = resolve));
  let uploading = false;
  await page.route(/\/api\/documents$/, async (route) => {
    if (route.request().method() === 'POST') {
      uploading = true;
      await held;
    }
    await route.fallback();
  });
  await save(page);
  await expect.poll(() => uploading).toBe(true);
  await add(other, 'Triangle');
  await other.waitForTimeout(1_000);
  letGo();
  await expect(page.getByText(/^Synced\./)).toBeVisible({ timeout: 20_000 });
  // Just after it.
  await add(other, 'Hexagon');

  const all = ['circle', 'diamond', 'hexagon', 'square', 'triangle'];
  await expect.poll(() => sorted(storedOf(page)), { timeout: 20_000 }).toEqual(all);
  // Both tabs follow it, so an edit in the first goes over nothing the second made.
  await closeShare(page);
  await expect(shapes(page, 'Hexagon')).toHaveCount(1);
  await add(page, 'Square', { x: 900, y: 480 });
  await expect.poll(() => sorted(storedOf(page))).toEqual([...all, 'square'].sort());
  await expect(shapes(other, 'Square')).toHaveCount(2);
  expectNoPageErrors(pageErrors);
});

test('an edit made in the second tab just before the save is in the canvas', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const other = await openTwice(context, page);
  await add(other, 'Circle');
  await save(page);
  await expect(page.getByText(/^Synced\./)).toBeVisible({ timeout: 20_000 });
  await closeShare(page);
  await add(page, 'Diamond');
  await page.waitForTimeout(2_500);
  expect(await sorted(storedOf(page))).toEqual(['circle', 'diamond', 'square']);
});
