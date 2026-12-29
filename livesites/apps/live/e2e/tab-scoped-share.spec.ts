import {
  test,
  expect,
  expectNoPageErrors,
  adoptGuest,
  mintGuest,
  ownerHeaders,
  seedDesign,
  putStartSiteAway,
} from './fixtures';

// Tab-scoped share links (docs/specs/013-workspace/tab-scoped-share-links.md "Owner experience"), end to end: a site
// has one tab, so livesites hands the shared Share dialog no tabs and the dialog offers no tab choice, even for an item
// that still stores several (old data). Every pass it makes opens the whole site.
//
// The Share dialog is the shared one, `@liveworkspace/explorer`'s ShareDialog (its roles and labels are pinned by
// packages/explorer/src/dialogs/ShareDialog.test.tsx "what a pass opens"): the composer's "Tabs this link opens"
// select shows only for two or more tabs, as does each pass's "Tabs this pass opens".

test("a site's Share dialog offers no tab choice", async ({ page, baseURL }) => {
  const owner = await mintGuest(page.request);
  const liveDoc = crypto.randomUUID();
  const box = (id: string, label: string) => ({
    id,
    type: 'shape',
    shape: 'rectangle',
    x: 200,
    y: 160,
    width: 220,
    height: 110,
    label,
  });
  // Three stored tabs, as old data might hold: the editor shows one, and so does Share.
  const seeded = await seedDesign(
    page.request,
    ownerHeaders(owner, { Origin: new URL(baseURL!).origin }),
    {
      id: liveDoc,
      name: 'Launch plan',
      tabs: [
        { id: crypto.randomUUID(), name: 'Pricing', elements: [box('p1', 'Plans')] },
        { id: crypto.randomUUID(), name: 'Roadmap', elements: [box('r1', 'Q3 beta')] },
        { id: crypto.randomUUID(), name: 'Hiring', elements: [] },
      ],
    },
  );
  expect(seeded.ok()).toBe(true);

  await adoptGuest(page, owner);
  await page.addInitScript(() => localStorage.setItem('livesites:v2:name-confirmed', '1'));
  await page.goto(`/design/${liveDoc}`);
  // The seeded tabs hold wireframes and no site: Start a Site, which the owner puts away.
  await putStartSiteAway(page);
  await page.getByRole('button', { name: /^Share, / }).click();
  // Named "Share <the site>", headed "Share This Site".
  const dialog = page.getByRole('dialog', { name: 'Share Launch plan' });
  const composer = dialog.getByRole('region', { name: 'Issue a pass' });
  await expect(composer.getByRole('button', { name: 'Create Pass' })).toBeVisible();
  await expect(composer.getByRole('combobox', { name: 'Tabs this link opens' })).toHaveCount(0);
  await composer.getByRole('button', { name: 'Create Pass' }).click();
  const pass = dialog
    .getByRole('region', { name: /^Passes/ })
    .locator('[data-share-link]')
    .first();
  await expect(pass.getByRole('textbox', { name: /pass link$/ })).toBeVisible();
  await expect(pass.getByRole('combobox', { name: 'Tabs this pass opens' })).toHaveCount(0);
});

test('the owner is never scoped', async ({ page, pageErrors }) => {
  await page.goto('/new?blank=1');
  await page.locator('[data-canvas-a11y-root]').waitFor();
  await expect(page.getByRole('button', { name: 'Not shared' })).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});
