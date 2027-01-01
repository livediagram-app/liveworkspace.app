import type { Page } from '@playwright/test';
import { test, expect, expectNoPageErrors, openBlankPage, pagePoint } from './fixtures';

// Quick text drop (docs/specs/008-canvas/canvas-and-palette.md "Quick text drop"): a double-click on any empty part of
// a page adds text there, at every zoom. The content layer is scaled with the zoom, so on a zoomed-out page most
// double-clicks land on the canvas around that layer: only a real browser's hit testing shows which one takes them.

const texts = (page: Page) => page.locator('[data-element-id]');
const openEditor = (page: Page) => page.locator('[data-element-id] [contenteditable="true"]');

test.describe('double-click to add text', () => {
  test('works over the whole page at the zoom a design opens at, and not off it', async ({
    page,
    pageErrors,
  }) => {
    await openBlankPage(page);
    // The page's corners sit outside the scaled layer, its middle inside it.
    const spots = [
      [0.12, 0.08],
      [0.7, 0.08],
      [0.85, 0.7],
      [0.12, 0.92],
      [0.7, 0.92],
    ] as const;
    let added = 0;
    for (const [fx, fy] of spots) {
      const at = await pagePoint(page, fx, fy);
      await page.mouse.dblclick(at.x, at.y);
      added += 1;
      await expect(texts(page), `text at ${fx}, ${fy}`).toHaveCount(added);
      await expect(openEditor(page)).toBeFocused();
      await page.keyboard.type(`Spot ${added}`);
      const words = (await openEditor(page).boundingBox())!;
      expect(Math.abs(words.y + words.height / 2 - at.y)).toBeLessThan(40);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
    }

    // Off the page nothing is made.
    for (const [fx, fy] of [
      [1.3, 0.2],
      [1.3, 0.8],
    ] as const) {
      const off = await pagePoint(page, fx, fy);
      await page.mouse.dblclick(off.x, off.y);
    }
    await expect(openEditor(page)).toHaveCount(0);
    await expect(texts(page)).toHaveCount(added);
    expectNoPageErrors(pageErrors);
  });
});
