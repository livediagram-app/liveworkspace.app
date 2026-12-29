import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, startSite, test, untilHydrated } from './fixtures';

// Menus by keyboard alone (docs/specs/004-interface-design/menus.md): a command menu is a `menu` of
// menu items with one tab stop, the arrows, typeahead, a submenu on Right / Left, and focus back
// where it was on Escape; a control menu is a named non-modal dialog that takes focus when the
// keyboard opened it. Dark mode, desktop. MENU_SHOTS=<dir> also writes the focus-state screenshots.

const SHOTS = process.env.MENU_SHOTS;
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  // Let entrance fades settle, so the shot shows the resting colours.
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

test.describe('menus by keyboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  // A command menu by keyboard (menus.md): a page's More menu in the site map opens from Enter on its button with
  // focus on its first item, the arrows move through its items, and Escape closes it with focus back on the button.
  test("a page's More menu is a command menu, by keyboard alone", async ({ page, pageErrors }) => {
    await startSite(page, { template: 'bakery' });
    const more = page.getByRole('button', { name: 'More for Menu', exact: true });
    await expect(more).toHaveAttribute('aria-haspopup', 'menu');
    await more.focus();
    await page.keyboard.press('Enter');
    // Named by its page, inside the Page menu landmark.
    const menu = page
      .getByRole('region', { name: 'Page menu' })
      .getByRole('menu', { name: 'Menu' });
    await expect(menu).toBeVisible();
    const items = menu.getByRole('menuitem');
    await expect(items.first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(items.nth(1)).toBeFocused();
    await shot(page, 'after-page-menu-focus');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(more).toBeFocused();
    expectNoPageErrors(pageErrors);
  });

  // The section menu (site-editor.md "Sections"): a control menu, a named non-modal dialog (menus.md). A right-click
  // opens it at the pointer without taking focus, so neither the arrows nor Delete reach it or the section, and
  // Escape closes it.
  test('the section menu opens on a right-click as a control menu that leaves focus be', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    const frame = page.locator('[data-site-page] [data-site-frame="desktop"]');
    const sections = () =>
      frame
        .locator('[data-section]')
        .evaluateAll((els) => new Set(els.map((el) => el.getAttribute('data-section'))).size);
    const before = await sections();
    await frame.click({ position: { x: 400, y: 300 }, button: 'right' });
    const menu = page.getByRole('dialog', { name: 'Section menu' });
    await expect(menu).toBeVisible();
    for (const name of ['Add Comment', 'Move Down', 'Duplicate', 'Swap Layout', 'Delete'])
      await expect(menu.getByRole('button', { name, exact: true })).toBeVisible();
    expect(await menu.evaluate((el) => el.contains(document.activeElement))).toBe(false);
    await shot(page, 'after-section-menu');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    expect(await sections()).toBe(before);
    expectNoPageErrors(pageErrors);
  });

  // A site has no tab bar and so no tab menu (site-editor.md "One site, one tab"); the zoom presets stay.
  test('the zoom presets are a menu of one-of-a-set levels', async ({ page, pageErrors }) => {
    await startSite(page, { blank: true });

    const zoom = page.getByRole('button', { name: 'Fit to screen' }).first();
    await zoom.focus();
    // Focus alone no longer opens it; Down Arrow does, on the current level.
    await expect(page.getByRole('menu', { name: 'Zoom level' })).toHaveCount(0);
    await page.keyboard.press('ArrowDown');
    const presets = page.getByRole('menu', { name: 'Zoom level' });
    await expect(presets).toBeVisible();
    // The frame opens fitted, between the preset levels (none checked): focus lands inside the menu, on its first
    // item (docs/specs/004-interface-design/menus.md).
    await expect(presets.getByRole('menuitemradio', { checked: true })).toHaveCount(0);
    await expect(presets.getByRole('menuitemradio').first()).toBeFocused();
    await page.keyboard.press('End');
    await expect(presets.getByRole('menuitem', { name: 'Fit to screen' })).toBeFocused();
    await shot(page, 'after-zoom-menu-focus');
    await page.keyboard.press('Escape');
    await expect(presets).toHaveCount(0);
    await expect(zoom).toBeFocused();
    expectNoPageErrors(pageErrors);
  });

  // In an editor the logo is a plain link, with no site switcher: no chevron to reach, and hovering it opens no
  // card (liveworkspace/docs/specs/010-site/site-switcher.md "Where it shows").
  test('the editor logo opens no site switcher, on hover or from the keyboard', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    // No header bar (experiment): the logo has a card of its own beside the menu card (MenuCardLogo), or, with the
    // menu card heading the docked Pages sidebar, leads the card's band (ToolbarMenuCard's data-logo-in-band).
    const header = page.locator('[data-toolbar-menu]').locator('..');
    // The logo's own link: the canvas's "Built with livesites" line links home too.
    const logo = page
      .locator('[data-logo-card], [data-logo-in-band]')
      .getByRole('link', { name: 'livesites', exact: true });
    await untilHydrated(logo);
    await logo.hover();
    await logo.focus();
    await expect(header.getByRole('button', { name: 'Switch site' })).toHaveCount(0);
    await expect(page.getByRole('menu', { name: 'liveworkspace sites' })).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });
});
