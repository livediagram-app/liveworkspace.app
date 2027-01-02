import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, serverNewUrl, test } from './fixtures';

// An edit made while a design moves between the server and this browser is never lost
// (docs/specs/006-design/offline-mode.md "Edits made while it moves").

const ELEMENTS = '[data-canvas-a11y-root] [data-element-id]';

// What this browser's record of the page's design holds: each tab's name and how many elements it has, or null.
const recordOf = (page: Page) =>
  page.evaluate(async () => {
    const id = location.pathname.split('/').pop()!;
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('livedesign-offline');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(new Error(String(open.error)));
    });
    const name = [...db.objectStoreNames][0];
    const rec = name
      ? await new Promise<{ tabs: { elements: unknown[] }[] } | undefined>((resolve) => {
          const get = db.transaction(name).objectStore(name).get(id);
          get.onsuccess = () => resolve(get.result as never);
        })
      : undefined;
    db.close();
    return rec ? rec.tabs.map((t) => t.elements.length) : null;
  });

test('what is made while Take Offline is copying is in the design afterwards', async ({
  page,
  pageErrors,
}) => {
  test.setTimeout(60_000);
  await page.goto(await serverNewUrl(page, '/new'));
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  // The copy's last read, the one that asks whether anything was saved since, is answered late: what is made here
  // meanwhile is saved after the server read its answer.
  let copied = false;
  let asked = false;
  await page.route(/\/api\/designs\/[^/]+(\/components)?$/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    if (route.request().url().endsWith('/components')) {
      copied = true;
      return route.fallback();
    }
    if (!copied || asked) return route.fallback();
    asked = true;
    const answer = await route.fetch();
    await page.waitForTimeout(2_500);
    await route.fulfill({ response: answer });
  });
  await page.getByRole('switch', { name: 'Sync Design to Server' }).click();
  await expect.poll(() => asked).toBe(true);
  await page.getByRole('button', { name: /^Website Wireframe/ }).click();
  await expect.poll(() => page.locator(ELEMENTS).count()).toBeGreaterThan(10);

  await expect.poll(() => recordOf(page), { timeout: 20_000 }).not.toBeNull();
  await expect.poll(async () => (await recordOf(page))?.[0] ?? 0).toBeGreaterThan(10);
  await page.reload();
  await expect.poll(() => page.locator(ELEMENTS).count()).toBeGreaterThan(10);
  expectNoPageErrors(pageErrors);
});
