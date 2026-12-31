# Platform registration

Status: **registered, launches on merge** (Work Tracker 1710, branch `feat/livesite`): every platform list names
livesites, the one MCP and the one CLI hold it, and its CI group is no longer held ([Launch](#launch)). Merging the
pull request is the launch: staging deploys from `main` straight after, production with the next Deploy Production.
So the owner's steps [before merging](#before-merging) come first.

What makes livesites a liveworkspace app: one account, the One Explorer, media, telemetry, the site switcher, the
Community, the Drive mirror, Download Your Data, status checks, CI, and its own domain. livesites reuses every platform
capability. Its item is a **Site** (plural **Sites**); what is inside one is its **pages**, one per route
([Domain language](../003-system-architecture/domain-language.md)). Its API keeps the fork's `design`
(`apiNoun: 'design'`, `/api/sites/…`, the editor at `/site/<id>`), so the editor, api and room stay one with
livedesign's.

Publishing (the free `livesites.app/live/<name>` addresses and, for Pro, custom domains through Cloudflare for SaaS) is new
infrastructure of livesites's own. It is not part of this registration: its spec comes with the publishing step of the
[build plan](../005-project-roadmap/build-plan.md).

livesites was registered **listed, held**: every list a person sees names it from the start (the site switcher,
liveworkspace.app's front door, the Explorer, the Settings panel, the status page, the sign-in email), as
liveknowledge's registration did, and its CI group was `held: true` until the launch change lifted it.

livesites is live and **hidden in three places only: site headers, app switchers and footers**. Everywhere else it is
listed as every other app is ([Where livesites is listed](#where-livesites-is-listed)).

**Specs first.** Registering an app changes platform code under `packages/` and `liveworkspace/`, which is a platform
change: it updated [liveworkspace/docs/specs](../../../../liveworkspace/docs/specs/README.md) first, then the code
(root AGENTS.md).

## The platform specs that changed

| Platform spec                                                                              | What changed                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Platform](../../../../liveworkspace/docs/specs/001-platform-scope/platform.md)            | livesites joins the list of apps, seven now                                                                                                                                                  |
| [Architecture](../../../../liveworkspace/docs/specs/002-architecture/architecture.md)      | The seventh app's port block; [Integrating an app](../../../../liveworkspace/docs/specs/002-architecture/integrating-an-app.md) says how                                                     |
| [Sign-in](../../../../liveworkspace/docs/specs/003-accounts/sign-in.md#registering-an-app) | Its local client; its API in `RESOURCES`; the "one account signs you in to ..." line names it                                                                                                |
| [Index](../../../../liveworkspace/docs/specs/004-index/one-explorer.md)                    | `livesites` in the index's apps, its kind `site`, its hero kinds and its **Columns** backdrop; the third [items rebuild](../../../../liveworkspace/docs/specs/004-index/blueprints/items.md) |
| [Media](../../../../liveworkspace/docs/specs/006-media/media.md)                           | livesites among the apps that upload images                                                                                                                                                  |
| [Telemetry](../../../../liveworkspace/docs/specs/008-telemetry/telemetry.md#adding-an-app) | Its vocabulary, key and dashboard, started from livedesign's                                                                                                                                 |
| [Status](../../../../liveworkspace/docs/specs/009-status/status.md)                        | Its group, last on the page                                                                                                                                                                  |
| [Site switcher](../../../../liveworkspace/docs/specs/010-site/site-switcher.md)            | One row: its name, URL, pitch and colours; [the site](../../../../liveworkspace/docs/specs/010-site/site.md) gains its front-door section                                                    |
| [Community](../../../../liveworkspace/docs/specs/007-community/community.md#adding-an-app) | `livesites.app` in `COMMUNITY_APPS` with its categories (below)                                                                                                                              |
| [Drive](../../../../liveworkspace/docs/specs/005-drive/drive.md)                           | A Site as a `.livesites` file (`application/vnd.livesites+json`, its `livesites.site` envelope)                                                                                              |
| [Data export](../../../../liveworkspace/docs/specs/003-accounts/data-export.md)            | A `livesites/` folder in the zip                                                                                                                                                             |
| [Help centre](../../../../liveworkspace/docs/specs/017-help/help-centre.md)                | Its own help scope (below)                                                                                                                                                                   |

## Where livesites is listed

Thomas, 2026-12-30: "The only places that we should be hiding it right now is in the headers, app switches, and also the
footer. So it should everywhere else should be comparable with other apps." The rule and its one switch are in
[Hidden in some places](../../../../liveworkspace/docs/specs/002-architecture/integrating-an-app.md#hidden-in-some-places).
It holds on staging and in production; a local stack hides nothing.

"Listed now" is a list that held livesites back on staging and in production until this change. "Already" listed it.

### Hidden, for now

| Place                                       | File                                                                    | What changed       |
| ------------------------------------------- | ----------------------------------------------------------------------- | ------------------ |
| Every site's app switcher, its phone card   | `packages/ui/src/SiteSwitcher.tsx` (`switcher`)                         | Asks for its place |
| The Explorer's and Community's header logo  | `liveworkspace/apps/site/components/AppPageHeader.tsx` (`header`)       | Asks for its place |
| liveworkspace.app's footer, Our Apps        | `liveworkspace/apps/site/components/Footer.tsx` (`footer`)              | Asks for its place |
| The help centre's footer, Help for Each App | `liveworkspace/apps/help/editions/all/components/Footer.tsx` (`footer`) | Asks for its place |

The products' own headers and footers (`packages/ui` `SiteHeader`, `SiteFooter`, `ProductNav`), liveworkspace.app's
header menus and the help centre's headers name no app but their own, besides the switcher.

### Shown

| Place                                                 | File                                                                                                     | What changed                                 |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Front door: The Apps, the hub, the promises           | `liveworkspace/apps/site/components/landing/`                                                            | Listed now                                   |
| Compare, Goodbye, Licences, Build with AI, tool pages | `apps/site/app/compare`, `app/goodbye`, `app/licences`, `lib/ai.ts`, `components/tool-page/PopupArt.tsx` | Listed now                                   |
| Build with CLI: One sign-in                           | `apps/site/app/cli/page.tsx`                                                                             | Named now                                    |
| Pricing, sign-in pitch                                | `components/subscription/PricingFreeFeatures.tsx`, `components/account/Pitch.tsx`                        | Listed now                                   |
| Privacy and terms                                     | `components/LegalPage.tsx`                                                                               | Listed now                                   |
| Blog: chips, filter page, share card, sitemap         | `lib/blog/index.ts`                                                                                      | Listed now                                   |
| Status: its group, speed, incidents                   | `liveworkspace/packages/status/src/services.ts`, `components/status/`                                    | Listed now, with Published sites             |
| Telemetry: app picker, All Apps                       | `packages/telemetry/src/apps.ts`, `app/telemetry/`                                                       | Already; its logo in the picker is new       |
| Help centre: Pick an App, the search's app switch     | `liveworkspace/packages/help-site/src/components/`                                                       | Listed now, with its guide count             |
| Help centre: the Link and team Library figures        | `packages/help-site/src/art/illustrations/`                                                              | Drawn now                                    |
| Explorer: Which apps, the header's app filter         | `packages/explorer/src/explorer/HeaderScopePanel.tsx`                                                    | Already, for every view and search           |
| Explorer: hero, New, search, Opens In, Library        | `packages/explorer/src/`, `apps/site/lib/explorer/`                                                      | Listed now                                   |
| Explorer: Recent, Shared, Trash, Archive              | `packages/explorer/src/data/viewLists.ts`                                                                | Already: Which apps and Opens In narrow each |
| Connect File, Create Beside, the Link screen          | `packages/workbench/src/components/connect/`, `palette/element-resources.tsx`                            | Listed now (the Link screen already)         |
| Start a Project kits                                  | `components/kits/`, `liveworkspace/apps/index/src/kits.ts`                                               | Its parts are offered now                    |
| Welcome: the step bar, Start, the assistant picture   | `components/welcome/`                                                                                    | Listed now; drawn in the picture now         |
| Community: menus, forum, gallery                      | `packages/community/src/apps.ts`                                                                         | Listed now                                   |
| Products' Better Together cards                       | `packages/marketing-site/src/lib/together.ts`                                                            | Listed now                                   |
| Emails: welcome and win-back                          | `liveworkspace/apps/accounts/src/lifecycle-email.ts`                                                     | Listed now ("seven apps")                    |
| Emails: sign-in, data export                          | `apps/accounts/src/email.ts`, `data-export/email.ts`                                                     | Already                                      |
| Settings: apps, the Profile banner                    | `packages/settings-ui/src/`                                                                              | Already; its own banner is new               |
| Notifications (push), Inbox                           | `packages/settings/src/push.ts`, `packages/explorer/src/inbox-apps.ts`                                   | Already                                      |
| Data export, Drive sync, media, subscription          | `apps/export/src/files.ts`, `packages/drive/src/formats.ts`, `packages/media`, `packages/subscription`   | Already                                      |
| API tokens, MCP and its approval page, CLI            | `apps/accounts/src/resources.ts`, `apps/mcp/src/apps.ts`, `apps/cli/src/apps.ts`                         | Already                                      |
| Send to Plan: where a card came from                  | `liveplanner/packages/items/src/sent-from.ts`, `agent-verbs/src/mcp/plan-schema.ts`                      | Accepted now: a site's was dropped           |
| Web extension: apps, links, backdrops, reach          | `liveworkspace/apps/extension/src/`                                                                      | Its backdrop, thread and host are new        |

### Where it can't appear

These lists are of apps with a feature livesites doesn't have. Each is marked, with its reason, in
`packages/sites/src/app-lists-guard.test.ts`, which fails when a list leaves an app out unmarked.

| List                                                        | Why livesites isn't in it                                                  |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| Embed File, a Space's boards and Screen (`LIVE_EMBED_APPS`) | livesites serves no workbench frame, so nothing can show a site live       |
| A knowledgebase's Ask sources, and pages sent to one        | A site has no text door for Ask, and no Send to Knowledge Base             |
| Charts drawing from a plan's sheet                          | A site has no charts                                                       |
| Connected content's sources                                 | Only livesites reads them: a site is where the content goes                |
| App tours                                                   | Its tour isn't cut yet; the front door shows its scene instead             |
| The extension's captures and side panel                     | A capture lands in a plan, page, design, diagram or doc; a site takes none |
| The move from old livediagram data                          | It came before livesites                                                   |

## Registration, by service

1. **Sites.** `packages/sites/src/index.ts`: `SiteId`, `LOCAL_PORTS` (`'livesites.app': 3700`), an `APP_SITES` row
   (pitch "Build and publish websites from your work", accent `#06b6d4`, deep `#155e75`, light `#22d3ee`), `AppName`
   and its `AppItems` (noun **Site**, `apiNoun: 'design'`, the item at `/site/`, Offline in `livesites-offline`).
   `workspace-proxy.ts`: `APP_BARE_HOSTS`. `src/livesites-app.test.ts` holds the row.
2. **Brand.** `packages/brand/src/apps.ts` (`BrandApp`, word `site`) and this product's
   `packages/tailwind-config/theme.css` (see [Brand](#brand)); the logos and icons in `marketing/media` and the apps'
   `icon.svg` come from the brand generator (`corepack pnpm --filter @livesites/live icons:brand`).
3. **Accounts.** `liveworkspace/apps/accounts/src/resources.ts` (production and staging API resources), `clients.ts`,
   `email.ts` (the sign-in email's list of apps), `data-export/email.ts`, `telemetry.ts` and `env.ts`
   (`TELEMETRY_KEY_LIVESITES`), `ai-keys/internal.ts` (an AI key reader), `scripts/local-clients.ts`
   (`local-livesites`, port 3700) and `scripts/map-clients.ts`. A D1 migration, `migrations/0034_livesites.sql`,
   rebuilds the four tables whose CHECK names the apps (`oauth_client_app`, `account_app`, `email_lifecycle`,
   `push_device`), exactly as `0024_liveknowledge.sql` did (`src/livesites-migration.test.ts`).
4. **Index.** `packages/index-client/src/constants.ts` (`APPS`, `KINDS` with `site`, every link level, Editor the
   default) and `beside.ts` (the `site` kind, suggested beside an article), the index Worker's `env.ts`,
   `wrangler.toml` (its origins, its API in `INDEX_AUDIENCES`) and `.dev.vars.example`. A D1 migration,
   `migrations/0045_items_livesites.sql`, rebuilds `items` and the 32 tables that reference it today (made from the
   schema every earlier migration leaves, with `pins`' trigger made again), so `items.app` takes `livesites` and
   `items.kind` takes `site`. `scripts/items-rebuild-check.ts` names it `LATEST_REBUILD_MIGRATION`, the rehearsal CLI
   runs it, and `src/livesites-migration.test.ts` proves it keeps every row, column, foreign key, CHECK, index and
   cascade. **Rehearse it on a copy of production before it deploys** (owner only, below).
5. **Media.** `packages/media/src/apps.ts`, and the media Worker's `env.ts`, `wrangler.toml` and `.dev.vars.example`,
   with `TELEMETRY_KEY_LIVESITES` in `env.ts` and `telemetry.ts`, so the service counts its own crashes under livesites.
6. **Telemetry.** `packages/telemetry/src/apps.ts` (`TELEMETRY_APPS`, `TELEMETRY_APP_ORIGINS`), the telemetry
   Worker's vocabulary (`@livesites/api-schema`) and env, and its dashboard under the site's `/telemetry`
   (`liveworkspace/apps/site/app/telemetry/livesites/`, started from livedesign's).
7. **Settings.** `packages/settings/src/device.ts` (`keysFor('livesites')`), `push.ts`, its catalogue
   (`packages/settings/src/catalogues/livesites.ts`, livedesign's until the editor's settings-site-catalogue test
   writes it again with `UPDATE_SITE_CATALOGUE=1`) and the Settings panel's lists in `packages/settings-ui`.
8. **Status.** `liveworkspace/packages/status`: its group's checks, from `APP_SITES` (the MCP row is the one MCP's).
9. **Drive.** `packages/drive/src/formats.ts` (`APP_FILE_FORMATS.livesites`), and the drive Worker's env
   (`DRIVE_KEY_LIVESITES`, `APP_ORIGIN_LIVESITES`) and `wrangler.toml`.
10. **Community.** `packages/community/src` (`COMMUNITY_APPS`, `COMMUNITY_APP_CATEGORIES['livesites.app']`), the
    Community Worker's env (`COMMUNITY_KEY_LIVESITES`), and the Share dialog's words in `packages/community-ui` (site,
    sites, the home page as the cover).
11. **Data export.** The export Worker's env (`DATA_EXPORT_KEY_LIVESITES`, `APP_ORIGIN_LIVESITES`) and `files.ts` (its
    folder, its extension, the README's lists).
12. **The Explorer and the editors' shared chrome.** `packages/explorer` (the kind's words, the hero's four kinds:
    Website, Landing Page, Portfolio and Blog, the **Columns** backdrop, All Apps' seven tiles three over three with
    the seventh centred), `packages/ui` (the work art's landing page, portfolio and blog pictures),
    `packages/workbench` (the start header's columns band and title mark, Connect File's fan and its Site tile, the
    Sync and Sign In screens' AI line, the Delete Account dialog's list, workbench help from livesites's own scope), `liveworkspace/packages/help-site` (the art's app and sample names).
13. **liveworkspace.app.** `liveworkspace/apps/site`: the front door (its section and window, its place round the
    hub, its Explorer card), the privacy policy and terms (a published site is its owner's public content, and can be
    reported and taken down), the manifest and description, the Explorer's and the Community's colours, its appearance
    key, its welcome and its telemetry dashboard.
14. **Also.** `packages/api-schema` (`TabConnectionApp`), `packages/mcp-kit` (the reserved client names),
    `packages/next-config` (`DEV_ORIGINS`), `packages/subscription` and the subscription Worker
    (`SUBSCRIPTION_KEY_LIVESITES`; Pro will carry custom domains), `packages/feedback` (`FEEDBACK_APPS`),
    `packages/automations` (its word in steps across apps), `packages/workbench/media-models.json` (the editor has
    Remove Background), `liveworkspace/apps/index` (its item word on an automation's refused send), and each product's
    generated OpenAPI schema (the new app and Community category ids).

The **one MCP** (`liveworkspace/apps/mcp`) and the **one CLI** (`liveworkspace/apps/cli`) joined last, with the
launch change: the one MCP binds each app's api Worker, and a binding to a Worker that does not exist yet would have
stopped it deploying while livesites was held ([Launch](#launch)).

### Brand

Prism cyan into teal blue. The ramp is Tailwind's cyan with the 600 one step deeper, so white text passes on it:

| Step | Hex       |     | Step | Hex       |
| ---- | --------- | --- | ---- | --------- |
| 50   | `#ecfeff` |     | 500  | `#06b6d4` |
| 100  | `#cffafe` |     | 600  | `#0e7490` |
| 200  | `#a5f3fc` |     | 700  | `#155e75` |
| 300  | `#67e8f9` |     | 800  | `#164e63` |
| 400  | `#22d3ee` |     | 900  | `#0f4054` |
|      |           |     | 950  | `#083344` |

White on brand-600 is 5.4:1 (4.9:1 on slate-100, 4.8:1 on brand-100) and on brand-700 7.3:1, measured. The lockup's
accent is `#0e7490` on light and `#22d3ee` on dark. The dark (Steel) ramp holds the accent at Steel's saturation and
luminance (white on its 600 6.0:1, its 400 on slate-900 8.0:1); Midnight is the light ramp.
`packages/brand/src/apps.test.ts` keeps `BRAND_APPS.livesites.ramp` and this product's theme equal.

### Community

Categories, in the shape every app's take (`id`: Label), then Something Else: `blog`: Blogs, `business`: Business,
`events`: Events, `landing`: Landing Pages, `portfolio`: Portfolios. The Community files a post under the app's Start
With template categories, so livesites's `packages/templates/src/site/site-catalogue.ts` holds these five, and each
product's generated OpenAPI schema gained the new ids (`blog`, `business`, `landing`, `portfolio`).

### Help centre

livesites is a **help scope** of the one help centre
([One help centre](../../../../liveworkspace/docs/specs/017-help/help-centre.md) "livesites"): its own edition in cyan
(`liveworkspace/apps/help/editions/livesites/`), catalogue (`packages/help-registry/src/catalogue/livesites.ts`) and
reading order, its slice (`packages/help-registry/src/slice/livesites.ts`, read by its editor, CLI and MCP through
`@livesites/help-registry`), its bindings and scope module, and the help centre's eighth static build. Its own
categories are **Your Site** (`site`) and **Publishing** (`publishing`). An article of livedesign's lists livesites,
at the same path, only where it is true of a site editor: the platform's guides (account and data, privacy,
sharing, collaboration, the Explorer, tabs, Ask AI, Automations, the search panel, the CLI and the MCP server) and the
guides about what a site tab has (undo and redo, zoom, Zen mode, Settings). The guides about what the fork cut (the
palette's shapes, arrows and stickers, the pointer modes Eraser, Laser and Spotlight, styling and arranging
elements, wireframe, logo, photo and 3D model pages, Bulk Create, Inspect and prototypes) do not list livesites, and
the Pages, Palette and Selection Modes categories are not in its help; a shared guide with steps only a site has
gives livesites its own wording. See [One help centre](../../../../liveworkspace/docs/specs/017-help/help-centre.md)
"livesites". `livesites.app/help` is answered by the livesites build (the router sends `x-help-app: livesites`); an
address livesites's help does not show answers with a `308` to the page's canonical address.

## Port block 3700 to 3799

In the root AGENTS.md table (`livesites | 3700 onward`). As in every product, the router takes the first port,
**3700**, and the other Next.js apps the next ones (marketing 3701, the editor 3702).

Wrangler's own ports sit outside the 37xx block, one range per product: livesites takes **9387** for the api, and
inspector ports **9831** onward. The MCP has no port of its own: liveworkspace's one MCP will serve it (3013).

## CI

- **A group** in `.github/scripts/ci-plan.mjs`: `livesites`, folder `livesites/`, editor `@livesites/live` (sharded).
  It was `held: true` until the launch change (its suites ran only on its own changes and none of its Workers
  deployed); now it runs, tests, runs its E2E and deploys like every product's.
- **The lists**: `ci-run-all.mjs`, `coverage-report.mjs`, `coverage-floors.json` (livedesign's floors, the fork's own
  at the fork), `cpu-budget-guard.mjs`, `duplicate-guard.mjs` with its baseline (the fork's byte-identical copies of
  livedesign, the one time that list grows), `file-size-baseline.txt` (the fork's copies of files already listed),
  `service-keys-manifest.mjs`, `deploy-group.test.mjs`, `e2e.yml` and `e2e-product.yml`, the pre-commit hook's
  products, `turbo.json` (the global dependencies, the site's and the marketing build's inputs, the naming guard) and
  docs/ci.md's table.

## Deploys

Through CI only, never by hand (docs/ci.md "Deploys"), to the liveworkspace Cloudflare account every `wrangler.toml`
pins, from the launch change on:

- First tier: `livesites-api` (Durable Objects and their migrations).
- Second tier: `livesites-live`, `livesites-marketing`, `livesites-host` (published sites,
  [Hosting](../040-publishing/hosting.md)).
- Third tier: `livesites-router`.
- The one MCP, `liveworkspace-mcp`, deploys in the second tier too, after `livesites-api`, which it binds as
  `LIVESITES_API`.

Staging is `staging.livesites.app`; production is `www.livesites.app`, with the bare domain redirecting to `www.` as
every product's does. Published sites are served from `www.livesites.app/live/<name>` by `livesites-host`, which the router reaches over
its `HOST` binding ([Hosting](../040-publishing/hosting.md)), so the host deploys before the router (it is in the
second tier).

The platform's own Workers deploy with the registration, in the same deploy: accounts and the index apply
`0034_livesites.sql` and `0045_items_livesites.sql` then. Every internal service key (`INDEX_KEY_LIVESITES` and the rest,
`LIVESITES_TELEMETRY_KEY` on the one MCP included) is made by that deploy's service-key top-up and set on every holder
(docs/ci.md "Service keys"); no one types them in. A livesites Worker whose resources are missing (a bucket, a KV id, the
zone) fails its deploy, and the one MCP, which binds `livesites-api`, fails with it, so the owner's resources come
first.

## DNS, domain, secrets and billing (owner only)

None of these can be done by an agent. Merging is the launch (staging deploys from `main` at once), so everything a
livesites Worker needs to deploy comes before it: a Worker whose bucket, KV namespace or zone is missing fails its
deploy, and the one MCP, which binds `livesites-api`, fails with it, holding back every app's MCP on that environment.

### Before merging

- **Rehearse the index rebuild** on production's data:
  `wrangler d1 export liveworkspace-index --remote --output prod.sql` (it only reads), then
  `node scripts/items-rebuild-counts.ts rehearse prod.sql` in `liveworkspace/apps/index`. It prints the time the
  rebuild takes on the real data; one that runs far past 30 seconds is the sign to split it first.
- **Domain:** `livesites.app` as a zone on the liveworkspace account (`851be7d244b76a6557bcbe6c4ded80f5`), so the
  router's custom domains (`livesites.app`, `www.livesites.app`, `staging.livesites.app`) attach. The
  host's `*/*` route comes later, with custom domains (below). Free addresses are paths on the router's host, so no
  wildcard hostname or certificate is needed, on production or staging (Thomas, 2026-12-29). The one MCP takes no address on it: livesites
  came after the fold, so it has no old `mcp.livesites.app` to carry, and every AI tool connects to
  `mcp.liveworkspace.app`.
- **Publishing storage** ([Publishing blueprint](../040-publishing/blueprints/publish-api.md) "Bindings and
  secrets"): the R2 buckets `livesites-sites` and `livesites-sites-staging`; the KV namespaces `livesites-sites` and
  `livesites-sites-staging`, their ids put in place of the placeholders in `apps/api/wrangler.toml` and
  `apps/host/wrangler.toml` (committed on the branch); the Images binding enabled on the account (Cloudflare Images,
  for resized pictures).
- **Email sending** for `livesites.app`: the domain onboarded on the account's Email Service, so the api Worker's
  `EMAIL` binding delivers.
- **Billing:** Durable Object requests and duration, KV and R2 for a seventh product on the account's Workers paid
  plan, and the published sites' traffic.

### After merging

- **Staging first.** The deploy that follows the merge applies `0034_livesites.sql` and `0045_items_livesites.sql` on
  staging, deploys livesites's Workers and the one MCP with `LIVESITES_API`, and its service-key top-up makes every
  internal key livesites's Workers and the platform's hold for it (`INDEX_KEY_LIVESITES` and the rest, and
  `LIVESITES_TELEMETRY_KEY` on the one MCP): no one types those in (docs/ci.md "Service keys").
- **Accounts client**, per environment once that environment's accounts has applied `0034_livesites.sql` (it names
  the app): `register-client.ts` (`--name livesites --app livesites.app`, redirects on `www.livesites.app` and
  `livesites.app`, or `staging.livesites.app`, `--resource https://livesites.app/api`), then the api's pasted secrets
  `ACCOUNTS_URL`, `API_RESOURCE`, `ACCOUNTS_CLIENT_ID` and `ACCOUNTS_CLIENT_SECRET` with
  `corepack pnpm keys install --env staging` (and `production`). All four are set in production as well as staging before
  the app is offered at the MCP's approval page, and checked in each: `wrangler secret list` names them, and
  `/api/auth/sign-in` answers a redirect, not a 404
  ([the steps](../../../../liveworkspace/docs/specs/002-architecture/integrating-an-app.md#before-the-app-is-offered-at-the-approval-page)).
- **Google:** `application/vnd.livesites+json` (`.livesites`) added to the Google Cloud project's Drive UI MIME types,
  and the new domain among the Google sign-in origins.
- **Any third-party keys** the fork carries over, added for the new domain.
- **Forms Turnstile widget** ([Hosting](../040-publishing/hosting.md) "The person check"): the platform's one
  widget, shared with liveworkspace accounts (Thomas, 2026-12-30), with `www.livesites.app` and `staging.livesites.app`
  added to its hostnames (done).
  No custom domain is ever added to it, since every check is made on the app's host, and local development uses
  Cloudflare's test keys, so `localhost` isn't needed. Its site key is in `TURNSTILE_SITE_KEY` in
  `apps/api/wrangler.toml` (top-level and `[env.staging.vars]`), and its secret on the api as
  `TURNSTILE_SECRET_KEY` (`wrangler secret put`, production and staging). Until then every form post is refused.
- **Moderation:** `MODERATION_TOKEN` on the api (`wrangler secret put`, production and staging), and `ABUSE_EMAIL`
  (a var) where reports should arrive.
- **Production**, when staging is right: Deploy Production (docs/ci.md "Deploys"), then the accounts client and
  secrets above for production.
- **Later, when ready:** HSTS preload for `livesites.app`; **Cloudflare for SaaS** for Pro sites' own domains
  ([Custom domains](../040-publishing/custom-domains.md) "Setting it up"): the subscription on the zone, the fallback
  origin `sites.livesites.app` (and `sites-staging.livesites.app`), the API token as `CLOUDFLARE_SAAS_TOKEN`, then one
  change that sets `SAAS_ZONE_ID` and `CUSTOM_DOMAINS = "true"` in `apps/api/wrangler.toml` and adds the host's `*/*`
  route in `apps/host/wrangler.toml`; and, optionally, a new MCP Registry listing (the one MCP's `server.json` is at
  0.2.0, naming sites).

## Launch

One change, the launch (build plan step 12), on the same branch as the rest:

- **The hold lifted**: the `livesites` group in `ci-plan.mjs` has no `held`, so its suites run on every change they
  depend on and its Workers deploy (docs/ci.md).
- **The one MCP folds in `@livesites/mcp`** (`liveworkspace/apps/mcp`: `apps.ts`, `app-workers.ts`, the `LIVESITES_API`
  binding and `LIVESITES_BASE_URL`, production and staging). Its kind is `site`, and its tools, livedesign's fork, are
  named for a site (`create_site` is `create_site`; [One AI connection](../../../../liveworkspace/docs/specs/021-mcp/mcp.md)).
  The consent page ticks it with the other apps, and `LIVESITES_TELEMETRY_KEY` counts its MCP use as livesites's. It
  has no `mcp.livesites.app`: the apps' own MCP addresses exist only to carry connections made before the fold.
- **The one CLI folds in `@livesites/cli`**: the `livesites` command and `liveworkspace site` (`sites`, `website`,
  `websites`), and `find` and `image get` take `site:` refs ([CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md)).
- **The Website Build kit gains a Site** (livesites's `saas` site template, made as a whole site) beside livedesign's Wireframes
  ([Project kits](../../../../liveworkspace/docs/specs/004-index/kits.md)).
- **The help centre**: the livesites note that said the MCP server and the CLI come at launch gave way to livesites in
  their articles' `apps` like every app's, with its own livesites CLI Commands article
  ([One help centre](../../../../liveworkspace/docs/specs/017-help/help-centre.md) "livesites").

The owner's steps [before merging](#before-merging) come first; merging the pull request is what launches livesites.
