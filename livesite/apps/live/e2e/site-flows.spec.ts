import type { Page } from '@playwright/test';
import type { Site } from '@livesite/design/site';
import {
  expect,
  expectNoPageErrors,
  pageOwnerHeaders,
  serverNewUrl,
  startSite,
  startSiteDialog,
  test,
} from './fixtures';
import type { StoredDesign, StoredTab } from './stored';

// A site's own flows end to end (docs/specs/004-interface-design/site-editor.md, docs/specs/030-site): Start a Site
// from a template and blank, Theme Studio, the category bar's section flyouts, a breakpoint's own setting and the Pages panel's
// order. Each is read back from the api, so what is checked is what was saved, not only what is drawn.

// The site the design's first tab holds, as saved.
async function savedSite(page: Page): Promise<Site | null> {
  const id = new URL(page.url()).pathname.split('/').filter(Boolean).pop()!;
  const headers = await pageOwnerHeaders(page, {}, id);
  return page.evaluate(
    async ({ id, headers }) => {
      const liveDoc = (await (
        await fetch(`/api/designs/${id}`, { headers })
      ).json()) as StoredDesign;
      const tabId = liveDoc.design?.tabs?.[0]?.id;
      if (!tabId) return null;
      const got = (await (
        await fetch(`/api/designs/${id}/tabs/${tabId}`, { headers })
      ).json()) as StoredTab;
      return (got.tab?.site as Site | undefined) ?? null;
    },
    { id, headers },
  );
}

// Autosave is debounced: wait until the saved site satisfies `ok`, and answer it.
async function saved(page: Page, ok: (site: Site) => boolean): Promise<Site> {
  let last: Site | null = null;
  await expect(async () => {
    last = await savedSite(page);
    expect(last !== null && ok(last)).toBe(true);
  }).toPass({ timeout: 15_000 });
  return last!;
}

const pageRows = (page: Page) => page.locator('[data-site-page]');
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Sections' });
const flyout = (page: Page) => page.locator('[data-category-flyout]');
// A kind's flyout on the category bar, then its first card: added after the selection, else at the page's end.
async function addFromBar(page: Page, kind: string) {
  await bar(page).getByRole('button', { name: kind, exact: true }).click();
  await flyout(page).locator('[data-flyout-item]').first().click();
}
const onPage = (site: Site, pageId: string) => site.sections.filter((s) => s.pageId === pageId);

// The background the first page's Desktop frame paints: its site root's, inside the frame's shadow root.
const frameBackground = (page: Page) =>
  pageRows(page)
    .first()
    .locator('[data-site-frame="desktop"]')
    .evaluate((host) => {
      // The frame's mount (the shadow root's one div), then the site's root inside it.
      const mount = [...(host.shadowRoot?.children ?? [])].find((el) => el.tagName === 'DIV');
      const root = mount?.firstElementChild;
      return root ? getComputedStyle(root).backgroundColor : null;
    });

const hexToRgb = (hex: string) => {
  const n = Number.parseInt(hex.replace('#', '').slice(0, 6), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

test.describe('a site', () => {
  test('starts from a template with its pages, words and theme, and keeps them across a reload', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    const site = await saved(page, (s) => s.pages.length > 1);
    expect(site.pages[0]!.route).toBe('/');
    expect(site.settings.name).toBe('Harbour & Hearth');
    // Every page is a row of frames, Desktop and Phone side by side (Tablet hidden by default).
    await expect(pageRows(page)).toHaveCount(site.pages.length);
    const home = pageRows(page).first();
    await expect(home.locator('[data-site-frame="desktop"]')).toBeVisible();
    await expect(home.locator('[data-site-frame="phone"]')).toBeVisible();
    // The frame draws the template's own words, in its shadow root.
    await expect(
      home
        .locator('[data-site-frame="desktop"]')
        .getByText(/Bread at six/i)
        .first(),
    ).toBeVisible();

    await page.reload();
    await expect(pageRows(page)).toHaveCount(site.pages.length);
    await expect(startSiteDialog(page)).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });

  test('starts blank: one Home page between the header and the footer', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const site = await saved(page, () => true);
    expect(site.pages.map((p) => p.route)).toEqual(['/']);
    expect(site.sections.map((s) => s.kind).sort()).toEqual(['footer', 'header']);
    await expect(pageRows(page)).toHaveCount(1);
    expectNoPageErrors(pageErrors);
  });

  // A Start Blank link (`/new?blank=1`, docs/specs/007-editor/new-design-route.md "Start Blank") asked for nothing,
  // so it opens on the Blank Site already made, with no Start a Site and no templates over it.
  test('a Start Blank link opens on the Blank Site with no Start a Site', async ({
    page,
    pageErrors,
  }) => {
    await page.goto(await serverNewUrl(page, '/new?blank=1'));
    await expect(page.locator('[data-site-frame]').first()).toBeVisible({ timeout: 30_000 });
    await expect(startSiteDialog(page)).toHaveCount(0);
    const site = await saved(page, () => true);
    expect(site.pages.map((p) => p.route)).toEqual(['/']);
    expectNoPageErrors(pageErrors);
  });

  test('switches theme from the Theme flyout as one undo step', async ({ page, pageErrors }) => {
    await startSite(page, { blank: true });
    const before = await saved(page, () => true);
    await expect.poll(() => frameBackground(page)).toBe(hexToRgb(before.theme.palette.background));
    const theme = bar(page).getByRole('button', { name: 'Theme', exact: true });
    await theme.click();
    await flyout(page)
      .getByRole('button', { name: /^Night:/ })
      .click();
    // A preset applied closes the flyout; open again, Night is the one pressed.
    await expect(flyout(page)).toHaveCount(0);
    await theme.click();
    const night = flyout(page).getByRole('button', { name: /^Night:/ });
    await expect(night).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    const after = await saved(page, (s) => s.theme.preset === 'night');
    expect(after.theme.palette.background).not.toBe(before.theme.palette.background);
    // The frames take the new palette: the site's root in the frame paints the theme's background.
    await expect.poll(() => frameBackground(page)).toBe(hexToRgb(after.theme.palette.background));
    // The change says so in a toast with its own Undo; the editor's Undo takes the whole theme back in one step.
    await expect(page.locator('[data-toast-action]', { hasText: 'Undo' })).toBeVisible();
    await page.getByLabel('Undo', { exact: true }).click();
    await saved(page, (s) => s.theme.preset === before.theme.preset);
    await expect.poll(() => frameBackground(page)).toBe(hexToRgb(before.theme.palette.background));
    await theme.click();
    await expect(flyout(page).getByRole('button', { name: /^Night:/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    // Fine-Tune's Palette opens Theme Studio at its Palette.
    await flyout(page)
      .getByRole('button', { name: /^Palette:/ })
      .click();
    await expect(page.getByRole('region', { name: 'Theme Studio' })).toBeVisible();
    expectNoPageErrors(pageErrors);
  });

  test("adds a section from the category bar's flyout and selects it", async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const before = await saved(page, () => true);
    const home = before.pages[0]!.id;
    // The page chip names the page new sections land on.
    await expect(page.locator('[data-site-page-chip]')).toHaveAttribute(
      'aria-label',
      /^Pages, on /,
    );
    await addFromBar(page, 'Hero');
    await expect(flyout(page)).toHaveCount(0);
    const after = await saved(
      page,
      (s) => onPage(s, home).length === onPage(before, home).length + 1,
    );
    const added = onPage(after, home).at(-1)!;
    expect(added.kind).toBe('hero');
    // Drawn in every frame and selected: its toolbar and the Design panel are up.
    await expect(
      pageRows(page).first().locator(`[data-site-frame="desktop"] [data-section="${added.id}"]`),
    ).toBeVisible();
    await expect(page.getByRole('toolbar', { name: 'Section' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Design' })).toBeVisible();
    expectNoPageErrors(pageErrors);
  });

  test('a setting changed at Phone is the Phone’s own and leaves Desktop as it was', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const home = (await saved(page, () => true)).pages[0]!.id;
    await addFromBar(page, 'Hero');
    const withHero = await saved(page, (s) => onPage(s, home).length === 1);
    const hero = onPage(withHero, home)[0]!;
    const design = page.getByRole('region', { name: 'Design' });
    const editAt = design.getByRole('radiogroup', { name: 'Edit At' });
    await editAt.getByRole('radio', { name: /^Phone/ }).click();
    await expect(editAt.getByRole('radio', { name: /^Phone/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    // Spacing at Phone: an override, never the section's own (Desktop) value.
    const spacing = design.getByRole('radiogroup', { name: 'Spacing' });
    const desktopSpacing = hero.root.props.spacing ?? 'normal';
    const pick = desktopSpacing === 'tight' ? 'Roomy' : 'Tight';
    await spacing.getByRole('radio', { name: pick, exact: true }).click();
    const after = await saved(page, (s) => {
      const section = s.sections.find((x) => x.id === hero.id);
      return !!section?.root.overrides?.phone?.spacing;
    });
    const section = after.sections.find((x) => x.id === hero.id)!;
    expect(section.root.overrides?.phone?.spacing).toBe(pick.toLowerCase());
    expect(section.root.props.spacing ?? 'normal').toBe(desktopSpacing);
    // The switch marks Phone as holding settings of its own; Desktop shows its own value still.
    await expect(
      editAt
        .getByRole('radio', { name: /^Phone/ })
        .getByRole('img', { name: 'Has its own settings' }),
    ).toBeVisible();
    await editAt.getByRole('radio', { name: /^Desktop/ }).click();
    await expect(
      spacing.getByRole('radio', {
        name: desktopSpacing[0]!.toUpperCase() + desktopSpacing.slice(1),
        exact: true,
      }),
    ).toHaveAttribute('aria-checked', 'true');
    expectNoPageErrors(pageErrors);
  });

  test('reorders pages in the Pages panel, and the order is saved', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    const before = await saved(page, (s) => s.pages.length > 2);
    const second = before.pages[1]!;
    const third = before.pages[2]!;
    await page.locator('[data-site-page-chip]').click();
    const panel = page.getByRole('region', { name: 'Pages' });
    await expect(panel).toBeVisible();
    // Open the second page's settings and move it down one.
    await panel
      .getByRole('button', { name: new RegExp(`^${second.title}`) })
      .first()
      .click();
    await panel.getByRole('button', { name: 'Move Down', exact: true }).click();
    const after = await saved(page, (s) => s.pages[2]?.id === second.id);
    expect(after.pages[1]!.id).toBe(third.id);
    // The canvas draws the rows in the new order.
    await expect(pageRows(page).nth(1)).toHaveAttribute('data-site-page', third.id);
    await expect(pageRows(page).nth(2)).toHaveAttribute('data-site-page', second.id);
    expectNoPageErrors(pageErrors);
  });
});
