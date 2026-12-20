# Blueprint: publishing in the api (`apps/api`)

Derived from [Publishing](../publishing.md), [Custom domains](../custom-domains.md) and [Abuse](../abuse.md).

## Where things live

| Thing                                                    | Where                                                                                                                                                                                          |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A site's builds and history                              | The design's Durable Object SQLite, tables `publish_builds`, `publish_pictures`, `publish_meta`, versioned by `_publish_schema` (`src/publish/publish-schema.ts`), apart from `_design_schema` |
| Names, domains, live pointers, reports, holds, takedowns | The `SiteRegistry` Durable Object (one instance, `idFromName('registry')`), SQLite, `src/publish/site-registry.ts`                                                                             |
| What the host reads                                      | KV namespace `SITES_KV`: `host:<hostname>` and `site:<siteId>`; only `SiteRegistry` writes it                                                                                                  |
| Built files, pictures                                    | R2 bucket `SITES_BUCKET`: `sites/<siteId>/<buildId>/<path>`, `sites/<siteId>/media/<sha>`                                                                                                      |
| Fonts                                                    | `SITES_BUCKET`: `fonts/<sha>.woff2`                                                                                                                                                            |

No D1 database: the api still has none (root AGENTS.md); the registry's uniqueness comes from its single instance
and its SQLite primary keys.

### `SiteRegistry` tables

- `names (name TEXT PRIMARY KEY, site_id TEXT NOT NULL, state TEXT NOT NULL CHECK (state IN ('active','held')), held_until INTEGER, redirect_to TEXT)`:
  an active name, or one held for 30 days after Change Address or Unpublish.
- `domains (hostname TEXT PRIMARY KEY, site_id TEXT NOT NULL UNIQUE, cf_id TEXT, status TEXT NOT NULL, detail TEXT, checked_at INTEGER)`.
- `sites (site_id TEXT PRIMARY KEY, owner TEXT NOT NULL, state TEXT NOT NULL, build_id TEXT, name TEXT, primary_host TEXT, free INTEGER NOT NULL, show_badge INTEGER NOT NULL, updated_at INTEGER NOT NULL, unpublished_at INTEGER)`.
- `reports (id TEXT PRIMARY KEY, site_id TEXT NOT NULL, reason TEXT NOT NULL, note TEXT, email TEXT, network TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (site_id, network))`.
- `moderation (id INTEGER PRIMARY KEY, site_id TEXT NOT NULL, action TEXT NOT NULL, reason TEXT, by TEXT NOT NULL, at INTEGER NOT NULL)`.

KV values: `host:<h>` is `{"siteId":"…"}` or `{"redirect":"<name>.<SITES_DOMAIN>"}`; `site:<id>` is
`{"state":"live"|"unpublished"|"suspended"|"taken-down","buildId":"…","primary":"<host>","hsts":"free"|"custom","badge":true,"frameOrigins":[…]}`.

### Design Durable Object tables

- `publish_builds (id TEXT PRIMARY KEY, at INTEGER NOT NULL, by TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('publish','rollback')), of_build TEXT, pages INTEGER NOT NULL, bytes INTEGER NOT NULL, manifest TEXT NOT NULL, kept INTEGER NOT NULL)`.
- `publish_pictures (image_id TEXT PRIMARY KEY, sha TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, content_type TEXT NOT NULL, bytes INTEGER NOT NULL)`.
- `publish_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`: `live_build`, `hour_window` (the per-site hourly count).

A build id is `b_` and 20 base32 characters from `crypto.getRandomValues`.

## Doors

All under `/api/designs/<id>/publish`, answered inside the design's Durable Object after the grant
(`src/routes/publish-routes.ts`). JSON in and out; DTOs in `@livesite/api-schema` (`publish.ts`).

| Method and path                  | Needs         | Body           | Answers                                                                        |
| -------------------------------- | ------------- | -------------- | ------------------------------------------------------------------------------ |
| `GET  .../publish`               | participate   |                | `PublishStatus`                                                                |
| `POST .../publish`               | edit, account | `{ name? }`    | `PublishResult`, or NDJSON `PublishEvent`s with `Accept: application/x-ndjson` |
| `POST .../publish/rollback`      | edit, account | `{ buildId }`  | `PublishStatus`                                                                |
| `POST .../publish/unpublish`     | manage        |                | `PublishStatus`                                                                |
| `GET  .../publish/address?name=` | edit          |                | `{ name, ok, reason? }`                                                        |
| `PUT  .../publish/address`       | manage        | `{ name }`     | `PublishStatus`                                                                |
| `POST .../publish/domain`        | manage, Pro   | `{ hostname }` | `PublishStatus`                                                                |
| `POST .../publish/domain/check`  | participate   |                | `PublishStatus` (asks Cloudflare, 10 s floor)                                  |
| `DELETE .../publish/domain`      | manage        |                | `PublishStatus`                                                                |

- **participate**: `gateParticipate`. **edit**: `gateEdit`. **account**: `ctx.verifiedUserId` (a guest is
  `403 sign_in_required`). **manage**: edit, an account, and a grant with no share code (the owner, or a team member
  through the team).
- `PublishStatus`: `{ state, address, liveBuild, changes, history, domain, customDomains, can, suggestion, hold }`.
  `changes` is null before a first publish. `customDomains` is `{ available, included }`: `available` false when
  `CUSTOM_DOMAINS` is off; `included` from the owner's entitlement (`customDomains`), null with Pro off (included).
- `PublishEvent`: `{ type: 'step', step: 'snapshot'|'build'|'check'|'pictures'|'upload'|'live', detail }`, then
  one `{ type: 'done', result }` or `{ type: 'failed', error, problems? }`.

### Errors

| Status | `error`                   | When                                                                            |
| ------ | ------------------------- | ------------------------------------------------------------------------------- |
| 400    | `name_invalid`            | With `reason`: `length`, `characters`, `edges`, `punycode`, `reserved`, `brand` |
| 400    | `domain_invalid`          | With `reason`: `format`, `apex`, `ours`                                         |
| 403    | `sign_in_required`        | A guest                                                                         |
| 403    | `forbidden`               | Not the level the door needs                                                    |
| 403    | `custom_domain_needs_pro` | The owner's tier has no `customDomains`, with `owner`                           |
| 403    | `taken_down`              | A taken-down site's publish                                                     |
| 404    | `not_found`               | No such site, build, or custom domains off                                      |
| 409    | `name_taken`              | Another site holds the name                                                     |
| 409    | `domain_taken`            | Another site holds the domain                                                   |
| 409    | `not_published`           | A domain or rollback before any publish                                         |
| 409    | `publish_running`         | A publish of the site is under way                                              |
| 409    | `not_a_site`              | The design has no site tab                                                      |
| 422    | `checks_failed`           | With `problems`                                                                 |
| 429    | `publish_limited`         | With `retryAfter` seconds                                                       |
| 502    | `cloudflare_failed`       | Cloudflare refused or was unreachable, with `detail`                            |
| 503    | `publishing_off`          | `SITES_BUCKET` or `SITES_KV` is not bound                                       |

## The publish, step by step

1. Refuse unless bound, permitted, not running (an in-memory flag on the Durable Object, which runs one request's
   critical section at a time with `blockConcurrencyWhile` around the go-live write), within the limits
   (`PUBLISH_RATE_LIMITER` per account, 10 a minute; the site's 60 an hour in `publish_meta`).
2. Read the tabs; `siteOfTabs` finds the site tab's `Site` (a design with no site tab is `409 not_a_site`).
3. Pictures: for each `imageId` used, `publish_pictures` or, the first time, the media service's `get` and `bytes`,
   hashed and written to `sites/<siteId>/media/<sha>` (`httpMetadata.contentType`). Fonts: `ensureFonts` reads the
   Google Fonts CSS for the Theme's faces with a WOFF2-capable user agent, keeps the `latin` and `latin-ext` faces,
   writes each `fonts/<sha>.woff2` once (a `head` first).
4. `buildSite`; any blocking problem answers `422 checks_failed`.
5. Upload every file to `sites/<siteId>/<buildId>/<path>` (`Promise.all` in batches of 8), with its content type and
   `Cache-Control` in `httpMetadata`.
6. `registry.goLive({ siteId, buildId, owner, name, … })`: refuses a taken-down site; claims the name on a first
   publish; writes `site:<siteId>` (and `host:<name>.<SITES_DOMAIN>` on a claim). Only after it answers is the build
   recorded as live in `publish_builds` and `publish_meta.live_build`.
7. Prune: builds past the newest 10 lose their files (`list` by prefix, `delete` in batches of 1000), `kept = 0`.
8. Answer, and record telemetry `Publish·Published·Site`.

Roll Back is steps 1 and 6 with the chosen build's id; Unpublish is `registry.unpublish(siteId)`.

## Custom domains

`src/publish/cloudflare-saas.ts`: `createCustomHostname`, `getCustomHostname`, `refreshCustomHostname` (a `PATCH`
with the same `ssl`), `deleteCustomHostname`, against
`https://api.cloudflare.com/client/v4/zones/${SAAS_ZONE_ID}/custom_hostnames` with `Bearer CLOUDFLARE_SAAS_TOKEN`.
Created with `{ hostname, ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } } }`.
`domainStateOf(result)` maps to `waiting_dns`, `issuing`, `live`, `dns_error`, `certificate_error` with the
sentence. Tests replace `fetch`; nothing calls Cloudflare unless `CUSTOM_DOMAINS` is on with the token and zone set.

## Reports and moderation

- `POST /api/site-reports` (public, `REPORT_RATE_LIMITER` per network: 5 an hour, kept in the registry): form or JSON
  `{ host, reason, note?, email? }`. Always `204` (or a thank-you page for a form post) so it reveals nothing.
- `POST /api/moderation/sites/<siteId>` with `Authorization: Bearer <MODERATION_TOKEN>` and `{ action: 'hold' |
'restore' | 'take-down', reason }`; `GET /api/moderation/reports?since=<ms>` and `GET /api/moderation/sites?host=`.
  Without `MODERATION_TOKEN` the doors answer `404`.
- The automatic hold (3 networks in 24 hours, one serious) runs in the registry when a report is added.

## Constants

`KEEP_BUILDS = 10`, `PUBLISH_PER_HOUR = 60`, `NAME_HOLD_MS = 30 days`, `UNPUBLISHED_RELEASE_MS =
30 days`, `DOMAIN_CHECK_FLOOR_MS = 10_000`, `REPORT_KEEP_MS = 90 days`, `HOLD_NETWORKS = 3`, `HOLD_WINDOW_MS = 24 h`,
`UPLOAD_BATCH = 8`.

## Bindings and secrets

| Name                    | Kind           | Notes                                                              |
| ----------------------- | -------------- | ------------------------------------------------------------------ |
| `SITES_BUCKET`          | R2             | `livesite-sites` (`livesite-sites-staging`); owner creates         |
| `SITES_KV`              | KV             | `livesite-sites` (and staging); owner creates, ids into both tomls |
| `SITE_REGISTRY`         | Durable Object | class `SiteRegistry`, migration tag `v3`                           |
| `PUBLISH_RATE_LIMITER`  | ratelimit      | namespace `1007`, 10 / 60 s                                        |
| `REPORT_RATE_LIMITER`   | ratelimit      | namespace `1008`, 5 / 60 s (the hourly count is the registry's)    |
| `SITES_DOMAIN`          | var            | `livesite.app`, staging `staging.livesite.app`                     |
| `SITES_CNAME_TARGET`    | var            | `sites.livesite.app`, staging `sites-staging.livesite.app`         |
| `CUSTOM_DOMAINS`        | var            | `false` until the owner sets Cloudflare for SaaS up                |
| `SAAS_ZONE_ID`          | var            | the `livesite.app` zone's id                                       |
| `CLOUDFLARE_SAAS_TOKEN` | secret         | owner only, `SSL and Certificates: Edit` on the zone               |
| `MODERATION_TOKEN`      | secret         | owner only                                                         |
| `ABUSE_EMAIL`           | var            | where reports are sent; unset sends none                           |

## Tests

`publish-routes.test.ts` (roles, guests, limits, NDJSON, failures leave live untouched), `site-registry.test.ts`
(atomic claims, holds, redirects, takedown beats publish, KV writes), `cloudflare-saas.test.ts` (state mapping, every
call mocked), `site-reports.test.ts`, `moderation.test.ts`, `publish-pictures.test.ts`, `publish-fonts.test.ts`.
