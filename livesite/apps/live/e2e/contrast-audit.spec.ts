import { auditContrast, type ContrastReport } from '@liveworkspace/e2e-kit/contrast';
import { CANVAS, darkVisitor, freshDarkPage, seedDesign, shareLink } from './audit-screens';
import {
  expect,
  expectNoPageErrors,
  test,
  mintGuest,
  serverNewUrl,
  startSiteDialog,
} from './fixtures';

// Contrast audit, dark mode (docs/specs/003-system-architecture/e2e-smoke.md; the palette it guards is
// docs/specs/004-interface-design/color-scheme.md, Dark palette (Steel)). Every visible text node on each
// screen must meet WCAG AA against the background painted under it. There is no allow-list: a failure
// is fixed at its colour. Light mode is out of scope here: its brand ramp (solid fills and brand ink) is held by
// app/light-palette.test.ts, and the editor's light muted text is still being brought in line (color-scheme.md).

test.use({ colorScheme: 'dark', reducedMotion: 'reduce', viewport: { width: 1440, height: 860 } });

function expectAA(report: ContrastReport, screen: string): void {
  test.info().annotations.push({
    type: `contrast: ${screen}`,
    description: `${report.measured} text nodes measured; skipped ${JSON.stringify(report.skipped)}`,
  });
  expect(report.measured, `${screen}: nothing was measured`).toBeGreaterThan(0);
  const lines = report.failures.map(
    (f) => `"${f.text}" ${f.fg} on ${f.bg} = ${f.ratio}:1 (needs ${f.required}) at ${f.where}`,
  );
  expect(lines, `${screen}: text below WCAG AA in dark mode`).toEqual([]);
}

// The site editor as an Editor opens it: the Pages sidebar with its foot, the site toolbar, the frame, the corner card
// and the bottom-right cluster (docs/specs/004-interface-design/site-editor.md "The chrome").
async function openSeededSite(page: import('@playwright/test').Page, baseURL: string) {
  const owner = await mintGuest(page.request);
  const id = await seedDesign(page, owner, new URL(baseURL).origin);
  await darkVisitor(page, owner);
  await page.goto(`/design/${id}`);
  await page.locator(CANVAS).waitFor();
  await page.locator('[data-site-frame]').first().waitFor();
  await expect(page.getByRole('list', { name: 'Site Map' })).toBeVisible();
}

test.describe('Contrast audit, dark mode', () => {
  test('Start a Site', async ({ page, pageErrors }) => {
    await darkVisitor(page);
    await page.goto(await serverNewUrl(page, '/new'));
    await startSiteDialog(page).locator('[data-start-template]').first().waitFor();
    expectAA(await auditContrast(page), 'Start a Site');
    expectNoPageErrors(pageErrors);
  });

  test('the site editor, its panels and dialogs', async ({ page, pageErrors, baseURL }) => {
    await openSeededSite(page, baseURL!);
    expectAA(await auditContrast(page), 'the site editor');

    // A section selected: its toolbar on the frame and Design in the right panel.
    await page
      .locator('[data-site-page] [data-site-frame="desktop"]')
      .click({ position: { x: 400, y: 300 } });
    await expect(page.getByRole('complementary', { name: 'Design' })).toBeVisible();
    expectAA(await auditContrast(page), 'a section selected, with Design');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');

    // Style in the right panel, and one of its Fine Tune parts.
    await page.getByRole('button', { name: 'Style', exact: true }).click();
    await expect(page.locator('[data-site-right-panel]')).toBeVisible();
    expectAA(await auditContrast(page), 'Style');
    await page.getByRole('button', { name: 'Style', exact: true }).click();

    // A page's More menu in the site map.
    await page.getByRole('button', { name: 'More for Menu', exact: true }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    expectAA(await auditContrast(page), 'a page’s More menu');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Application settings' }).click();
    await page.getByRole('dialog').first().waitFor();
    expectAA(await auditContrast(page), 'Settings dialog');
    await page.keyboard.press('Escape');

    // The shared Share dialog (`@liveworkspace/explorer`, ShareDialog.test.tsx): named "Share <the site>", headed
    // "Share This Site", its composer ending in Create Pass.
    await page.getByRole('button', { name: /^Share, / }).click();
    const dialog = page.getByRole('dialog', { name: /^Share / });
    await dialog.getByRole('heading', { name: 'Share This Site' }).waitFor();
    await dialog.getByRole('button', { name: 'Create Pass' }).waitFor();
    expectAA(await auditContrast(page), 'Share dialog');
    await page.keyboard.press('Escape');
    expectNoPageErrors(pageErrors);
  });

  test('the Join dialog a share link opens', async ({ page, browser, baseURL }) => {
    const owner = await mintGuest(page.request);
    const origin = new URL(baseURL!).origin;
    const id = await seedDesign(page, owner, origin);
    const code = await shareLink(page, owner, origin, id);
    const visitor = await freshDarkPage(browser);
    await visitor.goto(`/design/shared?s=${code}`);
    await visitor.locator('[data-site-frame]').first().waitFor();
    // The name is defaulted, not asked (first-edit.md): the card opens from the name tray's Change Name.
    await visitor.getByRole('button', { name: 'Change Name' }).click();
    await visitor.getByRole('button', { name: /^join$/i }).waitFor();
    expectAA(await auditContrast(visitor), 'Join dialog');
    await visitor.context().close();
  });
});
