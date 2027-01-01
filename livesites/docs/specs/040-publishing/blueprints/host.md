# Blueprint: the host Worker (`apps/host`)

Derived from [Hosting](../hosting.md) and [Abuse](../abuse.md) "Reporting a site". `livesites/apps/host`,
`@livesites/host`, Worker `livesites-host` (staging `livesites-host-staging`).

## Modules

| File                   | Does                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`         | The fetch handler: free address or custom domain, method gate, lookup, dispatch                                                                                           |
| `src/hostname.ts`      | `addressOf(request, env)`: a free address (`APP_HOST` and `/live/<name>`, its internal key and the request with the prefix off) or a custom domain's lower-cased hostname |
| `src/rewrite.ts`       | `underPrefix(response, prefix)`: root paths in HTML, CSS and `Location` given the free address's `/live/<name>`                                                           |
| `src/lookup.ts`        | `lookupHost`, `lookupSite`: KV reads behind a 30 s in-memory cache                                                                                                        |
| `src/examples.ts`      | `isExampleSite`, `serveExample`: the three example sites, from `generated/<name>.txt` (`PackedSite` as JSON), imported on first use                                       |
| `src/paths.ts`         | `resolvePath(pathname)`: a build file, a picture, a font, the report path, a redirect or `bad`                                                                            |
| `src/serve.ts`         | R2 to response: content type, ETag, 304, HEAD, cache headers, edge cache                                                                                                  |
| `src/media.ts`         | `/_media/<sha>[/<width>\|/icon\|/card]` (the Images binding when bound) and `/_fonts/<sha>.woff2`                                                                         |
| `src/headers.ts`       | `securityHeaders(site, free)`: CSP, HSTS on custom domains only, and the rest                                                                                             |
| `src/pages.ts`         | No Site Here, Not Published, Not Available, Report This Site, Thanks, and their `/_host/host.css`                                                                         |
| `src/report.ts`        | Reads the report form's `POST` and forwards it to the api                                                                                                                 |
| `src/api.ts`           | `getFromApi`; `postToApi`: a post to the livesites api with the visitor's address, by the binding or `API_ORIGIN`                                                         |
| `src/host-files.ts`    | `readHostFile`: a build's `_host/<name>.json`, never served                                                                                                               |
| `src/form-post.ts`     | What both forms' posts share: the capped body, the answer, the return path, the honeypot and time trap, and `toCheck`                                                     |
| `src/forms.ts`         | `POST /_form/<code>`: the build's forms, honeypot, time trap, then a kept check; `deliverForm` checks the token and passes the answers to liveplanner                     |
| `src/contact.ts`       | `POST /_contact/<section id>`: the same for a Contact form; `deliverContact` passes the answers and token to the api                                                      |
| `src/challenge.ts`     | The check page and its expired page, their policy and script, `siteKeyOf`, `checkFormToken`                                                                               |
| `src/check.ts`         | `keepCheck` (KV `check:<id>`, 10 minutes, per-network limit), `readKept`, `rewriteKept`, `markSent`, `backIsTheSites`                                                     |
| `src/check-answer.ts`  | `answerCheck`: the page, its files and its posts (the key cookie, deliver, Try Again, the failed page)                                                                    |
| `src/failed-page.ts`   | `failedPage` (pure) and `FailCode`, which failures offer Try Again or a change                                                                                            |
| `src/fields.ts`        | `fieldsOf`, `rowsOf`: the answers under their questions' words, from `_host/contact.json` and `_host/forms.json`                                                          |
| `src/give-back.ts`     | `giveBack`: the failed page at the site's own address, nothing stored                                                                                                     |
| `src/site-file.ts`     | `/_file/<code>[/still]`: asks the api what a file's site link opens, and answers its name or picture                                                                      |
| `src/visit.ts`         | `visitOf`: whether a served page is a view and a visit, and the referring website's name ([Site dashboard](site-dashboard.md))                                            |
| `src/bots.ts`          | `isBot`: known bots and link previewers by user agent                                                                                                                     |
| `src/count.ts`         | `noteVisit`: views gathered for 10 s, then sent over `COUNTS`                                                                                                             |
| `src/content-types.ts` | Extension to content type                                                                                                                                                 |

## Bindings

`COUNTS` (service binding to `livesites-api`'s named entrypoint `SiteCounts`, optional: without it nothing is counted),
`SITES_BUCKET` (R2, read), `SITES_KV` (KV, read; the host writes only `check:<id>`, the person check's kept answers,
with a 600 s TTL), `CHECK_RATE_LIMITER` (ratelimit, namespace `1010`, 5 / 60 s per network, optional), `IMAGES` (Images, optional), `API` (service binding to
`livesites-api`, optional; `API_ORIGIN` the fallback URL), vars `SITES_DOMAIN` (free addresses' internal keys),
`APP_HOST` (`www.livesites.app`, staging `staging.livesites.app`: the host free addresses are paths on), `APP_ORIGIN`
(dev only, `http://localhost:3700`: where the check page is; unset, `https://<APP_HOST>`), `LOCAL_HOSTS` (dev only:
any host is the app's).
Routes: none while the api's `CUSTOM_DOMAINS` is `"false"`; with it `"true"`, production's `*/*` on the `livesites.app`
zone (custom hostnames through Cloudflare for SaaS), both in one change (`custom-domains-route-guard.test.ts`). Staging never
has one. Free addresses arrive from the router's `HOST` binding. `workers_dev = false`.

## Rules

- Only `GET` and `HEAD`, and `POST` on `/.well-known/report`, `/_form/<code>`, `/_contact/<section id>` and
  `/live/_check/<id>`; otherwise `405`.
- `/live/_check/<id>` (id `[A-Za-z0-9_-]{22}`), `/live/_check/host.css` and `/live/_check/check.js` are answered only
  on `APP_HOST` (any host with `LOCAL_HOSTS` on), before any site lookup; on a custom domain they are the site's own
  paths. A form post with no token is kept and answered `303` to `<APP_ORIGIN>/live/_check/<id>`; the check page's
  post reads the entry, checks the site is live and the kept return address's host maps to the same site in KV,
  delivers with the entry's `send` id, overwrites the entry without its answers (`sent: true`) and answers `303` to it
  at `#form-sent-<id>`. A failure answers the failed page with the failure's status and leaves the entry as it was.
- `GET /live/_check/<id>?k=<key>` answers `303` to the address without `k`, setting `ls_check`. A post with `_try` is Try
  Again: with the cookie, its `e.<field>` values are written into the entry (same `until`; KV's expiry at least 60 s),
  then `303` to the check page. `_l` and `_v` pairs carry what was shown, read only when the entry is gone and `Origin`
  is the app's.
- Timeouts: the api's contact door 40 s, its challenge door 15 s, liveplanner 20 s. Bodies: 64 KB sent on, 512 KB read.
- A page file's `frames` metadata becomes its `frame-src` (`withFrames`): each origin that is well formed and in the site
  record's `frameOrigins`, none on a free address.
- On a custom domain the CSP's `form-action` is `'self' <APP_ORIGIN>`.
- A free address: Host equal to `APP_HOST` (any host with `LOCAL_HOSTS` on) and a path `parseFreeAddressPath` reads
  (`/live/<name>[/...]`, the name by `FREE_NAME`). `/live/<name>` alone is a `301` to `/live/<name>/`, query kept.
  The request is handled with `/live/<name>` off its path and off a same-host `Referer` (a `Referer` on another path
  is dropped), and its answer goes through `underPrefix`. Every other request is a custom domain at its root.
- `underPrefix` prefixes a value that starts with `/` and not `//`: in `text/html` through `HTMLRewriter` (`href`,
  `src`, `action`, `formaction`, `poster`, `data`, `xlink:href`, `data-docs-search`, `data-docs-root`, `data-ask`; `srcset` and
  `imagesrcset` per candidate; `url()` in `style` attributes and `<style>` text), in `text/css` every `url()`, and a
  root-path `Location`. A body it changes drops `Content-Length`; a `304`, a `HEAD` and any other type pass as they
  are.
- The name-moved redirect on a free address is `301` to `/live/<new><rest>`, query kept, built whole (never through
  `underPrefix`).
- Edge cache key: `https://cache.livesites.invalid/<siteId>/<buildId>/<path>` for build files (a build's files never
  change), `https://cache.livesites.invalid/<siteId>/media/<sha>/<width>.<format>` for pictures; `caches.default`, written with
  `waitUntil`. The visitor's response keeps the HTML's `max-age=0, must-revalidate`; the cached copy is stored with
  `s-maxage=31536000`.
- `ETag` is the file's build hash for HTML (from R2 `customMetadata.hash`), the R2 `etag` otherwise; a picture's is its sha and variant.
- A KV miss for `host:` is cached as a miss for 30 s too, so a scan of random names costs one read per name per isolate
  per 30 s.
- A picture is served only at the widths a build names (480, 768, 1080, 1440, 1920) or its own; any other is a 404,
  so nobody can make the host resize to arbitrary sizes. AVIF, else WebP, by `Accept` (`Vary: Accept`); SVG and GIF
  as they are; a picture Images can't read is served as uploaded.
- `/_file/<code>[/still][?tab=]` (code `[A-Za-z0-9_-]{1,128}`, tab `[A-Za-z0-9_.:-]{1,128}`): on a live site,
  `GET /api/site-file/<siteId>/<code>[/still][?tab=]`. The name is passed on as `{ name }` or `{ gone: true }`, `no-store`;
  the still only when its type is an image's, `public, max-age=30`, under a policy of its own. Anything else is `404`, or
  `503` when the api gave no answer. `site-file.test.ts`.
- The report path answers on every address whatever the site's state, so a taken-down site can still be reported.
- The report form posts `reason`, `note`, `email` and a hidden `host`; the host adds nothing else and forwards it as
  JSON to `POST /api/site-reports` with the visitor's `CF-Connecting-IP`, then answers the Thanks page (`303` to
  `/.well-known/report?sent=1`).

## Example sites

- `wrangler.toml`'s `[build]` runs `scripts/build-example-sites.ts` before every `wrangler dev`, dry run and deploy: each
  name's `packExampleSite` (`@livesites/example-sites/pack`) is written to `generated/<name>.txt` (gitignored).
- Wrangler uploads a `.txt` as a module of its own. `examples.ts` imports one dynamically, parses it once per isolate and
  keeps it; a failed load is forgotten, so the next request tries again.
- `handle` asks `isExampleSite(name)` after the slash redirect and before `answerSite`, so no lookup runs for one.
- `EXAMPLE_SITE_NAMES` and `PackedSite` are in `@livesites/api-schema/publish`; `RESERVED_NAMES` reads the same list.

## Local development

Port **3820**, inspector 9839; the host's `wrangler dev --persist-to ../api/.wrangler/state` reads the api's own local
state (the api's `wrangler dev` keeps its default `.wrangler/state`), so they share the local bucket and namespace. `.dev.vars.example` sets `LOCAL_HOSTS=true`, `API_ORIGIN=http://localhost:9387` and `APP_ORIGIN=http://localhost:3700`.
Sites are browsed through the router, `http://localhost:3700/live/<name>`, which forwards to `HOST_ORIGIN`.

## Tests

`examples.test.ts` asks for every page of the three example sites and every link, sheet, picture and font on each, with
bindings that throw when read. Its modules are built as they are imported (`vitest.config.ts`).

`index.test.ts` drives the handler end to end with in-memory R2 and KV fakes (`src/testing.ts`): paths, types, 304,
HEAD, cache headers, the 404 page, every state, redirects, pictures and the Images binding, fonts, the report form and
its forwarding, free addresses under `/live/<name>` (the slash redirect, the name-moved redirect, the primary
redirect, the stripped Referer, the rewritten pages, CSS and redirects, no HSTS), and custom domains at the root.
`failed-send.test.ts` drives every failure for both kinds of form at both kinds of address, who is shown the answers,
hostile and very long ones, and trying again. `check.test.ts` drives the person check: keeping a check (id, TTL, rate limit), the check page (copy, policy,
escaping), sent once, expiry, the return address (custom domain, free address, another site's or an unknown host
refused) and delivery for both kinds. `rewrite.test.ts` drives `underPrefix` with a stand-in `HTMLRewriter` (`src/testing.ts`).
