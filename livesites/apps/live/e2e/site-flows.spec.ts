import type { Page } from '@playwright/test';
import type { Site } from '@livesites/design/site';
import {
  expect,
  expectNoPageErrors,
  openPanelGroup,
  pageOwnerHeaders,
  serverNewUrl,
  startSite,
  startSiteDialog,
  test,
} from './fixtures';
import type { StoredSiteItem, StoredTab } from './stored';

// A site's own flows end to end (docs/specs/004-interface-design/site-editor.md, docs/specs/030-site): Start a Site
// from a template and blank, Style, the category bar's section flyouts, a breakpoint's own setting and the Pages sidebar's
// order. Each is read back from the api, so what is checked is what was saved, not only what is drawn.

// The site the site's first tab holds, as saved.
async function savedSite(page: Page): Promise<Site | null> {
  const id = new URL(page.url()).pathname.split('/').filter(Boolean).pop()!;
  const headers = await pageOwnerHeaders(page, {}, id);
  return page.evaluate(
    async ({ id, headers }) => {
      const liveDoc = (await (
        await fetch(`/api/sites/${id}`, { headers })
      ).json()) as StoredSiteItem;
      const tabId = liveDoc.site?.tabs?.[0]?.id;
      if (!tabId) return null;
      const got = (await (
        await fetch(`/api/sites/${id}/tabs/${tabId}`, { headers })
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
const flyout = (page: Page) => page.locator('[data-category-flyout]');
// A kind's flyout on the category bar, then its first card: added after the selection, else at the page's end.
// Opens a gallery on the bar (Intro, Content, Proof, Convert, Footers), turns to a kind down its side if one is
// named, and adds that kind's first layout.
async function addFromBar(page: Page, gallery: string, kind?: string) {
  await toolbar(page).getByRole('button', { name: gallery, exact: true }).click();
  if (kind)
    await flyout(page)
      .getByRole('button', { name: new RegExp(`^${kind}`) })
      .click();
  await flyout(page).locator('[data-flyout-item]').first().click();
}
// The device selector at the toolbar's far left: opens it and picks a device by its id (devices.ts).
// The menu lists one breakpoint's devices at a time, so the device's breakpoint is shown first.
async function pickDevice(page: Page, id: string) {
  await page.getByRole('button', { name: /^Device: / }).click();
  const band = /^(iphone|pixel|galaxy-s)/.test(id)
    ? 'Phone'
    : /^(ipad|galaxy-tab|surface)/.test(id)
      ? 'Tablet'
      : 'Desktop';
  await page
    .getByRole('group', { name: 'Breakpoint' })
    .getByRole('button', { name: new RegExp(`^${band}`) })
    .click();
  await page.locator(`[role="option"][data-option-id="${id}"]`).click();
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

  // A Start Blank link (`/new?blank=1`, docs/specs/007-editor/new-site-route.md "Start Blank") asked for nothing,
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
    // Style is livedocuments' popover, rising from the Style button (site-editor.md "Style").
    const studio = page.getByRole('dialog', { name: 'Style' });
    await expect(studio).toBeVisible();
    const night = studio.getByRole('button', { name: /^Night:/ });
    await night.click();
    await expect(night).toHaveAttribute('aria-pressed', 'true');
    const after = await saved(page, (s) => s.theme.preset === 'night');
    expect(after.theme.palette.background).not.toBe(before.theme.palette.background);
    // The frames take the new palette: the site's root in the frame paints the theme's background.
    await expect.poll(() => frameBackground(page)).toBe(hexToRgb(after.theme.palette.background));
    // The change says so in a toast with its own Undo; the editor's Undo takes the whole theme back in one step, and a
    // press on the cluster keeps Style open.
    await expect(page.locator('[data-toast-action]', { hasText: 'Undo' })).toBeVisible();
    await page.getByLabel('Undo', { exact: true }).click();
    await expect(studio).toBeVisible();
    await saved(page, (s) => s.theme.preset === before.theme.preset);
    await expect.poll(() => frameBackground(page)).toBe(hexToRgb(before.theme.palette.background));
    await expect(night).toHaveAttribute('aria-pressed', 'false');
    expectNoPageErrors(pageErrors);
  });

  test("adds a section from the category bar's flyout and selects it", async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const before = await saved(page, () => true);
    const home = before.pages[0]!.id;
    await addFromBar(page, 'Intro', 'Hero');
    const after = await saved(
      page,
      (s) => onPage(s, home).length === onPage(before, home).length + 1,
    );
    const added = onPage(after, home).at(-1)!;
    expect(added.kind).toBe('hero');
    // Drawn in the frame and selected: the flyout closes, its toolbar is up and the right panel shows its Site.
    await expect(
      pageRows(page).first().locator(`[data-site-frame="desktop"] [data-section="${added.id}"]`),
    ).toBeVisible();
    await expect(flyout(page)).toHaveCount(0);
    await expect(page.getByRole('toolbar', { name: 'Section' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Design' })).toBeVisible();
    expectNoPageErrors(pageErrors);
  });

  test("adds a connected section from More's Connect gallery on that card's Look, and opens Connect Content", async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const before = await saved(page, () => true);
    const home = before.pages[0]!.id;
    // Connect is on the bar itself while it is More's only entry (toolbar-layout.md), else in More.
    const onBar = toolbar(page).getByRole('button', { name: 'Connect', exact: true });
    if (await onBar.isVisible()) await onBar.click();
    else {
      await toolbar(page).getByRole('button', { name: 'More' }).click();
      await page.getByRole('menuitem', { name: /^Connect\b/ }).click();
    }
    // The gallery holds its own cards (it once showed Describe a New One's body instead): its kinds down the side.
    for (const kind of ['Articles', 'Docs', 'Forms', 'Designs'])
      await expect(
        flyout(page).getByRole('button', { name: new RegExp(`^${kind}`) }),
      ).toBeVisible();
    // Its kinds come by app (livediagram first): open Articles for its List card.
    await flyout(page)
      .getByRole('button', { name: /^Articles/ })
      .click();
    await flyout(page).getByRole('button', { name: 'List', exact: true }).first().click();
    const after = await saved(
      page,
      (s) => onPage(s, home).length === onPage(before, home).length + 1,
    );
    const added = onPage(after, home).at(-1)!;
    expect(added).toMatchObject({ kind: 'articles', variant: 'articles.list' });
    await expect(page.getByRole('heading', { name: 'Connect Content' })).toBeVisible();
    expectNoPageErrors(pageErrors);
  });

  test('a setting changed at Phone is the Phone’s own and leaves Desktop as it was', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const home = (await saved(page, () => true)).pages[0]!.id;
    await addFromBar(page, 'Intro', 'Hero');
    const withHero = await saved(page, (s) => onPage(s, home).length === 1);
    const hero = onPage(withHero, home)[0]!;
    const siteItem = page.getByRole('complementary', { name: 'Design' });
    // The device decides the breakpoint: an iPhone is Phone's, and the Design panel says so in its one line.
    await pickDevice(page, 'iphone-17');
    const editing = siteItem.locator('[data-site-editing]');
    await expect(editing).toHaveAttribute('data-site-editing', 'phone');
    await expect(editing).toContainText('Changes here override Desktop.');
    // Spacing at Phone: an override, never the section's own (Desktop) value.
    // Spacing is a slider over its named steps (None, Tight, Compact, Normal, Roomy), in the Layout group, which
    // starts folded.
    await openPanelGroup(siteItem, 'Layout');
    const spacing = siteItem.getByRole('slider', { name: 'Spacing' });
    const desktopSpacing = hero.root.props.spacing ?? 'normal';
    const pick = desktopSpacing === 'tight' ? 'Roomy' : 'Tight';
    await spacing.focus();
    if (pick === 'Roomy') await page.keyboard.press('End');
    else {
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowRight');
    }
    const after = await saved(page, (s) => {
      const section = s.sections.find((x) => x.id === hero.id);
      return !!section?.root.overrides?.phone?.spacing;
    });
    const section = after.sections.find((x) => x.id === hero.id)!;
    expect(section.root.overrides?.phone?.spacing).toBe(pick.toLowerCase());
    expect(section.root.props.spacing ?? 'normal').toBe(desktopSpacing);
    // The line names what Phone holds of its own; Desktop shows its own value still.
    await expect(editing).toContainText('Own spacing.');
    await expect(editing.getByRole('button', { name: 'Reset to Desktop' })).toBeVisible();
    await pickDevice(page, 'desktop');
    await expect(editing).toHaveAttribute('data-site-editing', 'desktop');
    await expect(spacing).toHaveAttribute(
      'aria-valuetext',
      new RegExp(`^${desktopSpacing[0]!.toUpperCase() + desktopSpacing.slice(1)}, `),
    );
    expectNoPageErrors(pageErrors);
  });

  test("swaps a picture to a built-in one from the image picker's Built In tab", async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    const before = await saved(page, () => true);
    // The first picture on the page, selected in the frame: a press selects its section first and goes one level in
    // per press, so a double press goes straight to the picture (site-editor.md "A press goes one level in at a time").
    const picture = pageRows(page).first().locator('[data-site-frame="desktop"] .ls-img').first();
    await picture.dblclick();
    const siteItem = page.getByRole('complementary', { name: 'Design' });
    const nodeId = await picture.getAttribute('data-node');
    await expect(siteItem.locator('[data-image-field]')).toContainText('Built In');
    await siteItem.getByRole('button', { name: 'Replace', exact: true }).click();
    const picker = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('button', { name: 'Built In' }) });
    await picker.getByRole('button', { name: 'Built In', exact: true }).click();
    // The one in use is pressed; another is chosen by its name.
    const tiles = picker.getByRole('list', { name: 'Built In Pictures' }).getByRole('button');
    await expect(tiles.and(page.locator('[aria-pressed="true"]'))).toHaveCount(1);
    const current = (await tiles.and(page.locator('[aria-pressed="true"]')).textContent())!.trim();
    const next = current === 'Peaks' ? 'Waves' : 'Peaks';
    await picker.getByRole('button', { name: next, exact: true }).click();
    await expect(picker).toHaveCount(0);
    await expect(siteItem.locator('[data-image-field]')).toContainText(next);
    // Stored by its id, never as an address.
    const find = (site: Site) => {
      const walk = (n: Site['sections'][number]['root']): typeof n | undefined =>
        n.id === nodeId ? n : (n.children ?? []).map(walk).find(Boolean);
      return site.sections.map((x) => walk(x.root)).find(Boolean);
    };
    expect(find(before)).toBeTruthy();
    const after = await saved(page, (s) => find(s)?.props.art === next.toLowerCase());
    expect(find(after)?.props.src).toBeUndefined();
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
    await expect(page.locator('[data-site-page] [data-site-frame="desktop"]')).toBeVisible();
    await page
      .locator('[data-site-page] [data-site-frame="desktop"]')
      .click({ position: { x: 4, y: 4 } });
    await page.keyboard.press('Escape');
    await page.keyboard.press('2');
    await expect(page.locator('[data-site-page] [data-site-frame="tablet"]')).toBeVisible();
    await expect(page.locator('[data-site-page] [data-site-frame]')).toHaveCount(1);
    await page.keyboard.press('3');
    await expect(page.locator('[data-site-page] [data-site-frame="phone"]')).toBeVisible();
    await pickDevice(page, 'widescreen');
    await expect(page.locator('[data-site-page] [data-site-frame="desktop"]')).toBeVisible();
    await expect(page.locator('[data-site-frame-device]')).toContainText('Widescreen');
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
    // A section selected opens Design in the right panel. A blank site's page is its header and footer with the
    // empty page card between them, so the press lands on the header, at its left end, clear of the Style popover
    // that opens over the frame's middle below.
    await pageRows(page)
      .first()
      .locator('[data-site-frame="desktop"]')
      .click({ position: { x: 12, y: 12 } });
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
    // The frame is fitted into the room between the Pages sidebar and the panel: the refit glides there as the
    // panel opens, so it is read once it has settled.
    await expect
      .poll(async () => {
        const frame = (await pageRows(page).first().locator('[data-site-frame]').boundingBox())!;
        const sidebar = (await page.getByRole('complementary', { name: 'Pages' }).boundingBox())!;
        const p = (await panel.boundingBox())!;
        return frame.x >= sidebar.x + sidebar.width && frame.x + frame.width <= p.x + 1;
      })
      .toBe(true);
    // Style is a popover, never open with the panel: opening it closes the panel and the card stands alone.
    await page.getByRole('button', { name: 'Style', exact: true }).click();
    const style = page.getByRole('dialog', { name: 'Style' });
    await expect(style).toBeVisible();
    await expect(panel).toHaveCount(0);
    await expect(card).not.toHaveAttribute('data-corner-joined', '');
    // It rises from where the cluster came to rest: their right edges line up.
    await expect
      .poll(async () => {
        const s = (await style.boundingBox())!;
        const c = (await page.locator('[data-zoom-cluster]').boundingBox())!;
        return Math.abs(s.x + s.width - (c.x + c.width));
      })
      .toBeLessThanOrEqual(2);
    // A press on the frame closes Style and shows that selection's Design.
    await pageRows(page)
      .first()
      .locator('[data-site-frame="desktop"]')
      .click({ position: { x: 12, y: 12 } });
    await expect(page.getByRole('dialog', { name: 'Style' })).toHaveCount(0);
    await expect(panel).toBeVisible();
    // Nothing selected lets the card stand alone again.
    for (let i = 0; i < 4 && (await panel.count()); i++) await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(card).not.toHaveAttribute('data-corner-joined', '');
    expectNoPageErrors(pageErrors);
  });

  test('fits a new device whole on the canvas, never past 100%, its top at the top', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { template: 'bakery' });
    const frame = page.locator('[data-site-page] [data-site-frame]');
    const { width: room, height: tall } = page.viewportSize()!;
    const body = page.locator('[data-device-body] svg');
    // Scrolled down and zoomed in, then a device picked: the whole device fits again.
    await page.mouse.move(700, 500);
    await page.mouse.wheel(0, 900);
    await pickDevice(page, 'widescreen');
    await expect.poll(async () => (await frame.boundingBox())!.width).toBeLessThan(room);
    const wide = (await frame.boundingBox())!;
    expect(wide.width).toBeLessThan(1920);
    expect(wide.y).toBeLessThan(200);
    // A tall phone fits by its height, and is not blown up.
    await pickDevice(page, 'iphone-se');
    await expect.poll(async () => (await frame.boundingBox())!.width).toBeLessThanOrEqual(375);
    await expect
      .poll(async () => {
        const b = (await body.boundingBox())!;
        return b.y > 0 && b.y + b.height < tall;
      })
      .toBe(true);
    // The keys too.
    await page.keyboard.press('1');
    await expect
      .poll(async () => Math.round((await frame.boundingBox())!.width))
      .toBeLessThan(1440);
    expectNoPageErrors(pageErrors);
  });

  test('remembers the device per site across a reload, and the selector names it', async ({
    page,
    pageErrors,
  }) => {
    await startSite(page, { blank: true });
    const device = page.getByRole('button', { name: /^Device: / });
    await pickDevice(page, 'ipad');
    await expect(device).toHaveAccessibleName('Device: iPad, 820 by 1180, Tablet');
    await expect(page.locator('[data-site-page] [data-site-frame="tablet"]')).toBeVisible();
    await page.reload();
    await expect(page.locator('[data-site-page] [data-site-frame="tablet"]')).toBeVisible();
    await expect(device).toHaveAccessibleName('Device: iPad, 820 by 1180, Tablet');
    expectNoPageErrors(pageErrors);
  });
});
