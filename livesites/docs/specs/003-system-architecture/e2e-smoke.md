# End-to-end tests

A **Playwright** suite that drives the real editor in a real browser, against
the production build and the real api worker. It is the layer Vitest cannot
reach ([Testing](testing.md)): unit tests exercise pure helpers, and jsdom
tests render single hooks and components, but none of them runs the whole
editor with real layout, real pointer and keyboard input, the static export
and a round trip through the api and its Durable Objects. Every regression chased by hand in
that layer (the "maximum update depth" pan-loop report, panel-gating bugs,
dialog behaviour, a board losing its kind on reload) is the reason a focused
test lives here.

## When it runs

The suite is a **per-PR merge gate**. It runs from the monorepo's root `e2e.yml` (named **E2E**), which calls
`e2e-product.yml` for livesites whenever a change reaches its editor, `@livesites/live` ([docs/ci.md](../../../../docs/ci.md)).
The workflow's one result job, **E2E**, is a required check on `main` beside **CI** ([CI](testing.md#ci)), so a pull
request whose change breaks a browser flow cannot merge, and a renamed job or a new shard count needs no ruleset
change. A post-merge-only run let regressions land unseen and kept `main` red for hours at a time while later pull
requests inherited the failure.

The price of the gate is the run's wall time, which runs beside CI's jobs and **stays within 5 minutes**, so the
gate never holds back a merge for longer than CI itself does. The run needs no secret, no Cloudflare account and no
deployed environment: the stack is local to the runner ([The stack under test](#the-stack-under-test)), so every
pull request runs it.

`e2e.yml` runs on:

- **`pull_request`**: every pull request, the gate;
- **push to `main`**: the merged result, since a pull request is tested against the `main` it
  was opened on; and
- **`workflow_dispatch`**: by hand against any branch; such a run is not attached to a pull
  request, so it never stands in for the required check.

A new push to a pull request cancels its run in flight (`concurrency`); on `main` every commit's run goes to the end.

It runs **every** spec file in `apps/live/e2e/` (bar the opt-in perf and WebKit projects),
spread over parallel jobs so the wall time is the slowest job, not the sum:

| Job                 | Builds                                                                           | Runs                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Smoke build**     | live, and liveworkspace's site (the Explorer)                                    | nothing: uploads the exports the shards serve                                                           |
| **Smoke shard i/3** | nothing: downloads the Smoke build's exports                                     | `test:e2e:smoke --shard=i/3`: a third of the `chromium` project's tests                                 |
| **Sites audit**     | live, help, then marketing                                                       | `test:e2e:sites`: the `sites` project, `optical-audit-sites.spec.ts` and `marketing-header-fit.spec.ts` |
| **Signed-in specs** | live with sign-in on (`build:signed-in`), and liveworkspace's site (`build:e2e`) | the `signed-in` project ([Signed-in specs](#signed-in-specs))                                           |

Only the sites audit opens help and marketing, so only its job pays for their builds. Marketing builds after the
others, as `turbo.json` orders it: its licences page runs Next's analyzer in each other app on that
app's Turbopack cache, and beside the app's own build the two corrupt it.
Locally `test:e2e` runs the `chromium` and `sites` projects together, as one run.

Cost controls, all in `e2e-product.yml` and `playwright.config.ts`:

- **Chromium only** (`--project=chromium`); no Firefox / WebKit.
- **Playwright's container image** (`mcr.microsoft.com/playwright:v<version>-noble`) runs the job:
  Chromium and its system libraries come with it, so no run downloads a browser or apt-installs its
  dependencies. The tag is the locked `@playwright/test` version, read from `pnpm-lock.yaml` by
  e2e.yml's plan, so a Playwright bump moves the image with it; each job checks its editor agrees.
  The jobs pull it from a mirror on GitHub's registry (`ghcr.io/livediagram-app/playwright`), which
  e2e.yml makes the first time a run needs a version (the monorepo's docs/ci.md "E2E image").
- **Focused tests, not a matrix.** Each spec file proves what only a browser
  can show for one feature; breadth and edge cases stay in unit tests, where
  they are cheap.
- **A failed create resumes.** `create-retry.spec.ts` refuses the content's first `POST` on `/new?blank=1` (route interception), presses Try again and checks the site opens and survives a reload, and that the index answered the Retry's create with 409 `item_exists`: the resume in `createOrResumeItem` (`@liveworkspace/index-client`), without which the Retry fails again.
- **Parallel everywhere** (`fullyParallel`): 4 workers in CI, one per vCPU of the GitHub runner,
  and Playwright's default locally. Tests stay independent because each opens a fresh browser
  context, so a fresh guest owner whose sites no other test sees.
- **Guests are liveworkspace guests**, as in production
  ([Auth + guest access](../014-identity/auth-and-guest-access.md) "Guests"). The stack's accounts
  stand-in answers the guest handoff with a guest token, and a spec seeds through one: `mintGuest` +
  `ownerHeaders` (its token as the Bearer) for Playwright requests, `adoptGuest` to put it where the
  page keeps it, and `siteHeaders` to add the index's grant on a site as `X-Index-Grant`
  (`apps/live/e2e/fixtures.ts`).
- **Every test opens as a returning guest.** A browser with no guest token leaves `/new` (and `/import`, the
  Explorer and the canvas) for the guest handoff and comes back, and a check that lands during that round trip (a
  `page.evaluate`, `untilHydrated`, an `expect.poll` over the page) fails with "Execution context was destroyed". So
  the shared `test` fixture mints a guest for each test's browser context and puts its token where the app keeps it
  before any page loads, as a returning guest holds it; `serverNewUrl` files under that guest. A spec's own
  `adoptGuest` wins over it, so a spec that seeds as a guest it minted still opens as that guest. Contexts a spec makes
  itself (`browser.newContext()`, a share link's visitor) stay fresh unless the spec adopts a guest there. The first
  visit has one test of its own (`smoke.spec.ts`, under `test.use({ freshVisitor: true })`), which waits for the round
  trip to come back before it checks the page. Signed-in and workbench runs skip it: their pages sign in.
  `e2e/guest-first.test.ts` holds every spec that opens a page to the shared fixture, and `freshVisitor` to that one
  test.
- **A guest's `/new` is Offline**, as in production ([Save Locations](../006-site/save-locations.md#the-default-depends-on-who-is-creating)),
  and the index holds no item for it, so its grant request answers 404. A spec that needs its new site on the
  server (it seeds it through the api with `seedTab`, watches the api's saves, or shares it) opens `/new` through
  `serverNewUrl`, which keeps the page's adopted guest or signed-in account (`installSession` adopts the account, so
  a signed-in spec's folder is never a minted guest's) or adopts a minted guest, and adds a `?folder=` of theirs, the
  placement that makes `/new` create on livesites whoever is creating. `openStartBlank`, `startBlankSite` and
  `openBlankPage` do it for every caller; a spec that means the guest's own create opens `/new` itself.
- **Elements go on a page.** A press off every page places nothing ([Pages mode](../007-editor/pages-mode.md) "The
  pages"), and a blank tab's unchosen page is covered by its What Is This Page For? card at a laptop-sized window. A
  spec that places an element by hand opens its site with `openBlankPage` (the page chosen a Logo, its autosave
  awaited) and clicks at `onPage(page, fx, fy)`, a point on the first page (`pagePoint`, the same point in window
  coordinates, for a spec that draws with `page.mouse`). `e2e/server-new.test.ts` holds
  every spec that seeds through the api to it.
- **Sharded** (`--shard=i/3`, the matrix in `e2e-product.yml`): Playwright splits the `chromium` project's
  tests evenly by count across three jobs; each boots its own stack on the same exports, so shards
  share nothing but the build.
- **Built once per run.** The Smoke build job builds the guest editor (and the Explorer, where the
  smoke specs open it) once, saves its build cache, and uploads the static exports as one
  artifact (`livesites-smoke-build`, kept a day); each shard downloads it instead of building.
- **Shards sized to the floor, not beyond.** Every shard still pays about a minute before its first
  test (container, install, the download), and the Sites audit, which cannot be split, takes
  about 4.5 minutes. The shard count is the smallest that keeps the slowest shard near that floor
  within its 5-minute budget: more shards finish little sooner, pay that minute again, and each takes
  one of the account's 20 concurrent runner slots that every other pull request's run waits on.
  When the suite grows past the budget, the shard count grows with it.
- **No type check in the builds**: `e2e-product.yml` sets `BUILD_SKIP_TYPECHECK=1`, so `next build` skips its
  own type check (`typescriptConfig()` in `@liveworkspace/next-config`, shared by the five Next
  apps). CI's Checks job already type-checks every app with `tsc --noEmit` against the
  same tsconfig; repeating it cost each live build about 40 seconds. Deploys leave it unset.
- **A warm build cache**: each job that builds restores Turbopack's build cache (`.next/cache`) from the latest
  run on `main` before it builds, so it compiles only what changed
  (`.github/actions/next-cache-restore`, the one place its key is made). Only runs on `main` save it,
  keyed by version, lockfile and commit, one copy per set of builds (`livesites-live`,
  `livesites-live-signed-in`, `livesites-sites`); pull requests read it and never write their own, so they cannot evict it. Turbopack
  re-checks every input, so a cache from an older commit only ever saves work, and a lockfile change
  starts cold. Each restore logs `[next-cache] <name>: restored <key>` or a miss. A cache only ever
  saves time: every build runs through `.github/scripts/next-build-cold-retry.sh`, which, when a build fails
  on a restored cache, warns, wipes it and builds once more from cold. It skips the cold build when
  `next build` itself finished and a later step (a first-load budget) failed, since the cache is not the
  cause. Bumping the key's version
  discards every cache saved so far.
- **No dependency cache** in the e2e jobs: in the container its store path never matches a saved
  cache, so `setup-node`'s `cache: pnpm` only cost a 75-second save per job, while a cold
  `pnpm install` takes about 15 seconds.
- `retries: 1` in CI, a 30-second per-test timeout and a 10-minute job timeout (twice the budget),
  so a hung run fails fast instead of burning minutes.
- **Traces of first failures** in CI (`retain-on-first-failure`): a test that fails and then passes
  on retry still keeps the trace of its failing attempt, so a flaky test can be read rather than
  guessed at. Each invocation keeps its own artefacts (`test-results` and `playwright-report`, or
  their `-signed-in` twins), since a run clears its output folder when it starts. `e2e-product.yml`
  uploads them whenever any holds a trace, a timed-out run included, one artefact per job
  (`livesites-playwright-report-shard-i`, `livesites-playwright-report-sites`, `livesites-playwright-report-signed-in`). Locally a trace is kept for a
  retry only.
- **No waiting on what is not coming.** A helper waits for a thing only when the app owes it:
  `seedTab` returns once the seeded elements have
  finished popping in (`settledBox`), so a test never measures or drags a box that is still changing.

## The stack under test

The suite runs against the **real production build**, the live app's
`output: 'export'` static bundle plus the real api worker with its Durable Objects in local storage,
so it exercises exactly what ships, not a dev-only code path.
The stack serves whatever `apps/live/out` holds and never rebuilds it, so locally run
`pnpm --filter @livesites/live build` first; an old `out/` fails audits for code that has since changed.

`scripts/e2e-stack.mjs` boots the stack Playwright's `webServer` waits on:

1. **api**: `wrangler dev --local` (`apps/api`) on a fixed port. Each site's
   and each person's Durable Object keeps its own SQLite in wrangler's local
   storage, so persistence works with no setup step.
   `TELEMETRY_ENABLED` unset (the suite asserts on the app, not the
   events pipe).
2. **live**: the static `apps/live/out` served by a minimal Node
   server that reproduces what the production router + live worker do
   (so clean routes and the site placeholder resolve identically to prod):
   - strip the `/live` `assetPrefix` so `/live/_next/*` resolves to
     `out/_next/*`;
   - rewrite every `/site/<id>` to the single placeholder
     `out/site/[id].html` ([Dedicated route for new-design creation](../007-editor/new-site-route.md): one HTML backs every site
     URL);
   - proxy `/api/*` to the api worker, WebSocket upgrades included (the realtime room), so the app is same-origin (no CORS
     surprises, mirroring the router);
   - serve liveworkspace's Explorer at `/explorer/*` and its assets at `/_liveworkspace/*` from
     `liveworkspace/apps/site/out` when that site is built, as the router's `routeToWorkspace`
     (`@liveworkspace/sites/workspace-proxy`) does; the live app has no Explorer pages of its own. Without the build
     they answer a logged 404, so only the specs that open the Explorer page need it (CI builds it once for the smoke
     shards);
   - serve `liveworkspace/apps/help/out` under `/help/*`, its basePath, as the router mounts it (the telemetry dashboard is liveworkspace's, a page of `../liveworkspace/apps/site`); a missing build answers a logged 404;
   - cache as production does ([Stale builds](../016-platform/stale-builds.md) "Caching rules"): every
     file goes out as Cloudflare's asset server sends it (`public, max-age=0, must-revalidate`, an
     ETag, 304 on a match), then through the router's rules, run from the router's own
     `../packages/sites/src/cache-policy.ts` (pages `no-store`, build assets immutable, a missing asset a
     plain-text 404). `E2E_CACHE_POLICY=off` serves without the router's rules, as production did
     before them;
   - simulate a deploy for the stale build specs: `POST /__e2e/deploy` swaps in a copy of the
     build whose chunk files all carry new names (every reference rewritten), and
     `POST /__e2e/assets-out-of-cache` serves build assets `no-store` until then, so the browser
     keeps a page but not its chunks. Both hold only for the browser context that asked (a cookie
     each, `e2e-deploy` and `e2e-assets-out-of-cache`, which `page.request` shares with its page):
     the suite runs in parallel, and the tests beside it keep the build they loaded.
3. **marketing**: `apps/marketing/out` on its own port (`E2E_MARKETING_PORT`, default `3713`),
   since marketing owns `/` in production.

The stack also runs the editor alone beside a running one (`E2E_LIVE_ONLY`,
`E2E_LIVE_PORT`, `E2E_API_PORT`); see
[Local development](../../development/local-development.md).

Locally the same `playwright.config.ts` sets `reuseExistingServer`, so a
developer with `pnpm dev` already running (live :3702 + api :9387) runs
`pnpm --filter @livesites/live test:e2e` against that stack with no
extra boot.

## Signed-in specs

Sign-in is a build-time switch ([Auth + guest access](../014-identity/auth-and-guest-access.md)), so the
guest-mode `out/` can never show a signed-in user. The specs in `apps/live/e2e/signed-in/` run
against a second export, `apps/live/.next/out-signed-in/` (inside `.next/`, so every ignore and
source scanner already skips it), built by `pnpm build:signed-in` with sign-in on and
`NEXT_PUBLIC_E2E_AUTH=1`, which swaps the accounts bridge for the test-only `E2EAuthBridge`. Each
spec puts a session in `localStorage` (`installSession` in `e2e/signed-in/session.ts`) before the
page loads, so a chosen user (name, email) is signed in with no accounts Worker, secret or network.

The Explorer at `/explorer` is liveworkspace's site, a separate export, so it needs the same switch: `pnpm --filter @liveworkspace/site build:e2e` builds it into `liveworkspace/apps/site/.next/out-e2e/` (never `out/`) with `NEXT_PUBLIC_E2E_AUTH=1`, and on livesites's address it then reads the spec's session (`livesites:e2e:session`, the same key) as the account instead of asking the api for a cookie the stack never sets. The signed-in project serves it with `E2E_WORKSPACE_SITE_OUT=.next/out-e2e`; unbuilt, `/explorer` answers the logged 404. A production build inlines the flag as false and never reads the key.

`pnpm --filter @livesites/live test:e2e:signed-in` sets `E2E_SIGNED_IN=1`, which adds the
`signed-in` project and boots the stack with `E2E_LIVE_OUT=.next/out-signed-in` on its own ports
(live `:3715`, api `:8715`, marketing `:3716`), so a guest stack already up on `:3702` is never
reused for it. The stack also stands in for the accounts Worker (`E2E_ACCOUNTS_STUB=1`): it makes a
signing key at boot, serves its JWKS on the issuer's own path (`/e2e/accounts/api/auth/jwks`),
starts the api worker with `ACCOUNTS_URL` and `API_RESOURCE` pointing at it, and mints an access
token with that issuer and audience for any test account on `/e2e/token?sub=user_…`, which
`installSession` hands the bridge. API tokens are the liveworkspace account's too: a spec seeds one at
`POST /e2e/accounts/__seed/token` (its `secret` is the `lwt_…` an agent sends), and the api checks it through the
account API's `tokens/verify` as in production. Display names are the account's profiles: the api writes and reads them
through the account API's `profiles/write` and `profiles/read`, so an agent's changes and comments carry the name the
person set (`packages/auth-client/src/e2e-token-stand-in.ts` answers both, shared by every app's stack). So a stub account is a real verified account to the api and the
realtime room, and two or three stub browsers can collaborate in one site. A test that changes an
account's synced settings takes a fresh id (`freshUserId`), since the stack outlives a test. `signed-in/publish.spec.ts` publishes a site from the signed-in editor and reads it from the host Worker at `/live/<name>/` on the editor's origin (the stack forwards it there as the router does), which the stack runs when `E2E_HOST_PORT` is set (`:3717` in the signed-in project) on the api's local R2 and KV: first publish at a free address, a change counted on the Publish pill, Publish Again, Roll Back and Unpublish ([Publishing](../040-publishing/publishing.md)). `e2e-product.yml` builds and runs them in their own job, beside the smoke shards.

The sign-in round trip itself (`/api/auth/*` against the accounts Worker) is covered by the api's unit
tests (`apps/api/src/routes/auth.test.ts`), not here.

## No uncaught errors

The suite's standing assertion is that a flow produces **no uncaught
exception, unhandled rejection or `console.error`** on the page, the class the
pan-loop bug was in. The per-test UI checks are the vehicle that drives the
code paths; this is the alarm.

`apps/live/e2e/fixtures.ts` exports a `test` extended with a **`pageErrors`**
fixture, which collects every `pageerror` and `console.error` the page raises,
minus known benign noise (a favicon or manifest 404, dev-server Fast Refresh
chatter and Chromium's generic "Failed to load resource" line). A test that takes `pageErrors` ends with
**`expectNoPageErrors(pageErrors)`**, which fails naming what leaked. A Trusted Types violation is one of them:
the page logs `[trusted-types] violation` as an error ([Trusted Types](../016-platform/trusted-types.md)).

The same `test` sets the editor's debug flag (`livesites:debug` = `*`) on its browser
context before any page loads, so the production build the suite drives writes its trace lines
([Console logging](console-logging.md)) and a spec may wait for one (`[arrow-rebind] trigger`).
A spec that opens its own context with `browser.newContext()` sets it there with
`enableDebugLogs(context)`.

## What the suite asserts

One spec file per feature, each linking the spec it proves:

| File                           | What only a browser can show                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Spec                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `smoke.spec.ts`                | `/new` makes a site and opens on Start a Site, with no apps menu in the header; `/explorer` (liveworkspace's Explorer) renders for a guest; Start a Site put away makes the Blank Site, and a section added to it survives a reload with no Start a Site over it; at phone width the bottom-right cluster keeps Undo on screen in one row                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `site-flows.spec.ts`           | Start a Site from a template (its pages, words and theme, across a reload) and as a Blank Site; a Start Blank link opens on the Blank Site with no Start a Site; a Style preset repaints the frame and one Undo takes it back; a section from a gallery on the category bar lands on the page selected; a setting changed with an iPhone shown is the Phone’s own, the Design panel's line says so, and Desktop is left as it was; the Pages sidebar reorders pages, nests one inside another and moves it out, each saved, and lists a page's sections, one pressed selected in the frame; the right panel joins the corner card with the frame fitted between it and the sidebar; 1, 2 and 3 switch the one frame and the device selector picks any device, and the device is remembered across a reload |
| `typing-together.spec.ts`      | Two people, on Desktop and Phone: one types on while the other changes, moves, rewrites and deletes that section                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `words-as-typed.spec.ts`       | Words typed into a line styled in capitals, on Desktop and on Phone, are saved as typed with their line breaks and still show in capitals; leaving without typing and Escape change nothing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `save-failure.spec.ts`         | an autosave of a section added, refused as unauthenticated, says so, then the next edit saves again                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `realtime-peers.spec.ts`       | an owner and an edit-link visitor on a site see each other, each one's new section reaches the other live, and both are kept across a reload                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `tab-scoped-share.spec.ts`     | a site's Share dialog offers no tab choice; the owner is never scoped                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | [Tab-scoped share links](../013-workspace/tab-scoped-share-links.md)                   |
| `appearance.spec.ts`           | the appearance opens on the device setting and cycles, never writes to the site, tells Dark Reader to stand down, and is remembered before first paint                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [Live app](../007-editor/live-app.md)                                                  |
| `chrome-defaults.spec.ts`      | Tools offers no Editing Mode; a stored blob with the retired power user keys loads cleanly, keeps its other settings and shows the default chrome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [Power user mode](../007-editor/power-user-mode.md)                                    |
| `settings-memory.spec.ts`      | Settings reopens on the last category and row, across a resize and deep inside a tall row                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | [User preferences](../007-editor/user-preferences.md)                                  |
| `hints.spec.ts`                | hover cards on the site chrome open at once on hover and on keyboard focus, name the device, its breakpoint and the keys, close on Escape and on leaving, never take a press, and paint the dark card surface at 4.5:1                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `chrome-glyph-weight.spec.ts`  | the site chrome's glyphs (Add Page, Style) keep the house weight in on-screen px                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `scrollbars.spec.ts`           | every scrolling surface of a template's site in the editor is in-theme, per colour scheme                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `motion-budget.spec.ts`        | every chrome animation of the site editor (a gallery, the device selector, a section's Design and menu, Style and Fine Tune, a page's More menu, the sidebar folded, the breakpoint keys, the zoom presets, the Explorer, Settings, Search) settles within 250ms, delay included; under reduced motion each is instant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `contrast-audit.spec.ts`       | dark mode, on `/new`, Start a Site, the site editor (a section selected with Design, Style, a page's More menu, Settings and Share), and the name card (its tray's Change Name): every visible text node meets WCAG AA (4.5:1, or 3:1 for large text) against the background actually painted under it; no allow-list, and what cannot be measured honestly (glyphs under 6px, disabled controls, hidden text, filtered art, text over an image) is reported, never failed                                                                                                                                                                                                                                                                                                                                 | [Colour scheme](../004-interface-design/color-scheme.md#accessibility)                 |
| `optical-audit.spec.ts`        | dark mode at 4x, on `/new`, Start a Site, the site editor and with a section selected, Settings, Share and the name card (its tray's Change Name): every glyph in a small painted shape sits within 0.5px of its centre and stacked actions share one baseline; each failure names the shape, the offset and why it was held to centring                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [Optical alignment](../004-interface-design/optical-alignment.md)                      |
| `optical-audit-sites.spec.ts`  | the same audit on the help centre and the marketing site                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [Optical alignment](../004-interface-design/optical-alignment.md)                      |
| `marketing-header-fit.spec.ts` | the marketing header fits a 320, 360, 390 and 430px phone: no sideways scroll, the CTA keeps its 16px gutter (in the `sites` project, which builds marketing)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | [Marketing site](../019-marketing/marketing-site.md)                                   |
| `optical-clip.spec.ts`         | a trimmed label that also truncates keeps its descenders, proven in pixels across the label's own columns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | [Optical alignment blueprint](../004-interface-design/blueprints/optical-alignment.md) |
| `explorer.spec.ts`             | the site's Explorer, which the stack serves at `/explorer` standing in for liveworkspace.app, through `/api/index`: a guest makes sites (Offline), sees them listed Offline from the pointers the app sends, opens one there, deletes one through the app's `/offline-action` page, syncs one to livesites, renames, opens, finds in Recent, files, deletes and restores it; the Explorer offers every app's items ([One Explorer](../../../../liveworkspace/docs/specs/004-index/one-explorer.md))                                                                                                                                                                                                                                                                                                        |
| `menu-keyboard.spec.ts`        | a page's More menu as a command menu by keyboard alone, the section menu as a control menu that leaves focus be, the zoom presets, and no site switcher on the logo ([Menus](../004-interface-design/menus.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `optical-snap.spec.ts`         | the browser paints text baselines where the optical audit's snap guard says ([Optical alignment](../004-interface-design/optical-alignment.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `new-version-prompt.spec.ts`   | a newer server's format number offers a reload, only once the edits are saved ([New version prompt](../016-platform/new-version-prompt.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `stale-builds.spec.ts`         | once a newer build id is live, opening another site and going back are full page loads, never the crash page ([Stale builds](../016-platform/stale-builds.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `stale-html.spec.ts`           | a simulated deploy is one browser context's alone; pressing Back from a site to `/join` after a deploy never shows a white screen from a cached page naming removed chunks ([Stale builds](../016-platform/stale-builds.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `workbench-embed.spec.ts`      | opt-in (`E2E_WORKBENCH=1`): a fake workbench frames the editor through pairing and a ticket ([Workbench embeds](../013-workspace/workbench-embeds.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `workbench-workspace.spec.ts`  | opt-in (`E2E_WORKBENCH=1`): the workspace scope's own approval, and the Explorer in the frame                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

A new browser-risky feature adds one focused spec file here (or a case in the
file of the feature it extends), linked from its own spec; depth stays in unit
tests where it's cheap.

## Layout

- `apps/live/playwright.config.ts`: the `chromium` and `sites` projects (plus the opt-in signed-in and workbench ones),
  `webServer` → `scripts/e2e-stack.mjs`, `reuseExistingServer` locally.
- `apps/live/e2e/*.spec.ts`: the spec files above. Playwright collects only `.spec.ts` (`testMatch`); a
  `.test.ts` beside them is a Vitest unit test of a pure helper (`optical-snap.test.ts`, `guest-first.test.ts`),
  which `vitest.config.ts` runs and Playwright never loads.
- `apps/live/e2e/fixtures.ts`: the `test` with its `pageErrors` fixture, `expectNoPageErrors`, and the
  shared flows (`openStartBlank`, `startBlankSite`, `openBlankPage`, `onPage`, `seedTab`).
- `apps/live/e2e/fixtures/`: `audit-screens.ts` and `contrast.ts`: the screens and measurements the dark-mode audits share.
- `scripts/e2e-stack.mjs`: this product's settings for the stack (its ports, canvas route, accounts client and
  the api's own vars); the root's `scripts/e2e-stack/stack.mjs` boots it and serves the static sites (live, help, marketing, liveworkspace's Explorer).
- The root's `scripts/e2e-stack/` (shared with the other product stacks): `stack.mjs` (the boot and the static
  server), `accounts-stand-in.mjs` (here without records: API tokens and profiles only), `processes.mjs`,
  `proxies.mjs` (the router's forwards and the WebSocket upgrade) and `static-serving.mjs` (caching, the Trusted Types
  header, the 404 page, the simulated deploy).
- The root `.github/workflows/e2e.yml` and `e2e-product.yml`: the sharded workflow, run on every pull request;
  the root `.github/actions/e2e-setup/`: the setup its jobs share (pnpm, Node, install, image check).
- `test:e2e`, `test:e2e:smoke`, `test:e2e:sites` and `test:e2e:signed-in` scripts in `apps/live/package.json`; `build:signed-in`
  (`../packages/next-config/scripts/build-signed-in.mjs`) builds the export the latter runs against.
- `apps/live/e2e/signed-in/`: the session helper and the signed-in specs.

Playwright is an `apps/live` dev dependency; it is **not** wired into
`pnpm test` / `turbo run test` (that stays the fast unit gate), so
the E2E workflow is the only thing that runs it in CI.
