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
// from a template and blank, Style, the Section Library, a breakpoint's own setting and the Pages sidebar's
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

// The canvas shows one page at one breakpoint (site-editor.md "The canvas"); the Pages sidebar is the site map.
const pageRows = (page: Page) => page.locator('[data-site-page]');
const siteMap = (page: Page) => page.getByRole('list', { name: 'Site Map' });
const mapRows = (page: Page) => siteMap(page).locator('[data-site-map-row]');
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Site' });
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
    // One page at one breakpoint, Desktop on a computer; the site map lists every page.
    await expect(pageRows(page)).toHaveCount(1);
    await expect(mapRows(page)).toHaveCount(site.pages.length);
    const home = pageRows(page).first();
    await expect(home.locator('[data-site-frame="desktop"]')).toBeVisible();
    await expect(home.locator('[data-site-frame="phone"]')).toHaveCount(0);
    // The frame draws the template's own words, in its shadow root.
    await expect(
      home
        .locator('[data-site-frame="desktop"]')
        .getByText(/Bread at six/i)
        .first(),
    ).toBeVisible();

    await page.reload();
    await expect(mapRows(page)).toHaveCount(site.pages.length);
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

  test('switches the look in Style as one undo step', async ({ page, pageErrors }) => {
    await startSite(page, { blank: true });
    const before = await saved(page, () => true);
    await expect.poll(() => frameBackground(page)).toBe(hexToRgb(before.theme.palette.background));
    await page.getByRole('button', { name: 'Style', exact: true }).click();
    const studio = page.locator('[data-site-right-panel]');
    await expect(studio).toBeVisible();
    const night = studio.getByRole('button', { name: /^Night:/ });
    await night.click();
    await expect(night).toHaveAttribute('aria-pressed', 'true');
    const after = await saved(page, (s) => s.theme.preset === 'night');
    expect(after.theme.palette.background).not.toBe(before.theme.palette.background);
    // The frames take the new palette: the site's root in the frame paints the theme's background.
    await expect.poll(() => frameBackground(page)).toBe(hexToRgb(after.theme.palette.background));
    // The change says so in a toast with its own Undo; the editor's Undo takes the whole theme back in one step.
    await expect(page.locator('[data-toast-action]', { hasText: 'Undo' })).toBeVisible();
    await page.getByLabel('Undo', { exact: true }).click();
    await saved(page, (s) => s.theme.preset === before.theme.preset);
    await expect.poll(() => frameBackground(page)).toBe(hexToRgb(before.theme.palette.background));
    await expect(night).toHaveAttribute('aria-pressed', 'false');
    expectNoPageErrors(pageErrors);
  });

  test('adds a section from the Section Library and selects it', async ({ page, pageErrors }) => {
    await startSite(page, { blank: true });
    const before = await saved(page, () => true);
    const home = before.pages[0]!.id;
    await page.getByTestId('site-add-section').click();
    const library = page.getByRole('region', { name: 'Section Library' });
    await expect(library).toBeVisible();
    // It opens on Hero; every tile is drawn in the site's own theme.
    const tile = library.getByRole('button', { name: /^Insert / }).first();
    await tile.click();
    const after = await saved(
      page,
      (s) => onPage(s, home).length === onPage(before, home).length + 1,
    );
    const added = onPage(after, home).at(-1)!;
    expect(added.kind).toBe('hero');
    // Drawn in the frame and selected: its toolbar is up, and the library stays open for the next; closing it shows
    // the section's Design in the right panel.
    await expect(
      pageRows(page).first().locator(`[data-site-frame="desktop"] [data-section="${added.id}"]`),
    ).toBeVisible();
    await expect(page.getByRole('toolbar', { name: 'Section' })).toBeVisible();
    await page.getByRole('button', { name: 'Close Section Library', exact: true }).click();
    await expect(page.getByRole('complementary', { name: 'Design' })).toBeVisible();
    expectNoPageErrors(pageErrors);
  });

  test('a setting changed at Phone is the Phone’s own and leaves Desktop as it was', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const home = (await saved(page, () => true)).pages[0]!.id;
    await page.getByTestId('site-add-section').click();
    await page
      .getByRole('region', { name: 'Section Library' })
      .getByRole('button', { name: /^Insert / })
      .first()
      .click();
    const withHero = await saved(page, (s) => onPage(s, home).length === 1);
    const hero = onPage(withHero, home)[0]!;
    await page.getByRole('button', { name: 'Close Section Library', exact: true }).click();
    const design = page.getByRole('complementary', { name: 'Design' });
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

  test('reorders pages in the Pages sidebar, and the order is saved', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    const before = await saved(page, (s) => s.pages.length > 2);
    const second = before.pages[1]!;
    const third = before.pages[2]!;
    const map = siteMap(page);
    await expect(map).toBeVisible();
    // Move the second page down one from its More menu.
    await map.getByRole('button', { name: `More for ${second.title}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Move Down', exact: true }).click();
    const after = await saved(page, (s) => s.pages[2]?.id === second.id);
    expect(after.pages[1]!.id).toBe(third.id);
    // The site map lists the pages in the new order, and pressing one shows it.
    const items = mapRows(page);
    await expect(items.nth(1)).toHaveAccessibleName(new RegExp(`^${third.title}`));
    await expect(items.nth(2)).toHaveAccessibleName(new RegExp(`^${second.title}`));
    await items.nth(2).click();
    await expect(pageRows(page).first()).toHaveAttribute('data-site-page', second.id);
    expectNoPageErrors(pageErrors);
  });

  test('switches breakpoint with 1, 2 and 3, one frame at a time', async ({ page, pageErrors }) => {
    await startSite(page, { blank: true });
    await expect(page.locator('[data-site-frame="desktop"]')).toBeVisible();
    await page.locator('[data-site-frame="desktop"]').click({ position: { x: 4, y: 4 } });
    await page.keyboard.press('Escape');
    await page.keyboard.press('2');
    await expect(page.locator('[data-site-frame="tablet"]')).toBeVisible();
    await expect(page.locator('[data-site-frame]')).toHaveCount(1);
    await page.keyboard.press('3');
    await expect(page.locator('[data-site-frame="phone"]')).toBeVisible();
    await toolbar(page)
      .getByRole('radio', { name: /^Desktop/ })
      .click();
    await expect(page.locator('[data-site-frame="desktop"]')).toBeVisible();
    expectNoPageErrors(pageErrors);
  });

  test('nests a page inside another from its More menu, and moves it out again', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    const before = await saved(page, (s) => s.pages.length > 2);
    const parent = before.pages[1]!;
    const child = before.pages[2]!;
    const map = siteMap(page);
    // Move Into <the page above>: the page and its address go under its parent's.
    await map.getByRole('button', { name: `More for ${child.title}`, exact: true }).click();
    await page.getByRole('menuitem', { name: `Move Into ${parent.title}`, exact: true }).click();
    const inside = await saved(page, (s) => {
      const route = s.pages.find((p) => p.id === child.id)?.route ?? '';
      return route.startsWith(`${parent.route}/`);
    });
    expect(inside.pages.find((p) => p.id === child.id)!.route).toBe(
      `${parent.route}${child.route}`,
    );
    // The site map draws it one level in, under its parent.
    const row = map.locator(`li:has([data-site-map-row="${child.id}"])`);
    await expect(row).toHaveAttribute('data-depth', '1');
    // Move Out takes it back to the top level, at its own address again.
    await map.getByRole('button', { name: `More for ${child.title}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Move Out', exact: true }).click();
    await saved(page, (s) => s.pages.find((p) => p.id === child.id)?.route === child.route);
    await expect(row).toHaveAttribute('data-depth', '0');
    expectNoPageErrors(pageErrors);
  });

  test("lists a page's sections in the sidebar, and pressing one selects it in the frame", async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    const site = await saved(page, (s) => s.pages.length > 1);
    const menu = site.pages[1]!;
    const sections = onPage(site, menu.id);
    expect(sections.length).toBeGreaterThan(1);
    await siteMap(page)
      .getByRole('button', { name: `Show Sections of ${menu.title}`, exact: true })
      .click();
    const list = page.getByRole('list', { name: `Sections of ${menu.title}` });
    await expect(list.getByRole('button')).toHaveCount(sections.length);
    const last = sections.at(-1)!;
    await list.locator(`[data-site-map-section="${last.id}"]`).click();
    // Its page is shown, the section selected (its toolbar and Design) and brought into view.
    await expect(pageRows(page).first()).toHaveAttribute('data-site-page', menu.id);
    await expect(list.locator(`[data-site-map-section="${last.id}"]`)).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(page.getByRole('toolbar', { name: 'Section' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Design' })).toBeVisible();
    await expect
      .poll(() =>
        pageRows(page)
          .first()
          .locator('[data-site-frame="desktop"]')
          .evaluate((host, id) => {
            const el = host.shadowRoot?.querySelector(`[data-section="${id}"]`);
            if (!el) return false;
            const box = el.getBoundingClientRect();
            return box.bottom > 0 && box.top < window.innerHeight;
          }, last.id),
      )
      .toBe(true);
    expectNoPageErrors(pageErrors);
  });

  test('joins the right panel to the corner card, and the frame keeps clear of both', async ({
    page,
    pageErrors,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await startSite(page, { blank: true });
    await page.getByRole('button', { name: 'Style', exact: true }).click();
    const panel = page.locator('[data-site-right-panel]');
    await expect(panel).toBeVisible();
    const card = page.locator('[data-corner-actions]');
    await expect(card).toHaveAttribute('data-corner-joined', '');
    // The card sits on the panel as its top row: the same right edge, no gap down to it.
    await expect
      .poll(async () => {
        const c = (await card.boundingBox())!;
        const p = (await panel.boundingBox())!;
        return Math.abs(c.x + c.width - (p.x + p.width)) <= 12 && c.y < p.y + 80;
      })
      .toBe(true);
    // The frame is fitted into the room between the Pages sidebar and the panel.
    const frame = (await pageRows(page).first().locator('[data-site-frame]').boundingBox())!;
    const sidebar = (await page.getByRole('complementary', { name: 'Pages' }).boundingBox())!;
    const p = (await panel.boundingBox())!;
    expect(frame.x).toBeGreaterThanOrEqual(sidebar.x + sidebar.width);
    expect(frame.x + frame.width).toBeLessThanOrEqual(p.x + 1);
    // Closing Style lets the card stand alone again.
    await page.getByRole('button', { name: 'Style', exact: true }).click();
    await expect(panel).toHaveCount(0);
    await expect(card).not.toHaveAttribute('data-corner-joined', '');
    expectNoPageErrors(pageErrors);
  });

  test('remembers the breakpoint per site across a reload, and the switch names it', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const breakpoint = toolbar(page).getByRole('radiogroup', { name: 'Breakpoint' });
    await breakpoint.getByRole('radio', { name: /^Tablet/ }).click();
    await expect(breakpoint.getByRole('radio', { name: /^Tablet/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('[data-site-page] [data-site-frame="tablet"]')).toBeVisible();
    await page.reload();
    await expect(page.locator('[data-site-page] [data-site-frame="tablet"]')).toBeVisible();
    await expect(breakpoint.getByRole('radio', { name: /^Tablet/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expectNoPageErrors(pageErrors);
  });
});
