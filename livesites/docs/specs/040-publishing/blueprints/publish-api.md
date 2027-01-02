# Blueprint: publishing in the api (`apps/api`)

Derived from [Publishing](../publishing.md), [Custom domains](../custom-domains.md) and [Abuse](../abuse.md).

## Where things live

| Thing                                                    | Where                                                                                                                                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A site's builds and history                              | The site's Durable Object SQLite, tables `publish_builds`, `publish_pictures`, `publish_meta`, versioned by `_publish_schema` (`src/publish/publish-schema.ts`), apart from `_site_schema` |
| Names, domains, live pointers, reports, holds, takedowns | The `SiteRegistry` Durable Object (one instance, `idFromName('registry')`), SQLite, `src/publish/site-registry.ts`                                                                         |
| What the host reads                                      | KV namespace `SITES_KV`: `host:<hostname>` and `site:<siteId>`; only `SiteRegistry` writes it                                                                                              |
| Built files, pictures                                    | R2 bucket `SITES_BUCKET`: `sites/<siteId>/<buildId>/<path>`, `sites/<siteId>/media/<sha>`                                                                                                  |
| Fonts                                                    | `SITES_BUCKET`: `fonts/<sha>.woff2`                                                                                                                                                        |

No D1 database: the api still has none (root AGENTS.md); the registry's uniqueness comes from its single instance
and its SQLite primary keys. A site's id is its site's id: one site, one site.

The registry's logic is `src/publish/registry-core.ts` over a small SQL interface, wrapped by the Durable Object
(`site-registry.ts`); every check and write runs synchronously on its SQLite before the first await, so two calls
never interleave inside one, and the KV is written after from what the SQLite says then, again while a `version`
counter moved under it, so the KV always ends on the latest state (a takedown racing a publish ends taken down).

### `SiteRegistry` tables

- `names (name TEXT PRIMARY KEY, site_id TEXT NOT NULL, state TEXT NOT NULL CHECK (state IN ('active','held')), held_until INTEGER, redirect_to TEXT)`:
  an active name, or one held for 30 days after Change Address or Unpublish.
- `domains (hostname TEXT PRIMARY KEY, site_id TEXT NOT NULL UNIQUE, cf_id TEXT, status TEXT NOT NULL, detail TEXT, records TEXT, checked_at INTEGER, added_at INTEGER, verified_at INTEGER)`:
  `records` the DNS records to show, as JSON; `added_at` when the hostname was claimed (a row from before the column
  is stamped when the registry first opens after it, so it gets its 7 days from then), `verified_at` the first time it
  went Live.
- `sites (site_id TEXT PRIMARY KEY, owner TEXT NOT NULL, state TEXT NOT NULL, build_id TEXT, name TEXT, primary_host TEXT, free INTEGER NOT NULL, show_badge INTEGER NOT NULL, frame_origins TEXT, version INTEGER NOT NULL, updated_at INTEGER NOT NULL, unpublished_at INTEGER, trashed_live INTEGER NOT NULL DEFAULT 0)`:
  `trashed_live` is 1 while a site that was live when it was trashed is in the Trash. `files_from` is the earliest the 30
  days of an unpublished site's files count from: null for most, the moment the column was added for every site
  unpublished then, and now at a restore to unpublished. `clearing` is 1 from the claim of its files until they are gone. Columns added after a table
  was made are added by `ensure()` (`ALTER TABLE … ADD COLUMN` when `PRAGMA table_info` lacks them): the registry's own
  SQLite, no D1 migration.
- `reports (id TEXT PRIMARY KEY, site_id TEXT NOT NULL, reason TEXT NOT NULL, note TEXT, email TEXT, network TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (site_id, network))`.
- `moderation (id INTEGER PRIMARY KEY, site_id TEXT NOT NULL, action TEXT NOT NULL, reason TEXT, by TEXT NOT NULL, at INTEGER NOT NULL, kind TEXT, owed INTEGER NOT NULL DEFAULT 0, busy_until INTEGER, had_domain INTEGER NOT NULL DEFAULT 0)`:
  `kind` the report reason it was for, the only part an email says; `owed` 1 until the owner's email has gone;
  `busy_until` a send under way.
- `left_hostnames (cf_id TEXT PRIMARY KEY, site_id TEXT NOT NULL, at INTEGER NOT NULL)`: custom hostnames freed here and
  still to be deleted at Cloudflare.

KV values: `host:<h>` is `{"siteId":"…"}` or `{"redirect":"<name>.<SITES_DOMAIN>"}`; `site:<id>` is
`{"state":"live"|"unpublished"|"suspended"|"taken-down","buildId":"…","primary":"<host>","frameOrigins":[…]}`
(`readSiteRecord` and `readHostRecord` in `@livesites/api-schema/publish` read them on the host's side). A free
address's `<h>`, a redirect's target and a free `primary` are its internal key, `<name>.<SITES_DOMAIN>`
(`freeAddressKey`), never its URL; `names`, `sites.primary_host` and `domains` keep the same keys, so the move of free
addresses to `/live/<name>` (Thomas, 2026-12-29) changed no stored data. A site record has no `hsts` any more: a free
address sets none, a custom domain always the same one ([Hosting](../hosting.md) "Headers").

### Free address URLs

Every free address that becomes a URL goes through `@livesites/api-schema/publish`'s `free-address.ts`, so going back
to subdomains is a change there:

- `freeAddressOrigin(APP_BASE_URL, name)`, `https://www.livesites.app/live/<name>`: the build's `origin` while the
  free address is primary (canonical links, `og:url`, the sitemap, the feeds, `robots.txt`'s sitemap line).
- `freeAddressUrl(APP_BASE_URL, name)`, the same with a trailing slash: `PublishAddress.freeUrl`, and `url` while the
  free address is primary. Emails and the CLI and MCP name this one.
- `nameOfFreeAddressKey(key, SITES_DOMAIN)` turns an internal key back into its name.
- `APP_BASE_URL` is the api's public origin (`hosted-vars.json`; `http://localhost:3700` locally, the router), so the
  free address follows the environment with no var of its own.

### Design Durable Object tables

- `publish_builds (id TEXT PRIMARY KEY, at INTEGER NOT NULL, by TEXT NOT NULL, by_name TEXT, kind TEXT NOT NULL CHECK (kind IN ('publish','rollback')), of_build TEXT, pages INTEGER NOT NULL, bytes INTEGER NOT NULL, manifest TEXT NOT NULL, kept INTEGER NOT NULL, rule TEXT)`:
  `rule` is the rule that made it, by id (absent for a person's): the rules' 20 an hour is a count of these. The manifest carries the build's fingerprints (for the changes count), its page weights and vitals, and whether it
  showed the badge, and the connected sources it shows (`shown`, for a rule's source check). The hourly count is a count of these rows.
- `publish_pictures (address TEXT PRIMARY KEY, sha TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, content_type TEXT NOT NULL, bytes INTEGER NOT NULL)`:
  by the address a node names, so a publish after the first reads no picture again.
- `publish_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`: `fonts:<stylesheet>`, the font files a Theme's faces
  came to; `waiting_since`, the first save since the last publish; `stopped:<rule key>` (one for each rule, its last stop),
  `told` and `republished`, what a rule's publish leaves for the panel and the owner ("A publish by a rule").

A build id is `b_` and 20 base32 characters from `crypto.getRandomValues`.

- `publish_timed`, `publish_asks` and `publish_builds.timed`: [timed-changes.md](timed-changes.md) "The store".

## Doors

All under `/api/sites/<id>/publish`, answered inside the site's Durable Object after the grant
(`src/routes/publish-routes.ts`). JSON in and out; DTOs in `@livesites/api-schema` (`publish.ts`).

| Method and path                  | Needs         | Body           | Answers                                                                          |
| -------------------------------- | ------------- | -------------- | -------------------------------------------------------------------------------- |
| `GET  .../publish`               | participate   |                | `PublishStatus`                                                                  |
| `POST .../publish`               | edit, account | `{ name? }`    | `PublishResult`, or NDJSON `PublishEvent`s with `Accept: application/x-ndjson`   |
| `POST .../publish/rollback`      | edit, account | `{ buildId }`  | `PublishStatus`                                                                  |
| `POST .../publish/unpublish`     | manage        |                | `PublishStatus`                                                                  |
| `GET  .../publish/address?name=` | edit          |                | `{ name, ok, reason? }`                                                          |
| `PUT  .../publish/address`       | manage        | `{ name }`     | `PublishStatus`                                                                  |
| `POST .../publish/domain`        | manage, Pro   | `{ hostname }` | `PublishStatus`                                                                  |
| `POST .../publish/domain/check`  | edit          |                | `PublishStatus` (asks Cloudflare, 10 s floor)                                    |
| `DELETE .../publish/domain`      | manage        |                | `PublishStatus`                                                                  |
| `PUT  .../publish/badge`         | manage, Pro   | `{ show }`     | `PublishStatus` (takes effect at the next publish)                               |
| `GET  .../publish/contact-reach` | edit          |                | `{ unreachable: [section id] }`: Contact forms whose plan its chooser can't edit |

- **participate**: `gateParticipate`. **edit**: `gateEdit`. **account**: `ctx.verifiedUserId` (a guest is
  `403 sign_in_required`). **manage**: edit, an account, and a grant with no share code (the owner, or a team member
  through the team).
- `PublishStatus`: `{ state, address, addressReleasesAt?, liveBuild, changes, history, domain, customDomains, can, badge, suggestion, sitesDomain, freeAddressBase, skipped }` (`addressReleasesAt`: an unpublished site still holding its address, `unpublishedAt` + 30 days).
  `address` is `{ name, host, freeUrl, url }`: `host` the internal key, `freeUrl` the free address's URL, `url` the
  primary address's. `freeAddressBase` is `freeAddressUrl` without the name (`https://www.livesites.app/live/`), what
  the address field shows before the name.
  `changes` is null before a first publish. `customDomains` is `{ available, included }`: `available` false when
  `CUSTOM_DOMAINS` is off; `included` from the owner's entitlement (`customDomains`), null with Pro off (included).
- **What each role is sent** (`status-for.ts` `statusFor`, on every door that answers a status): **manage**, all of it.
  **edit** without manage, no domain set-up (`records` empty, `detail` and `releasesAt` null) and nothing of the
  owner's plan (`customDomains.included` null, `badge.canHide` false). **participate**, the same, and `domain` only while
  it is Live. A Viewer and a link to one tab get `404 not_found` from every door.
- `PublishEvent`: `{ type: 'step', step: 'snapshot'|'pictures'|'build'|'check'|'upload'|'live', detail }`, then
  one `{ type: 'done', status, warnings }` or `{ type: 'failed', error, message, problems?, retryAfter? }`.
- The modules: `publish-routes.ts` (the doors and who may use them), `publish-service.ts` (the publish, Roll Back
  and the status, with everything it reaches passed in), `pictures.ts`, `videos.ts`, `site-files.ts` (what those two share), `fonts.ts`, `cloudflare-saas.ts`,
  `site-reports.ts`, `moderation.ts`, `publish-schema.ts`, `publish-env.ts`, `constants.ts`.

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
| 409    | `not_a_site`              | The site has no site tab                                                        |
| 422    | `checks_failed`           | With `problems`                                                                 |
| 429    | `publish_limited`         | With `retryAfter` seconds                                                       |
| 502    | `cloudflare_failed`       | Cloudflare refused or was unreachable, with `detail`                            |
| 503    | `publishing_off`          | `SITES_BUCKET` or `SITES_KV` is not bound                                       |

## The publish, step by step

1. Refuse unless bound, permitted, not running (an in-memory flag on the Durable Object, which runs one request's
   critical section at a time with `blockConcurrencyWhile` around the go-live write), within the limits
   (`PUBLISH_RATE_LIMITER` per account, 10 a minute; the site's 60 an hour in `publish_meta`).
2. Read the tabs; `siteOfTabs` finds the site tab's `Site` (a site with no site tab is `409 not_a_site`).
3. Connected content: every connected section's source is read as the publisher
   ([Connected content blueprint](../../050-connected-content/blueprints/reads-and-publish.md) "Publishing"); a
   source that can't be read answers `422 checks_failed`.
   Then its videos and embeds (`publish/media.ts` `readMedia`): what has gone, what refuses to be framed, and that each of
   our own files' links is a view-only link of this very site to that file, asked of the index as a visitor; one that
   isn't answers `422 checks_failed` (`embed_not_shared`).
4. Pictures: for each `imageId` used, `publish_pictures` or, the first time, the media service's `get` and `bytes`,
   hashed and written to `sites/<siteId>/media/<sha>` (`httpMetadata.contentType`). Fonts: `ensureFonts` reads the
   Google Fonts CSS for the Theme's faces with a WOFF2-capable user agent, keeps the `latin` and `latin-ext` faces,
   writes each `fonts/<sha>.woff2` once (a `head` first).
5. `buildSite`; any blocking problem answers `422 checks_failed`.
6. Upload every file to `sites/<siteId>/<buildId>/<path>` (`Promise.all` in batches of 8), with its content type and
   `Cache-Control` in `httpMetadata`, and a page's frames in `customMetadata.frames`.
7. `registry.goLive({ siteId, buildId, owner, name, frameOrigins, … })`: refuses a taken-down site; claims the name on a first
   publish; writes `site:<siteId>` (and `host:<name>.<SITES_DOMAIN>` on a claim). Only after it answers is the build
   recorded as live in `publish_builds` and `publish_meta.live_build`.
8. Prune: builds past the newest 10 lose their files (`list` by prefix, `delete` in batches of 1000), `kept = 0`.
9. Answer. The editor records `Document·Exported·Publish` once a publish goes live and `UI·Opened·Publish` when the sheet opens (the closed vocabulary already holds both; no site, name or address is ever sent).

### A publish by a rule

`run-publish.ts` `runPublish` is the one path a person's press and a rule both take: one at a time for each site
(`publish_running`, held from the first line so two presses together can't both begin), the events its rules hear once
it is live or stopped, and what waited cleared. `rule-publish.ts` `publishByRule` stands before it:

1. The author, asked of the index now (`authorRead`, `editor` on the whole site). No longer one, or no account (a guest):
   the run pauses the rule (`NO_SITE_ACCESS`). The index unreachable: a failed run, nothing published, never a pause.
2. One already under way is waited for (`RUNNING_WAIT_MS`), then Skipped.
3. `publishIdle`: the site must be live (never published, unpublished by hand, held or taken down are each Skipped with
   why), and something must differ from the live build, a part of the site or a source. Whether it is live is read again
   just before `goLive`, so a site taken down while it built stays down.
4. The rules' share of the hour (`RULE_PUBLISH_PER_HOUR`, 20 of the site's 60) and the author's own rate limit.
5. `runPublish` with an `authorReaderFor` reader behind the source check (reads-and-publish.md "Publishing"): each source
   read by a grant minted for it, at View, as the author, once it is live already or whoever put it there can open it.
6. Stopped: `keepStopped` for the panel, under the rule's own key so two at one moment never replace each other
   (`PublishStatus.stopped`, newest first, at most `STOPPED_SHOWN_MAX`), and the owner emailed once for each rule and
   reason until a publish goes live.

### Telling the room

`env.PUBLISH_CHANGED` (the room's, absent outside one) broadcasts `{ kind: 'publish-changed' }`, which carries nothing:
each session reads the status by its own grant. Called by `runPublish` once live, by `publishByRule` once a stop is
kept, and by the roll back, unpublish, address and badge doors. A wake in which a rule tried to publish sends it once
more at its end with `rules: true`, when the rules' own next times, pauses and runs are written.

`status-for.ts` leaves `stopped` and `republished` out of the status for anyone but an Editor.

Roll Back is steps 1 and 7 with the chosen build's id; Unpublish is `registry.unpublish(siteId)`.

The Trash (publishing.md "A site in the Trash"): the index's `standing` door calls `publish/trash-site.ts`
`publishStanding(env, siteId, trashed)`, which calls `registry.trash(siteId)` (a live site goes `unpublished` with
`unpublished_at` now and `trashed_live = 1`; anything else is left) or `registry.untrash(siteId)` (with `trashed_live`
set, the flag is cleared and an `unpublished` site that still has its name and build goes `live` again on that build).
Both are idempotent, so a standing repeated or out of order (a move, a restore of a site never trashed live) changes
nothing. A publish or Unpublish clears `trashed_live`.

## Custom domains

`src/publish/cloudflare-saas.ts`: `createCustomHostname`, `getCustomHostname`, `refreshCustomHostname` (a `PATCH`
with the same `ssl`), `deleteCustomHostname`, against
`https://api.cloudflare.com/client/v4/zones/${SAAS_ZONE_ID}/custom_hostnames` with `Bearer CLOUDFLARE_SAAS_TOKEN`.
Created with `{ hostname, ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } } }`.
`domainStateOf(result)` maps to `waiting_dns`, `issuing`, `live`, `dns_error`, `certificate_error` with the
sentence. Tests replace `fetch`; nothing calls Cloudflare unless `CUSTOM_DOMAINS` is on with the token and zone set.

`DomainStatus.releasesAt` is `added_at + DOMAIN_UNVERIFIED_RELEASE_MS` while `verified_at` is null, else null; the
card's days-left line is `releaseWords(releasesAt, now)` (publish-words.ts).

The release sweep (custom-domains.md "A domain that never connects is released"): `publish/domain-sweep.ts`
`sweepUnverifiedDomains(env)`, from the api's `scheduled` handler (the existing daily `0 3 * * *` cron, production
and staging). `registry.unverifiedDomains(before)` lists rows with `verified_at IS NULL AND added_at <= before`
(at most 100 a run); for each, `deleteCustomHostname` (a 404 counts as deleted; any other failure keeps the row for the
next run), then `registry.releaseDomain(siteId, hostname)`, which removes the row only while it is still that hostname
and still never verified, so a domain that went Live or was replaced during the sweep stays.

## Reports and moderation

- `POST /api/site-reports` (public, `REPORT_RATE_LIMITER` per network: 5 an hour, kept in the registry): form or JSON
  `{ host, reason, note?, email? }`. Always `204` (or a thank-you page for a form post) so it reveals nothing.
- `GET /api/site-file/:siteId/:code[/still][?tab=]` (public, `src/publish/site-file.ts`, `WRITE_RATE_LIMITER` keyed
  `site-file:<network>`): what a file's site link opens now, asked of the index as nobody (the index counts no wrong code
  against a page's visitor; this door's own limit bounds them). `{ name }`, or `{ gone: true }` for the index's 401, 403,
  404 or 410, a link of another site or level, or a tab out of reach; `503` for any other failure, `429` over the limit.
  A link held to one tab also asks the previews service whether the tab is still there. `/still` answers
  the previews service's `image.svg` for the link, over `STILL_SVG_MAX` (500 KB) its `image.png`; `404` when gone or with nothing to draw.
- `POST /api/site-reports` and `/api/moderation/*` are answered before identity in `src/index.ts`, beside the
  other doors that carry no person.
- `POST /api/moderation/sites/<siteId>` with `Authorization: Bearer <MODERATION_TOKEN>` and `{ action: 'hold' |
'restore' | 'take-down', reason }`; `GET /api/moderation/reports?since=<ms>` and `GET /api/moderation/sites?host=`.
  Without `MODERATION_TOKEN` the doors answer `404`.
  A hold or takedown may carry `kind`, one of the report reasons (else `400`), for the owner's email.
- The automatic hold (3 networks in 24 hours, one serious, counted since the last restore) runs in the registry when a
  report is added; its `kind` is the newest serious report's.
- **The owner's email** (`publish/moderation-mail.ts` `sendOwedMail`): a moderation row that changed the site's state is
  written `owed = 1`, and every older row of the site `owed = 0`, in the same step as the state. The report and moderation
  doors send it under `waitUntil`; the daily run sends what is left (`OWED_MAIL_A_DAY`). `claimMail(id)` holds the row for
  `MAIL_HOLD_MS`, so two senders never both send; then `settleMail(id, sent)`. The owner and the name are the site's own
  (`outline()`); the address is `accountEmails`, which throws when accounts can't be reached, so that is tried again while
  an owner with no address is settled.
- **A takedown's domain**: `moderate(…, 'take-down')` moves the `domains` row to `left_hostnames` in the same step as the
  state, writes the KV's site record first, then drops the hostname's. `domain-sweep.ts` `removeLeftHostnames` deletes
  them at Cloudflare, called by the moderation door, by `forget-site.ts` and by the daily run. `setDomain` takes a hostname
  out of the table when a site adopts it, and refuses a taken-down site.

## The daily run

`publish/daily-run.ts` `publishUpkeep(env)`, from `scheduled` beside the domain release. Each step is caught by itself:

1. `dropOldReports()`: reports older than `REPORT_KEEP_MS`.
2. `removeLeftHostnames`, at most `LEFT_HOSTNAMES_A_DAY`.
3. `sendOwedMail`, at most `OWED_MAIL_A_DAY`.
4. `sweepPublishedFiles` (`publish/files-sweep.ts`): `filesDue(limit)`, oldest first, then for each site
   `siteRoom(env, id).clearPublished()`, `FILES_SWEEP_AT_ONCE` at a time. A site that fails is put behind the others
   (`filesLater`) and the rest go on.

**Deleting one site's files** (`publish/clear-published.ts`) runs in the site's own Durable Object, which is where every
publish, Roll Back and timed change of it runs too:

1. With a publish under way, or a copy of pictures outside one, it answers `busy` and does nothing. Otherwise it takes
   the site's turn (`clearInTurn`): `runPublish` and `inTurn` wait for it, at most `RUNNING_WAIT_MS`. A rule's checks
   and a timed change's own pictures copy pictures without publishing, so they wait for it too (`whileCopying`,
   `publish/files-turn.ts`): a picture remembered while its file was being deleted would be missing from every publish
   after. Inside that turn each reads the registry: a site with no build (`filesDeleted`) has had its files deleted,
   so the checks run with no bucket (`buildChecked`'s `checkOnly`: nothing put, nothing remembered in
   `publish_pictures`) and `keepRulePictures` copies nothing.
2. `registry.claimFiles(siteId)`: in one step, only while the site is `unpublished`, and `unpublished_at` and `files_from`
   are both 30 days old, it sets `build_id` null and `clearing` 1. From here a restore from the Trash finds no build.
3. The room forgets what it remembers of the files before any goes: `publish_builds.kept` 1 becomes 2 (going), and
   `publish_pictures` is emptied, so the next publish reads and stores every picture again.
4. `deletePrefix('sites/<siteId>/')`, `kept` 2 becomes 0, then `registry.filesDeleted(siteId)`.

`clearing` 1 means the site may have files and no build to point at, and makes it due while it is `unpublished` and its
30 days are up. A publish of a site whose files were deleted (`build_id` null) sets it again with
`registry.filesComing(siteId)` before its first copy or upload; only `goLive` clears it. So a publish that fails a check,
stops part way or dies with its Worker is swept by the next daily run with nothing to run after it. The publish holds the
site's turn, so the run answers `busy` while it lasts. A site held or taken down meanwhile keeps the files, and they go
30 days after it is restored.

Stopped part way, the site stays `clearing` and is swept again the next day. A publish in between finds no remembered
picture, clears `clearing` as it goes live, and its prune deletes the builds still at 2.

| What happens                          | Before the claim                     | After the claim                                    |
| ------------------------------------- | ------------------------------------ | -------------------------------------------------- |
| A publish, by a person                | `busy`; or the claim finds it live   | Waits, then builds and uploads everything          |
| Roll Back                             | The same                             | Waits, then "That version isn't kept any more."    |
| Restore from the Trash                | The claim finds it live              | Stays unpublished: there is no build to go back to |
| A timed change, a rule's Publish Site | Never publish a site that isn't live | The same                                           |
| A hold or takedown                    | The claim finds it held              | The files go; a restore leaves it unpublished      |

## Constants

`KEEP_BUILDS = 10`, `PUBLISH_PER_HOUR = 60`, `NAME_HOLD_MS = 30 days`, `UNPUBLISHED_RELEASE_MS =
30 days`, `DOMAIN_CHECK_FLOOR_MS = 10_000`, `REPORT_KEEP_MS = 90 days`, `HOLD_NETWORKS = 3`, `HOLD_WINDOW_MS = 24 h`,
`UPLOAD_BATCH = 8`, `DOMAIN_UNVERIFIED_RELEASE_MS = 7 days`, `FILES_SWEEP_A_DAY = 200`, `FILES_SWEEP_AT_ONCE = 5`,
`LEFT_HOSTNAMES_A_DAY = 100`, `OWED_MAIL_A_DAY = 100`, `MAIL_HOLD_MS = 5 minutes`.

## Bindings and secrets

| Name                    | Kind           | Notes                                                                  |
| ----------------------- | -------------- | ---------------------------------------------------------------------- |
| `SITES_BUCKET`          | R2             | `livesites-sites` (`livesites-sites-staging`); owner creates           |
| `SITES_KV`              | KV             | `livesites-sites` (and staging); owner creates, ids into both tomls    |
| `SITE_REGISTRY`         | Durable Object | class `SiteRegistry`, migration tag `v3`                               |
| `PUBLISH_RATE_LIMITER`  | ratelimit      | namespace `1007`, 10 / 60 s                                            |
| `REPORT_RATE_LIMITER`   | ratelimit      | namespace `1008`, 5 / 60 s (the hourly count is the registry's)        |
| `SITES_DOMAIN`          | var            | `livesites.app`, staging `staging.livesites.app`: free addresses' keys |
| `SITES_CNAME_TARGET`    | var            | `sites.livesites.app`, staging `sites-staging.livesites.app`           |
| `CUSTOM_DOMAINS`        | var            | `false` until the owner sets Cloudflare for SaaS up                    |
| `SAAS_ZONE_ID`          | var            | the `livesites.app` zone's id                                          |
| `CLOUDFLARE_SAAS_TOKEN` | secret         | owner only, `SSL and Certificates: Edit` on the zone                   |
| `MODERATION_TOKEN`      | secret         | owner only                                                             |
| `ABUSE_EMAIL`           | var            | where reports are sent; unset sends none                               |
| `TURNSTILE_SITE_KEY`    | var            | the forms widget's site key, for the host's check page                 |
| `TURNSTILE_SECRET_KEY`  | secret         | owner only, that widget's secret; unset refuses every form post        |

The forms Turnstile widget lists only `www.livesites.app` and `staging.livesites.app` (the check page is always on
the app's host, [Hosting](../hosting.md) "The person check"), and `verifyChallenge` accepts a token only for the host
of `APP_BASE_URL`; Cloudflare's test keys need no hostname.

## A message sent twice

`POST /api/site-contact` takes an optional `sendId` (`[A-Za-z0-9_-]{16,64}`). `contact-sends.ts` (`ContactSends`, in the
SiteRegistry's SQLite, its own `CREATE TABLE IF NOT EXISTS`, no migration) keeps
`contact_sends (key TEXT PRIMARY KEY, step TEXT, busy_until INTEGER, at INTEGER)`, `key` being `<site id>:<sendId>`.

1. `contactState(key)` after the limits and before the token: `sent` is 201, `busy` 409 `sending`, `unsure` 409 `unsure`.
2. `claimContact(key, 'plan' | 'email')` holds it for 60 s (`SEND_HOLD_MS`). A claim that runs out is open again when its
   step was `plan` (liveplanner makes the card once by the id), and `unsure` when it was `email`.
3. `settleContact(key, end)`: `sent`; `none` (nothing was made: the row goes); `plan` (a card may have been, so a later
   403 or `not_checked` is 503, never an email); `email` (one may have gone).

An email's refusal with Email Service's `code` is `none`; a timeout leaves the claim until the send settles, under
`waitUntil`; a failure with no code is `email`. Rows older than 15 minutes (`SEND_KEPT_MS`) go with the next claim.
liveplanner is given 15 s. `contact-sends.test.ts`, `site-contact.test.ts`.

## Tests

`publish-routes.test.ts` (roles, guests, limits, NDJSON, failures leave live untouched), `publish-service.test.ts`,
`registry-core.test.ts` (atomic claims, holds, redirects, takedown beats publish), `cloudflare-saas.test.ts` (state
mapping, every call mocked), `domain-sweep.test.ts`, `challenge.test.ts` (the person check), `site-contact.test.ts`,
`trash-site.test.ts`, `moderation-mail.test.ts`, `takedown-domain.test.ts`, `files-sweep.test.ts`, `daily-run.test.ts`, `fonts.test.ts` and `videos.test.ts`, all in `apps/api/src/publish/`.
