import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, startSite, test } from './fixtures';

// The device round the page (docs/specs/004-interface-design/device-preview.md), where only a real browser can say:
// a press under the camera and in each rounded corner lands on the page, the page is the screen's exact size, the body
// stands still while the page slides through it, and the Preview shows the same device.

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
/** What a press at a point lands on, by the browser's own reckoning. */
const sectionSelected = (page: Page) => page.locator('[data-section-toolbar]');

test.describe('the device round the page', () => {
  for (const [device, landscape, width, height] of [
    ['iphone-17', false, 402, 874],
    ['iphone-17', true, 874, 402],
    ['fold7-open', false, 750, 832],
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
      const camera = await page.locator('[data-device-camera]').evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      const right = at.left + width * scale;
      const foot = at.top + height * scale;
      const points = [
        camera,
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
        // The Design panel gone, the frame is fitted to the room again.
        await expect.poll(async () => Math.round((await box(page)).left)).toBe(Math.round(at.left));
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
    await page.mouse.wheel(0, 500);
    await expect.poll(async () => (await box(page)).top).toBeLessThan(from - 400);
    expect(await bodyTop(page)).toBeCloseTo(held, 1);
    const stepper = page.getByRole('group', { name: 'Screens of This Page' });
    await stepper.getByRole('button', { name: 'Next Screen' }).click();
    await expect(stepper).toContainText('Screen 2 of');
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
    ).toEqual([412, 924]);
    await page.getByRole('button', { name: 'Full Window' }).click();
    await expect(page.locator('[data-device-body]')).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });
});
