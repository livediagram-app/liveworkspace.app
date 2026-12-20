import type { Locator, Page } from '@playwright/test';
import { auditContrast } from '@liveworkspace/e2e-kit/contrast';
import { expect, expectNoPageErrors, startSite, test } from './fixtures';

// Hover cards (docs/specs/004-interface-design/tooltips-hover-cards-popovers.md) on the site editor's chrome, in a
// real browser: instant on hover and on keyboard focus, Escape, hoverability, and the dark palette. The site
// editor's controls carry hover cards (a title and what the control does); it has no captioned palette tiles, so
// no plain tooltip pill.
test.use({ colorScheme: 'dark' });

const HOVER_CARD = '[role="tooltip"][data-hint="hover-card"]';
// Well under the tooltip's 1 s delay, and well over a frame: "instant" means this.
const INSTANT_MS = 300;

const styleButton = (page: Page) => page.getByRole('button', { name: 'Style', exact: true });

async function openEditor(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startSite(page, { blank: true });
}

// Park the pointer on empty canvas, away from every trigger.
async function parkPointer(page: Page) {
  await page.mouse.move(1300, 500);
}

// Focus a control by keyboard, so :focus-visible holds as it does for a user.
async function keyboardFocus(page: Page, target: Locator) {
  await target.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(target).toBeFocused();
}

test.describe('Hover card', () => {
  test('opens at once on hover, with its title and description', async ({ page, pageErrors }) => {
    await openEditor(page);
    await parkPointer(page);
    await styleButton(page).hover();
    const card = page.locator(HOVER_CARD);
    await expect(card).toBeVisible({ timeout: INSTANT_MS });
    await expect(card).toContainText('Style');
    await expect(card).toContainText(
      "One-click presets and fine tuning for the whole site's look.",
    );
    expectNoPageErrors(pageErrors);
  });

  test('names the device, its breakpoint and the keys on the device selector', async ({
    page,
    pageErrors,
  }) => {
    await openEditor(page);
    await parkPointer(page);
    await page
      .getByRole('toolbar', { name: 'Site' })
      .getByRole('button', { name: /^Device: / })
      .hover();
    const card = page.locator(HOVER_CARD);
    await expect(card).toBeVisible({ timeout: INSTANT_MS });
    await expect(card).toContainText('Desktop 1440');
    await expect(card).toContainText('Shortcuts: 1, 2 and 3.');
    expectNoPageErrors(pageErrors);
  });

  test('opens on keyboard focus, and Escape dismisses it', async ({ page, pageErrors }) => {
    await openEditor(page);
    await parkPointer(page);
    await keyboardFocus(page, page.getByRole('button', { name: 'Add Page', exact: true }).first());
    const card = page.locator(HOVER_CARD);
    await expect(card).toBeVisible({ timeout: INSTANT_MS });
    await expect(card).toContainText('Add Page');
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });

  test('never takes a press, and leaving the control closes it', async ({ page, pageErrors }) => {
    await openEditor(page);
    await parkPointer(page);
    await styleButton(page).hover();
    const card = page.locator(HOVER_CARD);
    await expect(card).toBeVisible({ timeout: INSTANT_MS });
    await expect(card).toHaveCSS('pointer-events', 'none');
    await parkPointer(page);
    await expect(card).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });
});

// A hint's colours as sRGB bytes, and the palette tokens they should resolve to, read in the page.
// Painting through a 1x1 canvas reads every colour space Tailwind v4 computes (lab, oklch).
async function hintColours(page: Page, selector: string) {
  return page.locator(selector).evaluate((el) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgb = (value: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)).join(',');
    };
    const token = (name: string) =>
      rgb(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
    const style = getComputedStyle(el);
    return {
      surface: rgb(style.backgroundColor),
      border: rgb(style.borderTopColor),
      borderWidth: style.borderTopWidth,
      slate900: token('--color-slate-900'),
      slate800: token('--color-slate-800'),
      slate700: token('--color-slate-700'),
    };
  });
}

// Dark mode paints hints in the dark chrome's own colours (Steel), never a lighter card
// (docs/specs/004-interface-design/tooltips-hover-cards-popovers.md, Dark mode).
test.describe('Hints in dark mode', () => {
  test('a hover card is the dark card surface with a dark border, and reads at 4.5:1', async ({
    page,
    pageErrors,
  }) => {
    await openEditor(page);
    await parkPointer(page);
    await styleButton(page).hover();
    await expect(page.locator(HOVER_CARD)).toBeVisible({ timeout: INSTANT_MS });

    const dark = await hintColours(page, HOVER_CARD);
    expect(dark.surface).toBe(dark.slate800);
    expect(dark.border).toBe(dark.slate700);
    const report = await auditContrast(page, HOVER_CARD);
    expect(report.measured).toBe(2); // title and description
    expect(report.lowest).toBeGreaterThanOrEqual(4.5);
    expectNoPageErrors(pageErrors);
  });
});
