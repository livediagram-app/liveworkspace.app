import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import { DEBUG_STORAGE_KEY } from '../lib/workbench-keys';

// Shared fixture (docs/specs/003-system-architecture/e2e-smoke.md): every smoke test fails on an uncaught
// exception or unhandled rejection surfaced to the page: the class the
// "maximum update depth" pan-loop bug was in, which the per-test UI
// checks merely exercise. `pageErrors` collects them; assert it stays
// empty (directly, or via expectNoPageErrors in an afterEach-style
// check at the end of a test).
//
// Deliberately narrow: we listen to `pageerror` (real uncaught
// throws / rejections) and `console.error`. Expected-benign noise
// (a favicon 404, React's dev double-invoke notices) is filtered so a
// green run means "no real error", not "no output".
const IGNORED_ERROR_PATTERNS: RegExp[] = [
  /favicon/i,
  /manifest\.webmanifest/i,
  // Next.js dev-only HMR / fast-refresh chatter (absent from the CI
  // production build, present when reusing a local `pnpm dev`).
  /\[Fast Refresh\]/i,
  /Download the React DevTools/i,
  // Chromium logs every non-2xx fetch/XHR to the console as a generic
  // "Failed to load resource" line: browser chrome, not app logic,
  // and never carries the URL. Expected app flows probe endpoints that
  // 404 (a fresh guest's participant is looked-up-then-created). Real
  // failures surface as uncaught throws via `pageerror`, which we do
  // catch; this generic line is noise.
  /Failed to load resource/i,
];

function isIgnored(text: string): boolean {
  return IGNORED_ERROR_PATTERNS.some((re) => re.test(text));
}

// The editor's debug flag (docs/specs/003-system-architecture/console-logging.md): the suite drives
// the production build, which writes its trace lines only with it set, and specs wait for some of
// them (`[arrow-rebind] trigger`). Set before any page of the context loads.
async function enableDebugLogs(context: BrowserContext): Promise<void> {
  await context.addInitScript(
    ([key]) => {
      try {
        localStorage.setItem(key, '*');
      } catch {
        // A page with no storage (about:blank, a sandboxed frame) has no trace lines to show.
      }
    },
    [DEBUG_STORAGE_KEY] as const,
  );
}

// The Pages and element tours (docs/specs/007-editor/pages-tour.md) offer themselves 800 ms into a tab and their
// overlays would take the presses of every spec there; they have their own unit tests. Marked seen for every page of
// the context.
async function markModeToursSeen(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const key = 'livesites:user-preferences:v1';
    try {
      const prefs = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
      // The Pages tour offers each page kind once (lib/tour-tracks.ts): every kind answered.
      if (!Array.isArray(prefs.pagesTourKinds) || !Array.isArray(prefs.elementTourKinds))
        localStorage.setItem(
          key,
          JSON.stringify({
            ...prefs,
            pagesTourSeen: true,
            pagesTourKinds: ['wireframe'],
            // Element tours (docs/specs/007-editor/element-tours.md): the offer beside a Sankey's toolbar.
            elementTourKinds: [
              'sankey',
              'layer-stack',
              'pyramid',
              'funnel',
              'cycle',
              'hub',
              'onion',
              'chevrons',
              'chart',
              'stack',
            ],
          }),
        );
    } catch {
      // No storage: nothing to mark.
    }
  });
}

// Signed-in and workbench runs sign their pages in (signed-in/session.ts, the workbench pairing): no guest for them.
const PAGES_SIGN_IN = process.env.E2E_SIGNED_IN === '1' || process.env.E2E_WORKBENCH === '1';

export const test = base.extend<{ pageErrors: string[]; freshVisitor: boolean }>({
  // A test of the first visit itself opts out of holdMintedGuest (docs/specs/003-system-architecture/e2e-smoke.md
  // "Every test opens as a returning guest"); e2e/guest-first.test.ts keeps it to that one test.
  freshVisitor: [false, { option: true }],
  context: async ({ context, freshVisitor }, use) => {
    await enableDebugLogs(context);
    await markModeToursSeen(context);
    if (!freshVisitor && !PAGES_SIGN_IN) await holdMintedGuest(context);
    await use(context);
  },
  pageErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => {
      const text = `${err.name}: ${err.message}`;
      if (!isIgnored(text)) errors.push(text);
    });
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (!isIgnored(text)) errors.push(text);
    });
    await use(errors);
  },
});

export { expect };

// Assert the collected errors are empty with a readable failure that
// names what leaked.
export function expectNoPageErrors(pageErrors: string[]): void {
  expect(pageErrors, `unexpected page errors:\n${pageErrors.join('\n')}`).toEqual([]);
}

// The wizard is a static export: its buttons are in the HTML before React attaches their handlers. A mode
// card clicked in that gap is kept and acted on at hydration (new-site-route.md "A choice before
// hydration"), but every other control's click in that gap does nothing, more often the busier the
// machine. React tags every element it has hydrated with a `__reactProps$` key; wait for it on the
// element about to be used.
export async function untilHydrated(locator: Locator): Promise<void> {
  await expect
    .poll(() =>
      locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith('__reactProps$'))),
    )
    .toBe(true);
}

// Tours never start or offer themselves (docs/specs/007-editor/pages-tour.md "Where it appears": the footer's
// Start Tour button is the one way in), so there is nothing to dismiss: kept so the specs that call it need not change.
export async function dismissQuickTour(_page: Page): Promise<void> {}

// Start a Site (docs/specs/004-interface-design/site-editor.md): what an Editor sees on a tab with no site yet, the
// shared start panel (a region named by its title). Every new site but a Start Blank opens on it, and so does a seeded
// tab (seedTab writes elements, never a site).
export const startSiteDialog = (page: Page): Locator =>
  page.getByRole('region', { name: 'Start a Site', exact: true });

// Put Start a Site away through its own close, which makes the Blank Site (site-editor.md "Start a Site": a tab never
// stays without a site), and wait for its frame.
export async function putStartSiteAway(page: Page): Promise<void> {
  const start = startSiteDialog(page);
  const close = start.getByRole('button', { name: 'Close', exact: true });
  await close.waitFor({ timeout: 30_000 });
  await untilHydrated(close);
  await close.click();
  await start.waitFor({ state: 'detached' });
  await page.locator('[data-site-frame]').first().waitFor();
}

/** What Start a Site makes: the Blank Site, or one of its templates by id (`bakery`, ...). */
export type SiteStart = { blank: true } | { template: string };

// A new site made through the real Start a Site: /new on the server (serverNewUrl), then Start Fresh's Blank Site, or
// the template found by its id in the search, pressed (a card makes its site at once). Waits for the site's frames and
// for the autosave that keeps it, so a spec's reload or second visitor finds it saved.
export async function startSite(page: Page, start: SiteStart): Promise<void> {
  await page.goto(await serverNewUrl(page, '/new'));
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  const panel = startSiteDialog(page);
  await panel.waitFor({ timeout: 30_000 });
  let card: Locator;
  if ('blank' in start) {
    const fresh = panel.locator('[data-rail="start-fresh"]');
    await untilHydrated(fresh);
    await fresh.click();
    card = panel.locator('[data-start-card="start:blank"]');
  } else {
    const search = panel.getByRole('textbox', { name: /^Search \d+ templates$/ });
    await untilHydrated(search);
    await search.fill(start.template);
    card = panel.locator(`[data-start-card="${start.template}"]`).first();
  }
  await card.waitFor();
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && /\/api\/sites\/[^/]+\/tabs\//.test(r.url()),
  );
  await card.click();
  await panel.waitFor({ state: 'detached' });
  await page.locator('[data-site-frame]').first().waitFor();
  await saved;
}

// A /new address that makes the site on livesites. A guest's own /new makes it Offline
// (docs/specs/006-site/save-locations.md "The default depends on who is creating"), where the index holds no item
// and so gives no grant (seedTab's grant request answers 404). A `?folder=` context names a place on the server, so
// /new makes it there whoever is creating. The page becomes a minted guest (its token where the app keeps it, so /new
// never leaves for the guest handoff), or keeps the guest a spec already gave it or its context (adoptGuest), or the
// account it is signed in as (adoptAccount), and the folder is one of theirs, made at the index.
export async function serverNewUrl(page: Page, url = '/new'): Promise<string> {
  let owner = adoptedGuests.get(page) ?? adoptedGuests.get(page.context());
  if (!owner) {
    owner = await mintGuest(page.request);
    await adoptGuest(page, owner);
  }
  const res = await page.request.post('/api/index/folders', {
    headers: ownerHeaders(owner),
    data: { name: 'e2e' },
  });
  expect(res.ok(), `folder create: ${res.status()}`).toBe(true);
  const { folder } = (await res.json()) as { folder: { id: string } };
  const at = new URL(url, 'http://e2e.invalid');
  at.searchParams.set('folder', folder.id);
  return `${at.pathname}${at.search}`;
}

// A guest as production makes one: a guest token from liveworkspace (liveworkspace/docs/specs/003-accounts/accounts.md "Guests"), here
// from the e2e stack's accounts stand-in (scripts/e2e-stack.mjs, /e2e/guest-token). Answers the guest id
// (`guest_<uuid>`); ownerHeaders sends its token.
const guestTokens = new Map<string, string>();

export async function mintGuest(
  request: import('@playwright/test').APIRequestContext,
): Promise<string> {
  const res = await request.get('/e2e/guest-token');
  expect(res.ok()).toBe(true);
  const { token, guestId } = (await res.json()) as { token: string; guestId: string };
  guestTokens.set(guestId, token);
  return guestId;
}

export function guestTokenFor(owner: string): string | null {
  return guestTokens.get(owner) ?? null;
}

// Whom each page or context opens as, so serverNewUrl keeps a spec's own guest rather than minting a second.
const adoptedGuests = new WeakMap<Page | BrowserContext, string>();

// The page (or every page of a context) opens as this guest: its token is where the app keeps it.
export async function adoptGuest(target: Page | BrowserContext, owner: string): Promise<void> {
  const token = guestTokens.get(owner);
  if (!token) throw new Error(`no guest token for ${owner}: mint it with mintGuest`);
  adoptedGuests.set(target, owner);
  await target.addInitScript((t) => {
    try {
      localStorage.setItem('livesites:v2:guest-token', t);
    } catch {
      // A page with no storage keeps none.
    }
  }, token);
}

// Every test's context opens as a returning guest (docs/specs/003-system-architecture/e2e-smoke.md "Every test opens as
// a returning guest"): a browser with no token leaves /new, the Explorer and the canvas for the guest handoff and comes
// back, and a check that lands during that round trip loses its page ("Execution context was destroyed"). Kept only
// while the page holds no token, so a spec's own adoptGuest wins whichever init script runs first.
async function holdMintedGuest(context: BrowserContext): Promise<void> {
  const owner = await mintGuest(context.request);
  adoptedGuests.set(context, owner);
  await context.addInitScript((t) => {
    try {
      if (!localStorage.getItem('livesites:v2:guest-token'))
        localStorage.setItem('livesites:v2:guest-token', t);
    } catch {
      // A page with no storage keeps none.
    }
  }, guestTokens.get(owner));
}

// The page opens signed in as this account (signed-in/session.ts installSession puts the session where the app reads
// it): serverNewUrl then makes its folder as the account, never as a guest it would mint, so the site is the
// account's, on the server. A folder a minted guest made is refused to the account ("Couldn't file the site there").
export function adoptAccount(page: Page, userId: string, token: string): void {
  guestTokens.set(userId, token);
  adoptedGuests.set(page, userId);
}

export function ownerHeaders(
  owner: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  const token = guestTokens.get(owner);
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}

// The index's grant on a site for whoever `headers` names (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"):
// every api request about one site carries it as X-Index-Grant.
async function siteGrant(
  request: import('@playwright/test').APIRequestContext,
  headers: Record<string, string>,
  siteId: string,
): Promise<string> {
  const res = await request.post(`/api/index/items/${encodeURIComponent(siteId)}/grant`, {
    headers,
  });
  expect(res.ok(), `grant on ${siteId}: ${res.status()}`).toBe(true);
  return ((await res.json()) as { grant: string }).grant;
}

// ownerHeaders plus the grant on one site.
export async function siteHeaders(
  request: import('@playwright/test').APIRequestContext,
  owner: string,
  siteId: string,
  extra: Record<string, string> = {},
): Promise<Record<string, string>> {
  const headers = ownerHeaders(owner);
  return { ...headers, 'X-Index-Grant': await siteGrant(request, headers, siteId), ...extra };
}

// A site made as the app makes one: the item at the index first, then its content with the grant the create
// answers (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Items"). `data` is the api's create body ({ id, name,
// tabs, ... }). Answers the content create's response.
export async function seedSite(
  request: import('@playwright/test').APIRequestContext,
  owner: string | Record<string, string>,
  data: { id: string; name: string } & Record<string, unknown>,
): Promise<import('@playwright/test').APIResponse> {
  const headers = typeof owner === 'string' ? ownerHeaders(owner) : owner;
  const made = await request.post('/api/index/items', {
    headers,
    data: { id: data.id, app: 'livesites', title: data.name },
  });
  expect(made.ok(), `index create: ${made.status()}`).toBe(true);
  const { grant } = (await made.json()) as { grant: { grant: string } };
  return request.post('/api/sites', {
    headers: { ...headers, 'X-Index-Grant': grant.grant, 'Content-Type': 'application/json' },
    data,
  });
}

// The page's OWN guest identity as request headers, for api calls a spec makes from inside the page
// (`page.evaluate`, which cannot import this module): its guest token, and with `siteId` the grant on that site.
// Read once, before the evaluate, and passed in as an argument.
export async function pageOwnerHeaders(
  page: Page,
  extra: Record<string, string> = {},
  siteId?: string,
): Promise<Record<string, string>> {
  const token = await page.evaluate(() => localStorage.getItem('livesites:v2:guest-token') ?? '');
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  if (siteId) headers['X-Index-Grant'] = await siteGrant(page.request, headers, siteId);
  return { ...headers, ...extra };
}

// The page's frame on the canvas (the galleries' and Style's previews draw frames of their own).
export const canvasFrame = (page: Page): Locator =>
  page.locator('[data-site-page] [data-site-frame]').first();

// How many sections the canvas's frame draws, by id (a section's own nodes carry its id too).
export function frameSections(page: Page): Promise<number> {
  return canvasFrame(page)
    .locator('[data-section]')
    .evaluateAll((els) => new Set(els.map((el) => el.getAttribute('data-section'))).size);
}

// One edit an Editor makes: a section added from a gallery on the category bar.
export async function addSection(page: Page): Promise<void> {
  // The Content gallery on the category bar (site-editor.md "The category bar"): its first kind's first layout.
  await page
    .getByRole('toolbar', { name: 'Site' })
    .getByRole('button', { name: 'Content', exact: true })
    .click();
  const gallery = page.locator('[data-category-flyout]');
  await gallery.locator('[data-flyout-item]').first().click();
  await gallery.waitFor({ state: 'detached' });
}

// Opens a Design panel group by its heading (site-editor.md "Design panel"). The finer groups (Layout, Background,
// Colour, Frame and the rest, components/site/panel-folds.ts FOLDED_AT_FIRST) start folded, and a folded group keeps
// its settings mounted but inert, so a test reaching into one opens it first. A group already open stays open.
export async function openPanelGroup(scope: Page | Locator, title: string): Promise<void> {
  const heading = scope
    .locator(`[data-panel-section="${title}"]`)
    .first()
    .getByRole('heading')
    .getByRole('button');
  if ((await heading.getAttribute('aria-expanded')) !== 'true') await heading.click();
  await expect(heading).toHaveAttribute('aria-expanded', 'true');
}
