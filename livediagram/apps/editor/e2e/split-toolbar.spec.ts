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

for (const side of ['left', 'right'] as const) {
  test(`the toolbar keeps its place with the editor in the ${side} pane`, async ({
    page,
    pageErrors,
  }) => {
    test.slow();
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
