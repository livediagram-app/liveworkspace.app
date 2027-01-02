import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, startSite, test } from '../fixtures';
import { freshUserId, installSession } from './session';

// The site dashboard end to end (docs/specs/040-publishing/site-dashboard.md): the switch keeps the page and place, a
// publish from it goes live, and a visit to the published site, served by the host Worker, is counted once however many
// pages it opens, with no cookie set, and read back in the editor.

// Playwright's own says HeadlessChrome, which is a known bot's and never counted.
const PERSON =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

const dashboard = (page: Page) => page.locator('[data-site-dashboard]');
const view = (page: Page, name: 'Pages' | 'Dashboard') =>
  page.getByRole('tab', { name, exact: true });

test('the dashboard publishes, and counts a visit once', async ({ page, browser, pageErrors }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const id = freshUserId('dash');
  await installSession(page, { id, firstName: 'Dee', lastName: 'Dash', email: `${id}@e2e.test` });
  await startSite(page, { template: 'bakery' });

  // Another page, then the Dashboard and back: the same page, where it was.
  const shown = page.locator('[data-site-page]');
  const home = await shown.getAttribute('data-site-page');
  await page
    .getByRole('list', { name: 'Site Map' })
    .getByRole('button', { name: /^Menu/ })
    .first()
    .click();
  await expect(shown).not.toHaveAttribute('data-site-page', home!);
  const menu = await shown.getAttribute('data-site-page');
  await page.waitForTimeout(600);
  const world = page.locator('[data-canvas-content]').first();
  const place = await world.getAttribute('style');
  await view(page, 'Dashboard').click();
  await expect(dashboard(page)).toContainText('Visits start when you publish');
  await expect(world).toHaveAttribute('inert', '');
  await view(page, 'Pages').click();
  await expect(dashboard(page)).toHaveCount(0);
  await expect(shown).toHaveAttribute('data-site-page', menu!);
  expect(await world.getAttribute('style')).toBe(place);
  await expect(world).not.toHaveAttribute('inert', '');

  // A first publish from the dashboard chooses its address in the Publish panel.
  await view(page, 'Dashboard').click();
  await dashboard(page).getByRole('button', { name: 'Publish', exact: true }).click();
  const sheet = page.locator('section[data-publish-sheet]');
  const name = `e2e-${id.slice(-10).toLowerCase()}`;
  await sheet.getByLabel('Address', { exact: true }).fill(name);
  await sheet
    .getByText(/is free|available/i)
    .first()
    .waitFor();
  await sheet.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(sheet.getByText('Published. The site is live.')).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press('Escape');
  await expect(dashboard(page)).toContainText('No visits yet');

  // A person arrives from another website and opens a second page: one visit, two views, no cookie.
  const visitor = await browser.newContext({ userAgent: PERSON });
  const visit = await visitor.newPage();
  const url = `/live/${name}/`;
  await visit.goto(url, { referer: 'https://www.harbourmarket.example/stalls?id=7' });
  await visit.getByRole('link', { name: 'Menu', exact: true }).first().click();
  await expect(visit).toHaveURL(/\/menu$/);
  expect(await visitor.cookies()).toEqual([]);
  await visitor.close();
  // The owner's own look from the dashboard is not counted.
  const [look] = await Promise.all([
    page.waitForEvent('popup'),
    dashboard(page).getByRole('link', { name: 'Open Site' }).first().click(),
  ]);
  await look.close();

  await expect
    .poll(
      async () => {
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await page.waitForTimeout(500);
        return dashboard(page).locator('#site-dashboard-from').innerText();
      },
      { timeout: 40_000 },
    )
    .toContain('harbourmarket.example');
  const visits = dashboard(page).locator('#site-dashboard-visits');
  await expect(visits.locator('dd').first()).toHaveText('1');
  for (const name of ['Home', 'Menu'])
    await expect(dashboard(page).getByRole('button', { name: `${name} 1 view` })).toBeVisible();
  expectNoPageErrors(pageErrors);
});
