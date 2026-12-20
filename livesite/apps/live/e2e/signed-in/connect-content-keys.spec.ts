import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, startSite, test } from '../fixtures';
import { freshUserId, installSession } from './session';

// Connect Content's keys (docs/specs/050-connected-content/connected-content.md "Connect Content";
// docs/specs/004-interface-design/site-editor.md "Keyboard"): Escape closes the sheet with nothing changed, wherever
// focus is in it, and a key pressed in the sheet never acts on the section behind it. The editor's own keys listen on
// the window first, so Escape once cleared the section's selection and left the sheet up, and Delete removed the
// section being connected.

const sheet = (page: Page) => page.getByRole('region', { name: 'Connect Content' });

async function insertArticles(page: Page) {
  // Articles is a kind in the Connected gallery, in the category bar's More.
  await page
    .getByRole('toolbar', { name: 'Site' })
    .getByRole('button', { name: 'More Categories' })
    .click();
  await page.getByRole('menuitem', { name: 'Connected' }).click();
  const gallery = page.locator('[data-category-flyout]');
  await gallery.getByRole('button', { name: /^Articles/ }).click();
  await gallery.locator('[data-flyout-item]').first().click();
  await expect(sheet(page)).toBeVisible();
}

test('Escape closes Connect Content from anywhere in it, and Delete there keeps the section', async ({
  page,
  pageErrors,
}) => {
  const id = freshUserId('connectkeys');
  await installSession(page, {
    id,
    firstName: 'Cora',
    lastName: 'Connect',
    email: `${id}@e2e.test`,
  });
  await startSite(page, { blank: true });
  const sections = page.locator('[data-site-frame="desktop"]').first();
  const count = async () =>
    sections.evaluate((host) => host.shadowRoot?.querySelectorAll('[data-section]').length ?? 0);

  await insertArticles(page);
  const withArticles = await count();
  // Focus on the sheet's own Cancel, not in a field: Delete there is the sheet's, never the section's.
  await sheet(page).getByRole('button', { name: 'Cancel', exact: true }).focus();
  await page.keyboard.press('Delete');
  await expect(sheet(page)).toBeVisible();
  expect(await count()).toBe(withArticles);
  // Escape closes it, nothing changed, and the section stays selected.
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole('toolbar', { name: 'Section' })).toBeVisible();
  expect(await count()).toBe(withArticles);

  // Opened again from the section's toolbar, with focus left on the page: Escape still closes it.
  await page
    .getByRole('toolbar', { name: 'Section' })
    .getByRole('button', { name: 'Connect Content' })
    .click();
  await expect(sheet(page)).toBeVisible();
  await page.locator('body').focus();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});
