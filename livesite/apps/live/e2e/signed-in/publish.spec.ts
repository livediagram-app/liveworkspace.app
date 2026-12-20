import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, startSite, test } from '../fixtures';
import { freshUserId, installSession } from './session';

// Publishing from the editor end to end (docs/specs/040-publishing/publishing.md): a signed-in owner publishes a site
// at a free address through the Publish panel, the host Worker serves it from the api's local bucket and namespace
// (scripts/e2e-stack.mjs E2E_HOST_PORT), a change counts as one to publish, Roll Back puts the earlier publish live,
// and Unpublish takes the site down.

const HOST = `http://localhost:${process.env.E2E_HOST_PORT ?? '3717'}`;

// The host's answer for a site, by its free address's name (`?site=` stands for `<name>.<SITES_DOMAIN>` locally).
async function served(
  page: Page,
  name: string,
): Promise<{ status: number; title: string; html: string }> {
  const res = await page.request.get(`${HOST}/?site=${name}`);
  const html = await res.text();
  return { status: res.status(), title: /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '', html };
}

const sheet = (page: Page) => page.locator('section[data-publish-sheet]');
const pill = (page: Page) => page.locator('[data-publish-pill]');

test('publish a site, count a change, roll back and unpublish', async ({ page, pageErrors }) => {
  // The host caches each address and site record for 30 seconds in memory and 30 at the edge (hosting.md "Finding a
  // site"), so a publish, a roll back or a takedown reaches it within about a minute: each poll allows that.
  test.setTimeout(300_000);
  const id = freshUserId('publish');
  await installSession(page, {
    id,
    firstName: 'Pia',
    lastName: 'Publisher',
    email: `${id}@e2e.test`,
  });
  await startSite(page, { template: 'bakery' });

  // First publish: the address the panel suggests, made unique for this run.
  await pill(page).click();
  await expect(sheet(page)).toBeVisible();
  const name = `e2e-${id.slice(-10).toLowerCase()}`;
  const address = sheet(page).getByLabel('Address', { exact: true });
  await address.fill(name);
  await expect(
    sheet(page)
      .getByText(/is free|available/i)
      .first(),
  ).toBeVisible({ timeout: 15_000 });
  await sheet(page).getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(sheet(page).getByText('Published. The site is live.')).toBeVisible({
    timeout: 60_000,
  });
  // The strip under the canvas says where.
  await expect(page.getByRole('button', { name: `Live at ${name}.livesite.app` })).toBeVisible();
  await expect.poll(async () => (await served(page, name)).status, { timeout: 15_000 }).toBe(200);
  const first = await served(page, name);
  // The template's home page, its nav naming the template's pages, and none of the editor's code.
  expect(first.title).toBe('Harbour &amp; Hearth');
  expect(first.html).toContain('<a href="/menu">Menu</a>');
  expect(first.html).not.toContain('/_next/');
  const firstTitle = first.title;
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);

  // One change: the home page's title, in the Pages panel. The pill counts it.
  await page
    .getByRole('toolbar', { name: 'Site' })
    .getByRole('button', { name: 'Pages', exact: true })
    .click();
  const pages = page.getByRole('region', { name: 'Pages' });
  await pages
    .getByRole('button', { name: /^Home Page/ })
    .first()
    .click();
  const title = pages.getByLabel('Title', { exact: true });
  await title.fill('Fresh Bread Daily');
  await title.press('Enter');
  await expect(pill(page)).toHaveAccessibleName(/1 change to publish/i, { timeout: 15_000 });

  // Publish the change, and the host serves it.
  await pill(page).click();
  await sheet(page).getByRole('button', { name: 'Publish 1 Change', exact: true }).click();
  // The home page keeps the site's name as its <title> (search results and tabs); its nav link takes the new title.
  const renamed = '<a href="/" aria-current="page">Fresh Bread Daily</a>';
  await expect
    .poll(async () => (await served(page, name)).html.includes(renamed), { timeout: 75_000 })
    .toBe(true);
  expect((await served(page, name)).title).toBe(firstTitle);
  await expect(sheet(page).getByText('The live site matches what you see here.')).toBeVisible();

  // Roll Back to the first publish: the host serves its nav again.
  await sheet(page)
    .getByRole('button', { name: /^Roll back to the publish from/ })
    .first()
    .click();
  await expect
    .poll(async () => (await served(page, name)).html.includes(renamed), { timeout: 75_000 })
    .toBe(false);
  expect((await served(page, name)).html).toContain('<a href="/" aria-current="page">Home</a>');

  // Unpublish: confirmed, and the address answers that the site isn't published.
  await sheet(page).getByRole('button', { name: 'Unpublish', exact: true }).click();
  await sheet(page).getByRole('button', { name: 'Unpublish Site', exact: true }).click();
  await expect(sheet(page).getByText('Unpublished').first()).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(
      async () => {
        const res = await page.request.get(`${HOST}/?site=${name}`);
        return res.status() === 410 && (await res.text()).includes("This site isn't published");
      },
      { timeout: 75_000 },
    )
    .toBe(true);
  expectNoPageErrors(pageErrors);
});
