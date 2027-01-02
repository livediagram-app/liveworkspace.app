import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, startSite, test } from './fixtures';

// The device round the page (docs/specs/004-interface-design/device-preview.md), where only a real browser can say:
// a press under the camera and in each rounded corner lands on the page, the page is the screen's exact size and starts
// under the camera's strip, the body stands still while the page slides through it, and the Preview shows the same
// device.

const KEY = (page: Page) =>
  `livesites:frame:${new URL(page.url()).pathname.split('/').filter(Boolean)[1]}`;

async function show(page: Page, device: string, landscape = false) {
  const value = JSON.stringify({ device, landscape, custom: { width: 1100, height: 800 } });
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [KEY(page), value]);
  await page.reload();
  await page.locator('[data-device-body] svg').waitFor();
  await expect(page.locator('[data-site-unplaced]')).toHaveCount(0);
  // The opening Fit and its second look.
  await page.waitForTimeout(900);
}

const box = (page: Page) =>
  page.locator('[data-site-page] [data-site-frame]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, px: (el as HTMLElement).offsetWidth };
  });
const bodyTop = (page: Page) =>
  page.locator('[data-device-body] svg').evaluate((el) => el.getBoundingClientRect().top);
const camera = (page: Page) =>
  page.locator('[data-device-camera]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, foot: r.bottom };
  });
/** What a press at a point lands on, by the browser's own reckoning. */
const sectionSelected = (page: Page) => page.locator('[data-section-toolbar]');

test.describe('the device round the page', () => {
  // `view` is what shows of the page at its start: the screen less its strip.
  for (const [device, landscape, width, view] of [
    ['iphone-17', false, 402, 874 - 62],
    ['iphone-17', true, 874, 402],
    ['fold7-open', false, 750, 832 - 46],
  ] as const)
    test(`${device}${landscape ? ' turned' : ''}: the page is its exact screen, and takes a press under the camera and in each corner`, async ({
      page,
      pageErrors,
    }) => {
      await startSite(page, { template: 'bakery' });
      await show(page, device, landscape);
      const at = await box(page);
      expect(at.px).toBe(width);
      const scale = at.width / at.px;
      const lens = await camera(page);
      const right = at.left + width * scale;
      const foot = at.top + view * scale;
      const points = [
        // Upright the camera is over the strip at the page's start, and over the page once it has slid (below).
        ...(landscape ? [lens] : []),
        { x: at.left + 1, y: at.top + 1 },
        { x: right - 1, y: at.top + 1 },
        { x: at.left + 1, y: foot - 2 },
        { x: right - 1, y: foot - 2 },
      ];
      for (const p of points) {
        await page.mouse.click(p.x, p.y);
        await expect(sectionSelected(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(sectionSelected(page)).toHaveCount(0);
        // The Design panel gone, the frame has glided all the way back.
        await expect
          .poll(async () => {
            const b = await box(page);
            return Math.max(
              Math.abs(b.left - at.left),
              Math.abs(b.top - at.top),
              Math.abs(b.width - at.width),
            );
          })
          .toBeLessThan(0.5);
      }
      if (!landscape) {
        await page.mouse.move(lens.x, foot - 100);
        await page.mouse.wheel(0, 300);
        await expect.poll(async () => (await box(page)).top).toBeLessThan(at.top - 200);
        await page.mouse.click(lens.x, lens.y);
        await expect(sectionSelected(page)).toBeVisible();
        await expect(page.locator('[data-device-camera="open"]')).toBeVisible();
      }
      expectNoPageErrors(pageErrors);
    });

  test('the page starts under the camera, in its own colour', async ({ page, pageErrors }) => {
    await startSite(page, { template: 'bakery' });
    for (const device of ['iphone-17', 'iphone-17e', 'pixel-10', 'galaxy-s25']) {
      await show(page, device);
      const at = await box(page);
      expect(at.top, device).toBeGreaterThan((await camera(page)).foot + 2);
      // The strip meets the page: its foot is the page's top.
      const strip = page.locator('[data-device-strip]');
      const s = (await strip.boundingBox())!;
      expect(Math.abs(s.y + s.height - at.top), device).toBeLessThan(1);
      const ground = await strip.evaluate(
        (el) => getComputedStyle(el.firstElementChild!).backgroundColor,
      );
      const site = await page
        .locator('[data-site-page] [data-site-frame] .ls-site')
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(ground, device).toBe(site);
    }
    expectNoPageErrors(pageErrors);
  });

  test('the body stands still while the page slides through it, a screen at a time', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    await show(page, 'iphone-17');
    const held = await bodyTop(page);
    const from = (await box(page)).top;
    await page.mouse.move(700, 450);
    // Well short of a screen, so the next one is the second.
    await page.mouse.wheel(0, 300);
    await expect.poll(async () => (await box(page)).top).toBeLessThan(from - 290);
    expect(await bodyTop(page)).toBeCloseTo(held, 1);
    const stepper = page.getByRole('group', { name: 'Screens of This Page' });
    await stepper.getByRole('button', { name: 'Next Screen' }).click();
    // Each screen is what shows under the strip.
    const tall = await page
      .locator('[data-site-sheet]')
      .evaluate((el) => (el as HTMLElement).offsetHeight);
    await expect(stepper).toContainText(`Screen 2 of ${Math.ceil(tall / (874 - 62))}`);
    await expect.poll(() => bodyTop(page)).toBeCloseTo(held, 1);
    expectNoPageErrors(pageErrors);
  });

  test('the Preview shows the same device, and Full Window none', async ({ page, pageErrors }) => {
    await startSite(page, { template: 'bakery' });
    await show(page, 'pixel-10');
    await page.goto(`${new URL(page.url()).pathname}/preview`);
    await page.locator('[data-device-body] svg').waitFor();
    const frame = page.locator('iframe[data-site-preview]');
    expect(
      await frame.evaluate((el) => [
        (el as HTMLElement).offsetWidth,
        (el as HTMLElement).offsetHeight,
      ]),
    ).toEqual([412, 924 - 52]);
    await expect(page.locator('[data-device-strip]')).toBeVisible();
    await page.getByRole('button', { name: 'Full Window' }).click();
    await expect(page.locator('[data-device-body]')).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });
});
