import type { Page } from '@playwright/test';
import {
  dismissQuickTour,
  expect,
  expectNoPageErrors,
  pageOwnerHeaders,
  startBlankDocument,
  test,
} from './fixtures';

// The Files tab, named by its word and the count beside it once known ("Files 3"), which shows on every tab.
const FILES_TAB = /^Files\s*[\d,]*$/;

// What livediagram owns of the shared Explorer (@liveworkspace/explorer, liveworkspace/docs/specs/004-index/one-explorer.md): the
// editor's Explorer panel around the open canvas, its card for one the index never sees (the old
// /offline page only redirects to the Explorer's Offline view), and a canvas opened from the Explorer at /explorer (liveworkspace's page, from its site build, listing what the
// index holds through /api/index on this origin).

const CANVAS = '[data-canvas-a11y-root]';

const sidebar = (page: Page) => page.getByRole('navigation', { name: 'Sections' });

// Recent is a row of More, always in view (Work Tracker 1551: each space's Library holds its own pages).
async function showView(page: Page, name: string): Promise<void> {
  await sidebar(page).getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

// My Work opens on its Files, its first tab (Work Tracker 1895); pressing the open tab again keeps it.
async function showMyWorkFiles(page: Page): Promise<void> {
  await showView(page, 'My Work');
  await page.getByRole('tab', { name: FILES_TAB }).click();
  await expect(page.getByRole('tab', { name: FILES_TAB })).toHaveAttribute('aria-selected', 'true');
}

const row = (page: Page, title: string) =>
  page.locator('main').getByRole('link', { name: title, exact: true });

// The Explorer shows a change at once and writes it to the index behind it (optimistic). A step that then leaves the
// page waits until the index has taken the write: a navigation cancels a write still in flight, and the next page's
// list, read before the write lands, never shows it. A rename says nothing when it lands, so its answer is waited
// for. Asked before the step acts.
const indexWrite = (page: Page, method: string, path: string) =>
  page.waitForResponse(
    (r) =>
      r.request().method() === method &&
      new URL(r.url()).pathname === `/api/index${path}` &&
      r.ok(),
  );

async function openExplorerPanel(page: Page) {
  await page.getByRole('button', { name: 'Explorer', exact: true }).click();
  const current = page.getByRole('region', { name: 'Current canvas' });
  await expect(current).toBeVisible();
  return current;
}

test('the panel names the open canvas, and the Explorer opens it again', async ({
  page,
  pageErrors,
}) => {
  test.setTimeout(60_000);
  await startBlankDocument(page);
  await dismissQuickTour(page);
  const id = new URL(page.url()).pathname.split('/').pop()!;
  // startBlankDocument files it in a folder of its own (serverNewUrl): out to My Work's root, where this looks.
  const moved = await page.request.patch(`/api/index/items/${id}`, {
    headers: await pageOwnerHeaders(page),
    data: { folderId: null },
  });
  expect(moved.ok(), `move to the root: ${moved.status()}`).toBe(true);

  // The panel's card is the open canvas as the index has it; renaming it there renames it at the index.
  const current = await openExplorerPanel(page);
  await current.getByRole('button', { name: /^Rename / }).click();
  const input = current.getByRole('textbox', { name: /^Rename / });
  await input.fill('Payments flow');
  const renamed = indexWrite(page, 'PATCH', `/items/${id}`);
  await input.press('Enter');
  await expect(current.getByRole('button', { name: 'Rename Payments flow' })).toBeVisible();
  await renamed;

  // The Explorer lists it in My Work under that name, and its row is the canvas's address in the editor.
  await page.goto('/explorer');
  await showMyWorkFiles(page);
  await expect(row(page, 'Payments flow')).toBeVisible({ timeout: 15_000 });
  await row(page, 'Payments flow').click();
  await page.waitForURL(new RegExp(`/document/${id}`));
  await page.locator(CANVAS).waitFor({ timeout: 30_000 });

  // The open is recorded, so it is in Recent.
  await page.goto('/explorer');
  await showView(page, 'Recent');
  await expect(row(page, 'Payments flow')).toBeVisible();
  expectNoPageErrors(pageErrors);
});

// A canvas kept only in this browser, written to its offline store before the app loads (the app opens and
// upgrades the store itself; legacy-offline-store.spec.ts covers the upgrade).
async function keepInThisBrowser(page: Page, name: string): Promise<void> {
  await page.goto('/icon.svg');
  await page.evaluate(
    (docName) =>
      new Promise<void>((resolve, reject) => {
        const del = indexedDB.deleteDatabase('livediagram-offline');
        del.onsuccess = () => {
          const req = indexedDB.open('livediagram-offline', 1);
          req.onupgradeneeded = () => req.result.createObjectStore('diagrams', { keyPath: 'id' });
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction('diagrams', 'readwrite');
            tx.objectStore('diagrams').put({
              id: 'offline-this-browser-1',
              name: docName,
              folderId: null,
              createdAt: Date.now(),
              savedAt: Date.now(),
              tabs: [{ id: 't1', name: 'Tab 1', kind: 'diagram', elements: [] }],
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
          };
          req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
        };
      }),
    name,
  );
}

test('the panel shows a canvas kept here as its open item, and its menu deletes it after asking', async ({
  page,
  pageErrors,
}) => {
  test.setTimeout(60_000);
  await keepInThisBrowser(page, 'Kept on this laptop');
  await page.goto('/document/offline-this-browser-1');
  await page.locator(CANVAS).waitFor({ timeout: 30_000 });
  await dismissQuickTour(page);

  // The index never holds a canvas kept here, but the panel's This Canvas still shows its card, read from Offline; the
  // panel is a mini dashboard now (Work Tracker 1858), with no rail and no Offline list of its own.
  const current = await openExplorerPanel(page);
  await expect(current.getByText('Kept on this laptop')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Explorer sections' })).toHaveCount(0);
  await current.getByRole('button', { name: 'Canvas menu' }).click();
  await page.getByRole('menuitem', { name: /Delete Canvas/ }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete this canvas from this browser?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});

test('the old Offline page sends people to the Explorer, its query kept', async ({ page }) => {
  await page.goto('/offline?convert=sync&item=x');
  await page.waitForURL(/\/explorer\/offline\?convert=sync&item=x$/);
});

// Work Tracker 2018: a guest's new canvas is kept Offline, and the Explorer lives on liveworkspace.app, which can't
// read this browser's list (liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes along"). The editor's
// door from the open canvas goes to its own Offline view, where it is listed and marked, and opens again from there;
// every other door carries the list along (unit tests in @liveworkspace/explorer and the site cover the copy).
test('a guest’s new mind map is in the Explorer straight away, from the editor’s door', async ({
  page,
  pageErrors,
}) => {
  test.setTimeout(90_000);
  await page.goto('/new?template=mindmap');
  await page.waitForURL(/\/document\/[^/?#]+/, { timeout: 30_000 });
  await page.locator(CANVAS).waitFor({ timeout: 30_000 });
  await dismissQuickTour(page);
  const id = new URL(page.url()).pathname.split('/').pop()!;
  await expect
    .poll(() =>
      page.evaluate(
        (docId) =>
          (localStorage.getItem('liveworkspace:this-browser:livediagram') ?? '').includes(docId),
        id,
      ),
    )
    .toBe(true);

  // The logo is the door from the open canvas: its link was drawn before the canvas was made.
  await page.locator(`a[href="/explorer?item=${id}"]`).first().click();
  await page.waitForURL(/\/explorer\/offline/);
  const listed = page
    .locator('main')
    .getByRole('link', { name: /Untitled Mind Map/ })
    .first();
  await expect(listed).toBeVisible({ timeout: 15_000 });
  await listed.click();
  await page.waitForURL(new RegExp(`/document/${id}`));
  await page.locator(CANVAS).waitFor({ timeout: 30_000 });
  expectNoPageErrors(pageErrors);
});
