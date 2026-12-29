import type { Page } from '@playwright/test';
import {
  test,
  expect,
  addSection,
  expectNoPageErrors,
  frameSections,
  putStartSiteAway,
  serverNewUrl,
  startSite,
  startSiteDialog,
} from './fixtures';

// End-to-end smoke suite (docs/specs/003-system-architecture/e2e-smoke.md). Small by design: it answers "does
// the app boot and take input without crashing", the layer the unit
// tests can't reach. Every test also fails on any uncaught page error
// (the `pageErrors` fixture).

// /new asks nothing (docs/specs/007-editor/new-design-route.md): it makes the site, lands on the editor under the
// site's own URL, and the tab with no site yet shows Start a Site (docs/specs/004-interface-design/site-editor.md) with
// its template cards, proving the client-rendered start mounted, not just the shell.
const start = (page: Page) => startSiteDialog(page);

test('/new makes a site and opens on Start a Site', async ({ page, pageErrors }) => {
  await page.goto('/new');
  await expect(page).toHaveURL(/\/design\/[0-9a-f-]{36}/, { timeout: 30_000 });
  await expect(start(page)).toBeVisible();
  await expect(start(page).locator('[data-start-template]').first()).toBeVisible();
  expectNoPageErrors(pageErrors);
});

// The first visit itself (docs/specs/003-system-architecture/e2e-smoke.md "Every test opens as a returning guest"):
// every other test opens as a guest who holds a token, and a browser with none leaves /new for the guest handoff and
// comes back holding one, then makes its design. Nothing is checked on the page until the round trip is back.
test.describe('a first visit', () => {
  test.use({ freshVisitor: true });

  test('goes through the guest handoff and comes back to make a design with a guest token', async ({
    page,
    pageErrors,
  }) => {
    const visited: string[] = [];
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
    });
    await page.goto('/new');
    const cameBack = () => {
      const at = visited.findIndex((path) => path.startsWith('/auth/guest'));
      return at >= 0 && at < visited.length - 1;
    };
    await expect.poll(cameBack, { timeout: 15_000 }).toBe(true);
    await expect(page).toHaveURL(/\/design\/[0-9a-f-]{36}/, { timeout: 30_000 });
    await expect(start(page)).toBeVisible();
    expect(
      await page.evaluate(() => localStorage.getItem('livesites:v2:guest-token')),
    ).toBeTruthy();
    expectNoPageErrors(pageErrors);
  });
});

// The editor header carries no apps menu: the product's links live in the Explorer panel's footer
// (docs/specs/013-workspace/explorer-structure.md "Layout").
test('a new design shows with no apps menu in the header', async ({ page, pageErrors }) => {
  await page.goto('/new');
  await expect(start(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /^switch section/i })).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});

test('the explorer renders for a guest', async ({ page, pageErrors }) => {
  await page.goto('/explorer');
  // The sidebar's Overview rows are always present for a guest
  // (docs/specs/013-workspace/explorer-structure.md).
  await expect(page.getByRole('treeitem', { name: /^Home/ })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: /^Shared With Me/ })).toBeVisible();
  expectNoPageErrors(pageErrors);
});

test('Start a Site put away makes the Blank Site: add a section, and it survives a reload', async ({
  page,
  pageErrors,
}) => {
  // Cancel makes the Blank Site (docs/specs/004-interface-design/site-editor.md "The chrome"): a tab never stays
  // without a site.
  await page.goto(await serverNewUrl(page, '/new'));
  await putStartSiteAway(page);
  await expect(page).toHaveURL(/\/design\/[0-9a-f-]{36}/);
  await expect.poll(() => frameSections(page)).toBe(2);

  // A section from a gallery, drawn in the frame between the header and the footer.
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && /\/api\/designs\/[^/]+\/tabs\//.test(r.url()),
  );
  await addSection(page);
  await expect.poll(() => frameSections(page)).toBe(3);

  // The autosave round trip through the api and its storage is the part no unit test covers: reload and the section
  // is still on the page, with no Start a Site over it.
  await saved;
  await page.reload();
  await expect.poll(() => frameSections(page)).toBe(3);
  await expect(startSiteDialog(page)).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});

// The one mobile test (docs/specs/003-system-architecture/e2e-smoke.md). Not a general phone suite: it guards a
// specific class of bug that a desktop-only run is structurally blind to:
// a popover that only OVERLAPS its host when the viewport is too narrow to
// put it alongside, and so only then has to win the stacking contest.
//
// The bottom-right cluster stays one row at phone width, with Undo on screen. A desktop run is blind to it.
test.describe('mobile', () => {
  // Only the properties that create the condition: a narrow viewport and a
  // real touch pointer. Spreading a whole `devices[...]` entry would also set
  // defaultBrowserType, which Playwright forbids inside a describe.
  test.use({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
  });

  test('the cluster keeps Undo on screen in one row', async ({ page, pageErrors }) => {
    await startSite(page, { blank: true });

    // Every cluster button is inside the viewport: nothing pushed off the left edge.
    const undo = page.getByRole('button', { name: /^undo/i });
    await expect(undo).toBeVisible();
    const undoBox = await undo.boundingBox();
    expect(undoBox && undoBox.x >= 0).toBe(true);
    // And the whole cluster is one row at phone width.
    const rows = await page.locator('[data-zoom-cluster] button').evaluateAll((buttons) => [
      ...new Set(
        buttons
          .map((b) => b.getBoundingClientRect())
          .filter((r) => r.width > 0)
          .map((r) => Math.round((r.top + r.bottom) / 2 / 10)),
      ),
    ]);
    expect(rows).toHaveLength(1);

    expectNoPageErrors(pageErrors);
  });
});
