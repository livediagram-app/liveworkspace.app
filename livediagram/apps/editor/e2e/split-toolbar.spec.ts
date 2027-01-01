import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, settledBox, startBlankDocument, test } from './fixtures';

// docs/specs/007-editor/split-view.md "How the editor fits in its pane" (Work Tracker 2180): with two tabs side by side,
// the palette strip and the menu box stand where a fresh load at the same size puts them, whatever the window or the
// divider did before.

const PAIR_KEY = 'livediagram:v2:split-view-pair:';

const open = async (page: Page) => {
  await page.reload();
  await page.locator('[data-canvas-a11y-root]').waitFor();
  await page.getByRole('separator', { name: 'Resize Side by Side' }).waitFor();
};
const menuBox = (page: Page) => page.locator('[data-toolbar-menu]').first();
const size = (page: Page, width: number) => page.setViewportSize({ width, height: 900 });
// Where the strip and the menu box stand once still, in whole px.
const places = async (page: Page) => {
  const strip = await settledBox(page.locator('[data-toolbar-palette] [data-tour-id="palette"]'));
  const menu = await settledBox(menuBox(page));
  return [strip.x, strip.width, menu.x, menu.width].map(Math.round);
};

// Two tabs side by side in a 1600px window, the editor in the `side` pane.
async function openPair(page: Page, side: 'left' | 'right') {
  await size(page, 1600);
  await startBlankDocument(page);
  const tabOf = () => page.url().split('#t=')[1]!;
  const first = tabOf();
  await page.getByRole('button', { name: 'Add tab' }).click();
  await expect.poll(tabOf).not.toBe(first);
  const second = tabOf();
  const id = /document\/([^#?]+)/.exec(page.url())![1]!;
  await page.evaluate(
    ([key, pair]) => localStorage.setItem(key!, pair!),
    [
      PAIR_KEY + id,
      JSON.stringify(
        side === 'left' ? { leftId: second, rightId: first } : { leftId: first, rightId: second },
      ),
    ],
  );
}

for (const side of ['left', 'right'] as const) {
  test(`the toolbar keeps its place with the editor in the ${side} pane`, async ({
    page,
    pageErrors,
  }) => {
    test.slow();
    await openPair(page, side);
    // The editor goes to the pane pressed, and the pointer, left there, keeps it there.
    const goTo = async (pane: 'left' | 'right') => {
      const there = async () => ((await menuBox(page).boundingBox())?.x ?? 0) > 600;
      if ((await there()) !== (pane === 'right'))
        await page.getByLabel(/side by side\. Click to edit/).click();
      else await page.mouse.move(pane === 'left' ? 200 : 1350, 500);
      await expect.poll(there).toBe(pane === 'right');
    };
    await open(page);
    await goTo(side);

    // Across to the other pane and back: the slide leaves nothing behind.
    const before = await places(page);
    await goTo(side === 'left' ? 'right' : 'left');
    await goTo(side);
    await expect.poll(() => places(page), { message: 'back in the pane' }).toEqual(before);

    // The window, both ways.
    for (const width of [1900, 1450]) {
      await size(page, width);
      const live = await places(page);
      await open(page);
      await expect.poll(() => places(page), { message: `at ${width}px` }).toEqual(live);
    }
    // And the divider, which resizes the pane without the window.
    await size(page, 1600);
    for (const key of ['End', 'Home']) {
      await page.getByRole('separator', { name: 'Resize Side by Side' }).press(key);
      const live = await places(page);
      await open(page);
      await expect.poll(() => places(page), { message: `divider at ${key}` }).toEqual(live);
    }
    expectNoPageErrors(pageErrors);
  });
}

// Work Tracker 2181: at the narrowest the divider allows, the strip's box never meets the corner card or the menu box
// and never leaves its pane, and Search is what a press on it reaches, at the largest toolbar scale too.
for (const scale of [1, 1.25, 1.4]) {
  for (const side of ['left', 'right'] as const) {
    test(`nothing covers the toolbar at ${scale * 100}% in the narrowest ${side} pane`, async ({
      page,
      pageErrors,
    }) => {
      test.slow();
      await page.addInitScript((uiScaleToolbar) => {
        const key = 'livediagram:user-preferences:v1';
        const prefs = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
        localStorage.setItem(key, JSON.stringify({ ...prefs, uiScaleToolbar }));
      }, scale);
      await openPair(page, side);
      await open(page);
      const strip = page.locator('[data-toolbar-palette] [data-tour-id="palette"]');
      const search = strip.getByRole('button', { name: 'Search elements' });
      for (const width of [1400, 1450, 1600]) {
        await size(page, width);
        // Pressed until the pane is at its narrowest: a press can land before the split has the window's new width.
        const divider = page.getByRole('separator', { name: 'Resize Side by Side' });
        await expect
          .poll(async () => {
            await divider.press(side === 'right' ? 'End' : 'Home');
            // The pointer, resting in a pane, keeps the editor there.
            await page.mouse.move(side === 'right' ? width - 200 : 200, 500);
            return (await page.locator('[data-editor-viewport="pane"]').boundingBox())?.width;
          })
          .toBe(640);
        const pane = side === 'right' ? [width - 640, width] : [0, 640];
        // How far the strip stands clear of the pane's left, the menu box, and the pane's right or the corner card.
        const clear = async () => {
          const s = await settledBox(strip);
          const m = await settledBox(menuBox(page));
          const corner = (await page.locator('[data-corner-row]').boundingBox())!;
          const end = side === 'right' ? corner.x : pane[1]!;
          return Math.min(m.x - pane[0]!, s.x - (m.x + m.width), end - (s.x + s.width));
        };
        await expect.poll(clear, { message: `at ${width}px` }).toBeGreaterThanOrEqual(8);
        expect(
          await search.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }),
        ).toBe(true);
      }
      // What folded is in More, each quick tool by its name and key.
      await strip.getByRole('button', { name: 'More' }).click();
      const pen = page.getByRole('menuitem', { name: 'Shape Pen' });
      if (side === 'right') await expect(pen).toHaveAttribute('aria-keyshortcuts', '6');
      await expect(page.getByRole('menuitem', { name: 'Shapes' })).toBeVisible();
      expectNoPageErrors(pageErrors);
    });
  }
}

// Work Tracker 2181: Draw's dock stands in the strip's place. At the narrowest right pane and the largest toolbar
// scale, its fully folded bar is whole: each button is what a press on it reaches.
test("nothing covers Draw's dock at 140% in the narrowest right pane", async ({
  page,
  pageErrors,
}) => {
  test.slow();
  await page.addInitScript(() => {
    const key = 'livediagram:user-preferences:v1';
    const prefs = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
    localStorage.setItem(key, JSON.stringify({ ...prefs, uiScaleToolbar: 1.4 }));
  });
  await openPair(page, 'right');
  await open(page);
  const divider = page.getByRole('separator', { name: 'Resize Side by Side' });
  const narrowest = async (width: number) => {
    await size(page, width);
    await expect
      .poll(async () => {
        await divider.press('End');
        await page.mouse.move(width - 200, 500);
        return (await page.locator('[data-editor-viewport="pane"]').boundingBox())?.width;
      })
      .toBe(640);
  };
  await narrowest(1400);
  await menuBox(page).locator('button').nth(1).click();
  await page
    .getByRole('menuitem', { name: /^Draw/ })
    .or(page.getByRole('menuitemradio', { name: /^Draw/ }))
    .click();
  const dock = page.locator('[data-whiteboard-dock]');
  const whole = async (names: string[], width: number) => {
    for (const name of names) {
      const button = dock.getByRole('button', { name, exact: true });
      // Its two ends and its middle: a button cut in half still answers at one of them.
      await expect
        .poll(
          () =>
            button.evaluate((el) => {
              const r = el.getBoundingClientRect();
              return [r.left + 2, r.x + r.width / 2, r.right - 2].every((x) =>
                el.contains(document.elementFromPoint(x, r.y + r.height / 2)),
              );
            }),
          { message: `${name} at ${width}px` },
        )
        .toBe(true);
    }
  };
  for (const width of [1400, 1450, 1600]) {
    await narrowest(width);
    await whole(['Select', 'More Tools', 'Shapes', 'Settings'], width);
  }

  // Work Tracker 2206: signed in on a synced canvas the card holds Call, and no guest's chevron. Drawn here as a
  // button of Call's size: Settings goes into More Tools, and what is left is whole.
  await page.evaluate(() => {
    const card = document.querySelector('[data-corner-actions]')!;
    card.querySelector<HTMLElement>('[data-guest-menu]')!.style.display = 'none';
    const call = document.createElement('button');
    call.className = 'h-9 w-9 shrink-0';
    card.prepend(call);
  });
  for (const width of [1400, 1450, 1600]) {
    await narrowest(width);
    await expect(dock.getByRole('button', { name: 'Settings', exact: true })).toHaveCount(0);
    await whole(['Select', 'More Tools', 'Shapes'], width);
  }
  await dock.getByRole('button', { name: 'More Tools' }).click();
  await page.locator('#whiteboard-flyout-more').getByRole('button', { name: 'Settings' }).click();
  await expect(page.locator('#whiteboard-flyout-settings')).toBeVisible();
  expectNoPageErrors(pageErrors);
});
