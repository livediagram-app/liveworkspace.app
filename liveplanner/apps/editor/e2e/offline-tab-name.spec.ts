import type { Browser, Page } from '@playwright/test';
import { adoptGuest, expect, mintGuest, seedPlan, test } from './fixtures';

// A tab named while its editor had no connection is so named for everyone else with the plan open, even when the page is
// reloaded the moment it is back (docs/specs/012-collaboration/resync-without-reload.md "A save the room never heard
// of").

const CANVAS = '[data-canvas-a11y-root]';
const tabNames = (page: Page) =>
  page
    .locator('[data-tab-id]')
    .evaluateAll((tabs) => tabs.map((t) => (t.textContent ?? '').trim()).filter(Boolean));

async function openAs(browser: Browser, baseURL: string, owner: string, id: string): Promise<Page> {
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 860 } });
  await adoptGuest(context, owner);
  await context.addInitScript(() => localStorage.setItem('liveplanner:v2:name-confirmed', '1'));
  const page = await context.newPage();
  await page.goto(`/project/${id}`);
  await page.locator(CANVAS).waitFor({ timeout: 30_000 });
  return page;
}

// Two people in one plan, the first of them offline on a new tab whose start has been seen once, so its code is here.
async function twoPeople(page: Page, browser: Browser, baseURL: string) {
  const owner = await mintGuest(page.request);
  const id = crypto.randomUUID();
  const square = {
    id: 'a',
    type: 'shape',
    shape: 'square',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
  };
  const tabs = [{ id: crypto.randomUUID(), name: 'Tab 1', elements: [square] }];
  expect((await seedPlan(page.request, owner, { id, name: 'Plan', tabs })).ok()).toBe(true);
  const mine = await openAs(browser, baseURL, owner, id);
  const peer = await openAs(browser, baseURL, owner, id);
  const add = mine.getByRole('button', { name: 'Add tab' }).first();
  await add.click();
  await expect(mine.getByRole('button', { name: /^Empty Sheet/ })).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => tabNames(peer)).toEqual(['Tab 1', 'Tab 2']);
  await mine.waitForTimeout(1_500);
  await mine.context().setOffline(true);
  await add.click();
  await expect.poll(() => tabNames(mine)).toEqual(['Tab 1', 'Tab 2', 'Tab 3']);
  // Its first save fails under the name it was given.
  await mine.waitForTimeout(1_000);
  return { mine, peer };
}

test('a template picked offline names its tab for everyone, after a reload straight on reconnecting', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const { mine, peer } = await twoPeople(page, browser, baseURL!);
  await mine.getByRole('button', { name: /^Empty Sheet/ }).click();
  await expect.poll(() => tabNames(mine)).toEqual(['Tab 1', 'Tab 2', 'Sheet']);
  await mine.waitForTimeout(300);
  await mine.context().setOffline(false);
  await mine.reload();
  await expect.poll(() => tabNames(mine), { timeout: 20_000 }).toEqual(['Tab 1', 'Tab 2', 'Sheet']);
  await expect.poll(() => tabNames(peer), { timeout: 10_000 }).toEqual(['Tab 1', 'Tab 2', 'Sheet']);
});

test('so does a name given by hand, and a template picked with no reload after it', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const { mine, peer } = await twoPeople(page, browser, baseURL!);
  await mine.getByRole('button', { name: /^Empty Sheet/ }).click();
  await expect.poll(() => tabNames(mine)).toEqual(['Tab 1', 'Tab 2', 'Sheet']);
  await mine.context().setOffline(false);
  await expect.poll(() => tabNames(peer), { timeout: 20_000 }).toEqual(['Tab 1', 'Tab 2', 'Sheet']);

  await mine.context().setOffline(true);
  await mine.locator('[data-tab-id]').filter({ hasText: 'Sheet' }).first().dblclick();
  await mine.keyboard.press('ControlOrMeta+a');
  await mine.keyboard.type('By Hand');
  await mine.keyboard.press('Enter');
  await expect.poll(() => tabNames(mine)).toEqual(['Tab 1', 'Tab 2', 'By Hand']);
  await mine.context().setOffline(false);
  await mine.reload();
  await expect
    .poll(() => tabNames(peer), { timeout: 20_000 })
    .toEqual(['Tab 1', 'Tab 2', 'By Hand']);
});
