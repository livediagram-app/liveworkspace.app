# Router app

A small Cloudflare Worker that fronts the apex domain (`livesites.app`) and routes URL paths to the right underlying app.

- **Workspace:** `apps/router` (`@livesites/router`).
- **Runtime:** Cloudflare Workers.
- **Production hostname:** `livesites.app` and `www.livesites.app`; staging's is `staging.livesites.app`. Each is a custom domain declared in `apps/router/wrangler.toml`, attached by `wrangler deploy` ([Deployment](deployment.md#custom-domain)). Default Workers URL also remains reachable.

## The bare domain

Pages live on `www.livesites.app`. A page load on the bare `livesites.app` (a GET or HEAD, not under `/api` or
`/.well-known`, and not a WebSocket upgrade) answers one `301` to the same path and query on
`https://www.livesites.app`, with `Cache-Control: public, max-age=86400` (`wwwRedirect`,
`@liveworkspace/sites/workspace-proxy`). Everything else answers on the bare domain as before: API calls, the sign-in
callback and live rooms from an older page, a CLI or an MCP client keep working, and no `Authorization` header is
lost to a cross-origin redirect. It is always one hop: `/status` and `/telemetry` go straight to liveworkspace, and a
help path missing its `/help` goes straight to `www.livesites.app/help/…`. Only production's router does it (no
`DEPLOY_ENV`; `wrangler dev` hands a local router its production host), and `www.`, `staging.` and local hosts never
redirect, so there is no loop and neither staging nor local development leads to production.

## Only over HTTPS

Every request over plain HTTP to `livesites.app`, `www.livesites.app` or `staging.livesites.app` answers one redirect to the same
host, path and query over `https://` (`httpsRedirect`, `@liveworkspace/sites/https-redirect`, Work Tracker 1057): `301`
for a `GET` or `HEAD`, `308` for any other method so a `POST` stays a `POST` with its body, with
`Cache-Control: public, max-age=86400`. It covers every path, `/api` included, and a WebSocket upgrade over `ws://`
(a browser refuses one from an HTTPS page anyway). It runs right after the bare domain's redirect, which already sends
a page load on `http://livesites.app` straight to `https://www.livesites.app` in one hop, and before anything is forwarded,
so the page, its cookies and the `Strict-Transport-Security` header only ever arrive encrypted. The scheme is read
from `request.url`, where Cloudflare passes the visitor's; a request whose `CF-Visitor` header says `https` is never
redirected, so a rewritten URL cannot loop. Staging redirects too; a local router never does (`DEPLOY_ENV=local`:
`wrangler dev` hands it its production host), and local, `*.test` and `workers.dev` hosts are never on the list.

## Opening on the Explorer

Right after the bare domain's `301`, the router asks `openExplorerRedirect` (`@liveworkspace/sites/open-explorer`,
[one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#opening-on-the-explorer)): a `GET` of `/` exactly, with no query, as a page navigation from outside the site, that
carries the `lw_open_explorer=1` cookie and `livesites`'s signed-in hint at `1` (`SIGNED_IN_HINT_COOKIE`), answers a `302`
to `/explorer/home` with `Cache-Control: no-store` and `Vary: Cookie`, and marketing is never asked. It is the person's
Automatically Open Explorer setting, mirrored into the cookie by the editor and the Explorer. Every other request,
`/?home`, a link from inside the site and a signed-out visit, routes on as below. A header test, no fetch.

## Routing table

In order; the first match wins.

| Path                                                                                                                                                                                                                                                                      | Forwards to                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/community`, `/community/*`                                                                                                                                                                                                                                              | liveworkspace.app's Community page, address bar unchanged: `routeCommunity` first (the head and sitemap, "The Community on livesites.app" below), then `routeToWorkspace`                                                           |
| `/explorer`, `/explorer/*`, `/explorer.txt`                                                                                                                                                                                                                               | a `302` to the same page on liveworkspace.app, `?from=livesites` added ([below](#the-explorer-on-livesitesapp))                                                                                                                     |
| liveworkspace's pages and their calls (`/sign-in` with `sig`, `/api/workspace/*`, `/api/workbench/*`, `/_liveworkspace/*`, ...)                                                                                                                                           | liveworkspace.app (`routeToWorkspace`; [Signing in](#signing-in-on-livesitesapp))                                                                                                                                                   |
| `/oembed`                                                                                                                                                                                                                                                                 | answered by the router itself: a pasted share link's oEmbed, asking liveworkspace's previews for the link's card (`createOEmbed`, [previews.md](../../../../liveworkspace/docs/specs/006-media/previews.md) "Pasting a share link") |
| previews and a share link's image and card                                                                                                                                                                                                                                | liveworkspace's previews (`routeToPreviews`, [liveworkspace/docs/specs/006-media/previews.md](../../../../liveworkspace/docs/specs/006-media/previews.md))                                                                          |
| `/api/index`, `/api/index/*`                                                                                                                                                                                                                                              | liveworkspace's index (`forwardToIndex`), path and query kept                                                                                                                                                                       |
| the Drive mirror's paths (`isDrivePath`)                                                                                                                                                                                                                                  | liveworkspace's Drive mirror (`forwardToDrive`), cookies dropped                                                                                                                                                                    |
| `/api`, `/api/*`                                                                                                                                                                                                                                                          | api worker (`apps/api`), as-is                                                                                                                                                                                                      |
| `/live/<name>`, `/live/<name>/*` (`<name>` lower-case letters, digits and hyphens, starting and ending with a letter or digit)                                                                                                                                            | the host (`apps/host`), as-is ([below](#published-sites))                                                                                                                                                                           |
| `/live/*` (the live app's `_next` assets, every other `/live/*`)                                                                                                                                                                                                          | live app (`apps/live`), stripped                                                                                                                                                                                                    |
| `/status`, `/status/*`                                                                                                                                                                                                                                                    | `301` to liveworkspace's status page at livesites's group (`statusRedirect`)                                                                                                                                                        |
| `/telemetry`, `/telemetry/*`                                                                                                                                                                                                                                              | `301` to the central dashboard, `?app=livesites.app` (`telemetryRedirect`, liveworkspace/docs/specs/008-telemetry/telemetry.md)                                                                                                     |
| `/help`, `/help/*`                                                                                                                                                                                                                                                        | liveworkspace's help centre (`liveworkspace-help`, with `x-help-app: livesites`), stripped                                                                                                                                          |
| live page routes: `/site/*`, `/auth/*`, `/new`, `/join`, `/sign-in`, `/get-started`, `/embed/*`, `/oauth/*`, `/offline` (a redirect to liveworkspace.app's `/explorer/offline`), `/offline-action` (an Offline action asked by liveworkspace.app's Explorer), `/icon.svg` | live app (`apps/live`), as-is                                                                                                                                                                                                       |
| a help category segment with no `/help` prefix (`/canvas/*`, `/policies/*`, ...)                                                                                                                                                                                          | 308 redirect to `/help/<path>`                                                                                                                                                                                                      |
| everything else                                                                                                                                                                                                                                                           | marketing app (`apps/marketing`); a page's Markdown to a request that prefers `text/markdown`, with `Vary: Accept` on every page ([Markdown for agents](../../../../liveworkspace/docs/specs/010-site/markdown-for-agents.md))      |

The live app serves at **clean URLs**: there's no `/live` prefix in the address bar. Marketing owns every other first segment (`/`, `/alternatives`, `/faq`, the legal pages), and the live app's route segments don't overlap any of them, so the router selects the live app by matching its known first segments (`LIVE_ROUTE_SEGMENTS`, exported from `@livesites/api-schema` so the telemetry dashboard's per-app page-view split, [Page view telemetry](../017-telemetry/page-view-telemetry.md), reads the same list) and forwards those **as-is** (no strip: the live worker's `out/` files are already prefix-free).

The one thing that keeps a `/live` prefix is the live app's bundled **`_next` assets** (its prod `assetPrefix: '/live'`). Both Next static exports want `/_next`, so the live app's assets ride `/live/_next/*` to avoid colliding with marketing's `/_next`. The router **strips** `/live` from those before forwarding (the shared `forward()` helper, as for `/help/*`) so the worker serves them from `out/_next`. Only `assetPrefix` is set, on assets alone; no `basePath` prefixes the pages. A stripped app's own redirect gets its prefix back (`withPrefixedRedirect`), so a trailing-slash redirect inside `/help` stays inside it.

## Published sites

A published site's free address is a path on this host, `/live/<name>` (Thomas, 2026-12-29: "can we not use
subdomains for now and use /live/_sitename_ (unique)"; [Hosting](../040-publishing/hosting.md) "Addresses"). The router
forwards `/live/<name>` and everything under it to the host Worker, path and query kept, over the `HOST` service
binding (`livesites-host`, `livesites-host-staging` on staging; `HOST_ORIGIN`, `http://127.0.0.1:3820`, in the local
env). The host strips the prefix itself, since the same Worker serves custom domains at their root.

- `/live/_check/*` goes to the host too: the person check's page and its two files ([Hosting](../040-publishing/hosting.md)
  "The person check"), on the app's host so the one Turnstile widget never lists a site's domain.
- `<name>` is matched by the name's shape (`FREE_NAME` in `@livesites/api-schema/publish`): lower-case letters,
  digits and hyphens. `/live/_next/*` starts with `_`, which no name can, so the editor's assets still reach the editor.
- It is the product's own step, `ownRoutes` in `createAppRouter`'s config (`@liveworkspace/sites/app-router`): asked
  after the bare domain's `301` and the `https` redirect, before every other route. Its answers pass as the host made
  them: the caching rules below never touch them (the host sets its own caching, `ETag`s and all), and on staging
  they are marked `noindex` like everything else.
- No business logic here: which name is live, its state and its files are the host's to decide.

`/api/*` is forwarded **as-is**, with no prefix stripping: the api worker expects the full `/api/...` path. Marketing sees `/`, `/faq`, etc. as-is.

**Bare help-article paths redirect rather than 404.** A help URL that has lost its `/help` prefix (`/privacy-and-security/data-privacy/`) is unambiguous: every help article lives under one of the registry's category slugs, and none of those segments belongs to marketing. So the router matches the first segment against `HELP_CATEGORY_SEGMENTS` and answers **308** to `/help/<path>`, rather than letting marketing answer 404. Still routing, not logic: a table of segments and a destination.

**Not found.** An address no site has a page for gets that site's own not-found page, never the framework's bare
"404 | This page could not be found.": the site's header and footer around one card (`PageNotFound` in
`@livesites/ui`) titled **Page not found**, "There is no page at this address. It may have moved, or the link may
have a typo.", with a way back to the site's home (marketing: **Go to the Home Page**; the help centre: **Browse Help
Centre** and **Troubleshooting**), then **Help Centre**. It is still a 404, so search
engines drop it. The editor answers an unknown address with its own card instead
([New site route](../007-editor/new-site-route.md) "Unknown addresses").

Two properties keep it safe. `explorer` is absent from the set: `/explorer/*` (a segment the help centre also uses) is redirected to liveworkspace.app's Explorer ahead of every route here ([The Explorer on livesites.app](#the-explorer-on-livesitesapp)). And `index.test.ts` walks the registry's own categories and asserts each one redirects, so a new help category cannot silently stop working.

## Signing in on livesites.app

Signing in and creating an account stay on livesites.app's address: the router serves liveworkspace's
sign-in pages ahead of everything above, through the shared helper
(`routeToWorkspace` and `workspaceRoutes` in `@liveworkspace/sites/workspace-proxy`;
[liveworkspace/docs/specs/003-accounts/accounts.md](../../../../liveworkspace/docs/specs/003-accounts/accounts.md#signing-in-on-the-apps-own-address)):

| Path                                                                   | Forwards to                                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `/sign-in`, `/sign-up`, `/consent` with a signed OAuth request (`sig`) | liveworkspace.app's page, no cookies either way                                |
| `/api/workspace/auth/*`                                                | liveworkspace's accounts API at `/api/auth/*`, with the sign-in's cookies only |
| `/_liveworkspace/*`                                                    | liveworkspace.app's build assets                                               |

Without a signed request, `/sign-in` stays the app's own page (its sign-in hand-off). On the
accounts route the app's own cookies never leave; liveworkspace's cookies land here renamed
`lw_flow.<name>`, on `/api/workspace/auth` alone, for at most 15 minutes, and the hand-off to
liveworkspace.app clears them. The router names the visitor's address in
`X-Liveworkspace-Client-IP`, and proves it sent it with `X-Liveworkspace-Proxy-Secret` (its
`WORKSPACE_PROXY_SECRET` secret, the same value accounts and the index hold; a copy the caller sent is
dropped), so a per-network limit counts the visitor rather than this router. Once signed in, one top-level hop to liveworkspace.app sets its
session (so the other apps sign in without a click) and comes straight back to `/auth/callback`.

## The Explorer on livesites.app

The Explorer lives on liveworkspace.app alone. The router asks liveworkspace's shared helper first (`routeToWorkspace`,
[liveworkspace/docs/specs/004-index/one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#one-explorer-on-liveworkspaceapp)):
every `/explorer`, `/explorer/*` and `/explorer.txt` answers a `302` (`no-store`, no cookies either way) to the same
page on liveworkspace.app with `?from=livesites` added and the query kept, Offline's view included (`explorerRedirect`).
Nothing of the Explorer is forwarded. What livesites keeps Offline shows there from the pointers it sends
([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#offline-on-liveworkspaceapp) "Offline on
liveworkspace.app"); the app keeps its editor's Explorer panel, its `/offline` door and its `/offline-action` page.

| Path                                        | Answer                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| `/explorer`, `/explorer/*`, `/explorer.txt` | a `302` to liveworkspace.app's Explorer, `?from=livesites` added        |
| `/api/workspace/account/*`                  | liveworkspace's account API at `/api/account/*`, with the page's bearer |
| `/_liveworkspace/*`                         | liveworkspace.app's build assets                                        |

`WORKSPACE_ORIGIN` names liveworkspace.app (production's when unset; staging's and `http://localhost:3000` in local
development). A redirect from a forwarded page comes back as an address on livesites.app. Every forwarded request carries
`X-Liveworkspace-Proxy: livesites`, and a router that receives one, or whose origin is its own, answers `508` rather than
forward again. The assets are content-hashed and cached for a year. The live app serves no `/explorer` page; its
links to the Explorer are `/explorer` addresses on this origin, which the redirect takes to liveworkspace.app.

## The Community on livesites.app

`/community` and everything under it is liveworkspace.app's one Community page
([liveworkspace's Community](../../../../liveworkspace/docs/specs/007-community/community.md#one-page-for-every-app)),
served here the way the Explorer is (`@liveworkspace/sites/workspace-proxy` `COMMUNITY_ROUTE`, no cookies forwarded).
Before liveworkspace's other pages the router runs `routeCommunity` (`@liveworkspace/community-site/router`), bound
to livesites (`COMMUNITY_SITE`) and the `COMMUNITY_URL` var: it rewrites the gallery's head to livesites's own, fills a
post's head from the Community service (404 for a missing post; the shell unchanged when the service is unavailable),
and answers `/community/sitemap.xml`; the rest goes through `routeToWorkspace`. `COMMUNITY_URL` is
`http://localhost:3000/api/community` locally, `https://staging.liveworkspace.app/api/community` on staging, and
production's by default ([Community](../025-community/community.md)).

## Implementation

In production the Worker has four **service bindings**, one to each downstream app (`MARKETING`, `LIVE`, `API`, `HELP`). `HELP` is liveworkspace's `liveworkspace-help` Worker (staging `liveworkspace-help-staging`), and the router adds `x-help-app: livesites` so it serves livesites's scope; locally `HELP_ORIGIN` is `http://127.0.0.1:3020`. liveworkspace's services (pages, index, previews, Drive) are reached by origin: `WORKSPACE_ORIGIN`, `INDEX_ORIGIN`, `PREVIEWS_ORIGIN` and `DRIVE_ORIGIN`, each production's when unset (the helpers in `@liveworkspace/sites/workspace-proxy`). `/telemetry` and `/status` are redirects, not bindings. The source is `../packages/sites/src/app-router.ts` (`createAppRouter`, the one router every app runs), bound to livesites in `apps/router/src/index.ts`:

- `route(request, env)` is the routing table above, in order.
- `forward(request, url, binding, origin, stripPrefix?)` resolves each target as _binding if present, else local-dev origin_ (see Local development below), strips the prefix for the assetPrefix and basePath paths (live assets and help) when forwarding to a binding, and answers 503 when it has neither.
- `telemetryRedirect(env)` builds the 301 to `TELEMETRY_DASHBOARD_URL` with `?app=livesites.app`.
- `markNoIndex` stamps `X-Robots-Tag: noindex, nofollow` on staging's responses, leaving a WebSocket upgrade untouched ([Staging environment](staging-environment.md)).
- `withCachePolicy` applies the caching rules (`cache-policy.ts`, [Stale builds](stale-builds.md) "Caching rules") to every response but the api's.

Adding a new top-level route to the live app means adding its first segment to `LIVE_ROUTE_SEGMENTS` (in `packages/api-schema/src/page-views.ts`), or the router will send it to marketing.

The router does **not** count page views. It can't see client-side navigations inside the Next apps, and can't read the per-browser telemetry opt-out, so each frontend reports its own ([Page view telemetry](../017-telemetry/page-view-telemetry.md)).

Service bindings target deployed Workers. The downstream apps deploy as their own units; the router stitches them together.

liveworkspace's Workers are reached over six more service bindings, one per Worker the router forwards to:
`WORKSPACE_SITE` (`liveworkspace-site`: the Explorer, the Community page, the sign-in pages, `/_liveworkspace`),
`WORKSPACE_ACCOUNTS` (`liveworkspace-accounts`: `/api/workspace/auth`, `/api/workspace/account`, `/api/workbench`),
`WORKSPACE_INDEX` (`liveworkspace-index`), `WORKSPACE_DRIVE` (`liveworkspace-drive`), `WORKSPACE_MEDIA`
(`liveworkspace-media`: previews, the share doors and `/oembed`'s card) and `WORKSPACE_COMMUNITY`
(`liveworkspace-community`: the Community page's head and sitemap), each `-staging` under `[env.staging]`. A fetch to
another Worker's public route can stall (2026-11-13, 2026-11-15); a binding doesn't take that path. The request is the
one the public route would get (URL, host, headers and body), and the 30 s deadline holds. Each target resolves as
_binding if present, else proxy to the origin_ (`viaBinding` in `@liveworkspace/sites/workspace-proxy`), so local
runs and forks keep the origins (liveworkspace/docs/specs/002-architecture/architecture.md "On an app's address").

## Local development

The router **also runs locally**, so `pnpm dev` gives you the production URL shape on one port: `http://localhost:3700` serves marketing at `/`, the editor at `/new` etc., `/help`, `/community` and `/api` (and `/telemetry` redirects to the central dashboard, the local liveworkspace site at `http://localhost:3000/telemetry`), with no per-app port to remember. Each app still runs on its own port underneath and stays directly reachable:

| App       | Local URL                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------- |
| router    | `http://localhost:3700/`: everything, stitched like production                                    |
| marketing | `http://localhost:3701/`                                                                          |
| live      | `http://localhost:3702/new`, `/explorer/recent`, ... (clean routes)                               |
| help      | `http://127.0.0.1:3020/help` (liveworkspace/apps/help, `HELP_SCOPE=livesites`; basePath baked in) |
| api       | `http://localhost:9387/api/...` (wrangler dev)                                                    |
| host      | `http://127.0.0.1:3820`, reached at `http://localhost:3700/live/<name>` (published sites)         |

**How local mode works.** Service bindings only exist between deployed Workers, so the router's `wrangler.toml` carries an `[env.local]` environment that defines no service bindings and instead sets `<APP>_ORIGIN` vars (`http://127.0.0.1:<port>` for each downstream app, and the host on `:3820` as `HOST_ORIGIN`, the local liveworkspace services: the site on `:3000`, the index on `:8793`, previews on `:8792`, Drive on `:3011`). The worker resolves each target as _binding if present, else proxy to the origin_; `pnpm --filter @livesites/router dev` runs `wrangler dev --env local --port 3700`, and the root `pnpm dev` includes it. An origin that isn't running (a local stack started without that server) answers `502` (`no-store`), naming the origin, through `@liveworkspace/sites/workspace-proxy` `forwardOr502`, rather than a bare `500` "Network connection lost"; the index, Drive, liveworkspace and previews forwards answer the same way.

Origin mode forwards **as-is, never stripped**: unlike the deployed static-asset workers (which hold prefix-free `out/` files), the local Next dev servers serve their own prefixes themselves: `basePath` for help, and the live app's `/live` assetPrefix, which applies **in dev too** (Next's dev server serves both the prefixed and unprefixed asset paths) precisely so the local router can tell live's `/live/_next/*` apart from marketing's `/_next/*` the same way production does.

The routing decisions stay identical in both modes; only the transport (binding vs origin proxy) and the stripping differ. The router remains optional: visiting each app's own port directly still works.

## Routing infrastructure, not logic

The router is **routing infrastructure**, not application logic, holding no data and running no business rules. That separation is non-negotiable: if you find yourself adding business logic to the router, stop, the logic belongs in a service the router forwards to (marketing, live, help, api, or liveworkspace's).

Two response rules sit with the routing because every site passes through it, and they are HTTP
policy rather than business rules: on staging every response is marked `X-Robots-Tag: noindex,
nofollow` ([Staging environment](./staging-environment.md)), and every site's response follows the
caching rules (`../packages/sites/src/cache-policy.ts`: pages `no-store`, build assets immutable, a missing asset a
plain-text 404; [Stale builds](./stale-builds.md) "Caching rules"). The api's responses are left as
the api sets them.
