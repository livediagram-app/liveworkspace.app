import type { Locator, Page } from '@playwright/test';
import { expect, test, expectNoPageErrors, startSite } from './fixtures';

// The runtime motion guard (docs/specs/004-interface-design/motion.md "Enforcement").
//
// The static guard reads source; this one watches what the browser actually runs.
// Every animation and transition that starts while chrome surfaces open is
// recorded with its computed timing, and each one that isn't canvas motion or an
// ambient loop must settle, delay included, within 250ms. That is the only place
// a cascade's delay (set on `.stagger-enter`) meets its item's duration (set by an
// `animate-*` utility), so it is the only place their sum can be checked.

const CEILING_MS = 250;

type Motion = {
  name: string;
  target: string;
  delay: number;
  active: number;
  iterations: number;
};

// Installed before any app code: records every animation / transition as it
// starts, from the element it runs on. Canvas elements (anything inside an
// element wrapper) are canvas motion with their own specs, so they are skipped.
function recordMotion(): void {
  const w = window as unknown as { __motion: Motion[] };
  w.__motion = [];
  const record = (event: Event) => {
    const el = event.target;
    if (!(el instanceof Element) || el.closest('[data-element-id]')) return;
    for (const anim of el.getAnimations()) {
      const timing = anim.effect?.getComputedTiming();
      if (!timing) continue;
      const css = anim as Animation & { animationName?: string; transitionProperty?: string };
      w.__motion.push({
        name: css.animationName ?? css.transitionProperty ?? anim.constructor.name,
        target: `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').slice(0, 60)}`,
        delay: Number(timing.delay ?? 0),
        active: Number(timing.activeDuration ?? 0),
        iterations: Number(timing.iterations ?? 1),
      });
    }
  };
  document.addEventListener('animationstart', record, true);
  document.addEventListener('transitionrun', record, true);
}

type MotionRecord = Motion;

async function recorded(page: Page): Promise<MotionRecord[]> {
  return page.evaluate(() => (window as unknown as { __motion: Motion[] }).__motion);
}

// Chrome motion only: loops and repeating pulses are ambient indicators.
const transitions = (all: MotionRecord[]) =>
  all.filter((m) => Number.isFinite(m.active) && m.iterations < 2);

// A template's site, so the site map has pages to open a menu on and the frame sections to select.
async function startBlank(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startSite(page, { template: 'bakery' });
}

/** Open a chrome surface, let its motion play out, and close it again. `shown` is the surface
 *  itself, for one whose code loads on demand (Settings, Search): its motion starts only once it
 *  arrives, which on a cold CI runner can be most of the 400ms, so the wait starts from there. */
async function openAndClose(
  page: Page,
  open: () => Promise<void>,
  close: () => Promise<void> = () => page.keyboard.press('Escape'),
  shown?: Locator,
): Promise<void> {
  await open();
  if (shown) await shown.waitFor();
  await page.waitForTimeout(400);
  await close();
  await page.waitForTimeout(300);
}

/** A trigger that opens and closes its own surface. */
async function toggle(page: Page, name: string): Promise<void> {
  const trigger = page.getByRole('button', { name, exact: true });
  await openAndClose(
    page,
    () => trigger.click(),
    () => trigger.click(),
  );
}

// The site editor's chrome (docs/specs/004-interface-design/site-editor.md "The chrome"), each surface opened and
// closed: a gallery from the category bar, the device selector, a section's Design and its menu, Style and a Fine Tune
// part, a page's More menu, the Pages sidebar folded and back, the breakpoint keys, the zoom presets, the Explorer,
// Settings and the Search.
async function tourTheChrome(page: Page): Promise<void> {
  const frame = page.locator('[data-site-page] [data-site-frame="desktop"]');
  const bar = page.getByRole('toolbar', { name: 'Site' });
  await openAndClose(
    page,
    () => bar.getByRole('button', { name: 'Intro', exact: true }).click(),
    undefined,
    page.locator('[data-category-flyout]'),
  );
  await openAndClose(
    page,
    () => page.getByRole('button', { name: /^Device: / }).click(),
    undefined,
    page.getByRole('dialog', { name: /^Device: / }),
  );
  // A section selected: its toolbar and Design in the right panel; then its menu from a right-click.
  await openAndClose(page, () => frame.click({ position: { x: 400, y: 300 } }));
  await openAndClose(page, () => frame.click({ position: { x: 400, y: 300 }, button: 'right' }));
  await page.keyboard.press('Escape');
  await toggle(page, 'Style');
  await page.getByRole('button', { name: 'Style', exact: true }).click();
  await page.waitForTimeout(400);
  await openAndClose(page, () =>
    page
      .getByRole('dialog', { name: 'Style' })
      .getByRole('button', { name: /^Type/ })
      .first()
      .click(),
  );
  await page.getByRole('button', { name: 'Style', exact: true }).click();
  await page.waitForTimeout(300);
  await openAndClose(page, () =>
    page.getByRole('button', { name: 'More for Menu', exact: true }).click(),
  );
  await openAndClose(
    page,
    () => page.getByRole('button', { name: 'Collapse Pages', exact: true }).click(),
    () => page.getByRole('button', { name: 'Expand Pages', exact: true }).click(),
  );
  await openAndClose(
    page,
    () => page.keyboard.press('2'),
    () => page.keyboard.press('1'),
  );
  await openAndClose(page, async () => {
    await page.getByRole('button', { name: 'Fit to screen' }).first().focus();
    await page.keyboard.press('ArrowDown');
  });
  // The Explorer popover: its scrim covers the button while it is open, so Escape closes it.
  await openAndClose(page, () =>
    page.getByRole('button', { name: 'Explorer', exact: true }).click(),
  );
  await openAndClose(
    page,
    () => page.getByRole('button', { name: 'Application settings' }).click(),
    undefined,
    page.getByRole('dialog', { name: 'Settings' }),
  );
  // The Search panel is the tour's one fly-up-in, which the budget test asserts it saw.
  await openAndClose(
    page,
    async () => {
      // Search, first in the Tools at the Pages sidebar's foot (liveworkspace/docs/specs/004-index/footer-tools-menu.md).
      await page.locator('[data-tools-button]').click();
      await page.locator('[data-tools-item="search"]').click();
    },
    undefined,
    page.locator('.animate-fly-up-in').first(),
  );
}

test.describe('Motion budget', () => {
  test('every chrome animation settles within 250ms', async ({ page, pageErrors }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
    await page.addInitScript(recordMotion);
    await startBlank(page);
    await tourTheChrome(page);

    const seen = transitions(await recorded(page));
    // Guard against the probe going blind: menus, dialogs and hovers all ran.
    expect(seen.length).toBeGreaterThan(20);
    expect(seen.some((m) => m.name === 'menu-drop')).toBe(true);
    expect(seen.some((m) => m.name === 'fly-up-in')).toBe(true);

    const slow = seen
      .filter((m) => m.delay + m.active > CEILING_MS)
      .map((m) => `${m.name} ${m.delay}+${m.active}ms on ${m.target}`);
    expect(slow, `chrome motion past ${CEILING_MS}ms:\n${slow.join('\n')}`).toEqual([]);
    expectNoPageErrors(pageErrors);
  });

  test('reduced motion collapses every animation to instant', async ({ page, pageErrors }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.addInitScript(recordMotion);
    await startBlank(page);
    await tourTheChrome(page);

    const all = await recorded(page);
    const moving = all
      .filter((m) => m.delay + m.active > 1)
      .map((m) => `${m.name} ${m.delay}+${m.active}ms on ${m.target}`);
    expect(moving, `motion under reduced motion:\n${moving.join('\n')}`).toEqual([]);
    expectNoPageErrors(pageErrors);
  });
});
