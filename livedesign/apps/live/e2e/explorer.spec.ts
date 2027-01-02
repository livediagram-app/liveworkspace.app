import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, test } from './fixtures';

// The Files tab, named by its word and the count beside it once known ("Files 3"), which shows on every tab.
const FILES_TAB = /^Files\s*[\d,]*$/;

// The shared Explorer (@liveworkspace/explorer, liveworkspace/docs/specs/004-index/one-explorer.md) lives on
// liveworkspace.app; production's router sends this app's /explorer there. The e2e stack serves the site's export at
// /explorer on this origin, standing in for liveworkspace.app: what it lists is the index's, reached through
// /api/index, and this browser's own designs (Offline) come to it as the pointers the app sends the index ("Offline on
// liveworkspace.app"), never from this origin's storage. One guest, every verb a person uses on a design: make it
// (Offline, a guest's default), see it listed Offline and open it from there, delete one through the app's action
// page, sync one to livedesign, rename it, open it, find it in Recent, file it in a new folder, delete it and restore
// it.

const sidebar = (page: Page) => page.getByRole('navigation', { name: 'Sections' });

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

// My Work's Trash is a tab of My Work's page, in its Vault folder (one-explorer.md "The row's folders").
async function showMyWorkTrash(page: Page): Promise<void> {
  await showView(page, 'My Work');
  await page.getByRole('tab', { name: 'Vault', exact: true }).click();
  await page.getByRole('tab', { name: 'Trash', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Trash', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
}

// Recent has no sidebar entry (Home's Most Used and Recent and the panel link to it): opened by address.
async function openView(page: Page, slug: 'recent', name: string): Promise<void> {
  await page.goto(`/explorer/${slug}`);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

const thisBrowserList = (page: Page) =>
  page.evaluate(
    (key) =>
      (
        (JSON.parse(localStorage.getItem(key) ?? '{}') as { items?: { id: string }[] }).items ?? []
      ).map((i) => i.id),
    'liveworkspace:this-browser:livedesign',
  );

const row = (page: Page, title: string) =>
  page.locator('main').getByRole('link', { name: title, exact: true });

async function rowAction(page: Page, title: string, action: string): Promise<void> {
  await page.getByRole('button', { name: `Menu for ${title}`, exact: true }).click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
}

// The Explorer shows a change at once and writes it to the index behind it (optimistic). A step that then leaves the
// page, or reads another list, waits until the index has taken the write: a navigation cancels a write still in
// flight, and a list read before the write lands never shows it. A move, a delete and a restore say so in a toast;
// a rename and the editor's open say nothing, so their answer is waited for. Asked before the step acts.
const indexWrite = (page: Page, method: string, path: string) =>
  page.waitForResponse(
    (r) =>
      r.request().method() === method &&
      new URL(r.url()).pathname === `/api/index${path}` &&
      r.ok(),
  );

// A toast names an item or a place inside isolates (U+2068 … U+2069, packages/explorer quoted.ts), so a name
// holding a bidi override never turns the sentence around.
const toast = (page: Page, text: string) =>
  page.getByRole('status').getByText(text, { exact: true });

// A new design, Offline: /new is what the welcome's Start Blank opens (its startBlankHref), which makes a guest's design
// kept in this browser and opens it (docs/specs/006-design/save-locations.md "The default depends on who is creating").
async function newOfflineDesign(page: Page): Promise<string> {
  await page.goto('/new?start=blank');
  await page.waitForURL(/\/design\/[0-9a-f-]{36}/, { timeout: 30_000 });
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  const id = new URL(page.url()).pathname.split('/').pop()!;
  await expect.poll(() => thisBrowserList(page)).toContain(id);
  return id;
}

// Renames the open design from the editor's search (one-explorer.md "Rename from the search"), its first real change:
// an untouched new design is never sent to the index. Resolves once the app has sent its Offline list (the pointers,
// two seconds after the list settles), so the Explorer reads it.
async function renameInEditor(page: Page, name: string): Promise<void> {
  const sent = indexWrite(page, 'PUT', '/offline-pointers/livedesign');
  await page.keyboard.press('ControlOrMeta+k');
  // Type only once the search holds focus: keys sent before it does reach the canvas as tool shortcuts.
  const search = page.getByRole('combobox', { name: 'Search' });
  await expect(search).toBeFocused();
  await search.fill('Rename Design');
  await expect(page.getByRole('option', { name: /^Rename Design/ })).toBeVisible();
  await page.keyboard.press('Enter');
  const field = page.getByRole('textbox', { name: /^Rename / });
  await expect(field).toBeFocused();
  await field.fill(name);
  await field.press('Enter');
  await sent;
}

// The action page sends the person back to the Explorer only on liveworkspace.app (no open redirect), so from this
// stand-in it goes to the local site's Explorer: brought back to the same view here, as liveworkspace.app would be.
async function explorerComesBackHere(page: Page, baseURL: string): Promise<void> {
  const here = new URL(baseURL).origin;
  await page.route(
    (url) => url.origin !== here && /^\/explorer(\/|$)/.test(url.pathname),
    (route) => {
      const url = new URL(route.request().url());
      return route.fulfill({
        status: 302,
        headers: { location: `${here}${url.pathname}${url.search}` },
      });
    },
  );
}

const offlineRow = (page: Page, id: string) => page.locator(`[data-this-browser-row="${id}"]`);

async function showOffline(page: Page): Promise<void> {
  await sidebar(page)
    .getByRole('button', { name: /^Offline/ })
    .click();
}

test('a guest makes, syncs, renames, opens, files, deletes and restores a design', async ({
  page,
  pageErrors,
  baseURL,
}) => {
  // Two designs, the editor, the action page and every Explorer view: more than the default budget.
  test.setTimeout(60_000);
  await explorerComesBackHere(page, baseURL!);

  // One to delete through the action page: the Explorer lists it under Offline, from the pointers.
  const spare = await newOfflineDesign(page);
  await renameInEditor(page, 'Spare');
  await page.goto('/explorer');
  await showOffline(page);
  await expect(offlineRow(page, spare)).toBeVisible();
  await expect(offlineRow(page, spare).getByText('Spare', { exact: true })).toBeVisible();

  // Delete is asked in the Explorer, then done by the app on its own storage (its /offline-action page, which asks
  // again here: the stand-in's referrer is not liveworkspace.app's) and comes straight back to the Explorer.
  await page.getByRole('button', { name: 'Delete Spare', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await page.waitForURL(/\/offline-action\?/);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.waitForURL(/\/explorer(\/|\?|$)/, { timeout: 15_000 });
  await expect.poll(() => thisBrowserList(page)).not.toContain(spare);
  // The app sent its list again before coming back, so the Explorer reads it gone: nothing is Offline, and the
  // sidebar has no Offline Space to show.
  await expect(sidebar(page).getByRole('button', { name: 'Home', exact: true })).toBeVisible();
  await expect(sidebar(page).getByRole('button', { name: /^Offline/ })).toHaveCount(0);
  await expect(offlineRow(page, spare)).toHaveCount(0);

  // The one to keep: listed Offline, and its row opens it in the editor.
  const id = await newOfflineDesign(page);
  await renameInEditor(page, 'Draft');
  await page.goto('/explorer');
  await showOffline(page);
  await offlineRow(page, id).getByRole('link').first().click();
  await page.waitForURL(new RegExp(`/design/${id}`));
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });

  // Sharing needs it on livedesign: Share offers Sync Design first, which moves it there in place.
  await page.getByRole('button', { name: /^Share, / }).click();
  await page.getByRole('button', { name: 'Sync Design', exact: true }).click();
  await expect.poll(() => thisBrowserList(page), { timeout: 15_000 }).not.toContain(id);
  await page.keyboard.press('Escape');

  // It is listed in My Work, under the name it was given. Its links are the item's address in its app (an
  // absolute URL on the app's origin); the card's preview is a second link, "Open <title>", so the title is read from
  // the one without that label.
  await page.goto('/explorer');
  await showMyWorkFiles(page);
  const made = page.locator(`main a[href$="/design/${id}"]:not([aria-label])`);
  await expect(made).toBeVisible();
  const firstTitle = (await made.innerText()).trim();

  // Rename, in place.
  await rowAction(page, firstTitle, 'Rename');
  const input = page.getByRole('textbox', { name: `Rename ${firstTitle}` });
  await input.fill('Roadmap');
  const renamed = indexWrite(page, 'PATCH', `/items/${id}`);
  await input.press('Enter');
  await expect(row(page, 'Roadmap')).toBeVisible();
  await renamed;

  // Open: the row is the design's address in the editor.
  const opened = indexWrite(page, 'POST', `/items/${id}/open`);
  await row(page, 'Roadmap').click();
  await page.waitForURL(new RegExp(`/design/${id}`));
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  await opened;

  // The open is recorded, so it is in Recent.
  await openView(page, 'recent', 'Recent');
  await expect(row(page, 'Roadmap')).toBeVisible();

  // File it in a new folder, made from the move dialog.
  await showMyWorkFiles(page);
  await rowAction(page, 'Roadmap', 'Change Folder');
  const move = page.getByRole('dialog', { name: 'Move to folder' });
  await move.getByRole('button', { name: /^New Folder/ }).click();
  await move.getByRole('textbox', { name: 'New folder name' }).fill('Q3');
  await move.getByRole('button', { name: 'Create', exact: true }).click();
  await move.getByRole('button', { name: /^Q3/ }).first().click();
  await move.getByRole('button', { name: 'Move Here' }).click();
  await expect(move).toBeHidden();
  await expect(row(page, 'Roadmap')).toBeHidden();
  await expect(toast(page, 'Moved “\u2068Roadmap\u2069” to \u2068Q3\u2069.')).toBeVisible();
  await page.locator('main').getByText('Q3', { exact: true }).first().click();
  await expect(row(page, 'Roadmap')).toBeVisible();

  // Delete it: it goes to the Trash, and Restore brings it back.
  await rowAction(page, 'Roadmap', 'Delete Design');
  await expect(row(page, 'Roadmap')).toBeHidden();
  await expect(toast(page, 'Moved “\u2068Roadmap\u2069” to the Trash.')).toBeVisible();
  await showMyWorkTrash(page);
  await expect(page.locator('main').getByText('Roadmap', { exact: true })).toBeVisible();
  // A Trash row has its own Restore button, no row menu.
  await page.locator('main').getByRole('button', { name: 'Restore Roadmap', exact: true }).click();
  await expect(page.locator('main').getByText('Roadmap', { exact: true })).toBeHidden();
  await expect(toast(page, '“\u2068Roadmap\u2069” restored.')).toBeVisible();
  await openView(page, 'recent', 'Recent');
  await expect(row(page, 'Roadmap')).toBeVisible();

  expectNoPageErrors(pageErrors);
});

// The Explorer lists what the index holds for the person, every app's items each time it opens, and the header's Which
// Apps picker narrows it to this app's and back (Work Tracker 1671).
test('the Explorer opens on every app’s items, and the header’s switch narrows them to livedesign’s', async ({
  page,
  pageErrors,
}) => {
  // The switch sits in the page header, beside the account menu, and opens on All Apps (Work Tracker 1671).
  await page.goto('/explorer');
  await showMyWorkFiles(page);
  // The Which Apps picker (one-explorer.md "Which Apps", owner 2026-12-12): its button names the choice, and its panel
  // ticks one app, several or All Apps.
  const picker = page.getByRole('button', { name: /^Which apps:/ });
  await expect(picker).toHaveAccessibleName('Which apps: All Apps');
  await picker.click();
  const allApps = page.getByRole('checkbox', { name: /^All Apps/ });
  await expect(allApps).toBeChecked();
  await page.getByRole('checkbox', { name: 'livedesign', exact: true }).click();
  await expect(picker).toHaveAccessibleName('Which apps: livedesign');
  await expect(page.getByRole('checkbox', { name: 'livedesign', exact: true })).toBeChecked();
  await allApps.click();
  await expect(picker).toHaveAccessibleName('Which apps: All Apps');
  await expect(allApps).toBeChecked();
  expectNoPageErrors(pageErrors);
});
