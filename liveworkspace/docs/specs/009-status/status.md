# Status history

The status page on liveworkspace.app (`/status`, [site.md](../010-site/site.md#status-status)) checks every service live from
the visitor's browser. That shows what _this visitor_ sees, and only while the page is open. The **status Worker**
(`apps/status`, `liveworkspace-status`) adds what a browser can't: a check of every service from Cloudflare once an
hour, kept for 90 days, so the page can show when each service was last checked, a bar per day and the incidents of
the last 90 days.

```
apps/status            the Worker: the hourly checks (a Cron Trigger) and the read API at /api/status
packages/status        @liveworkspace/status: the one list of services, how an answer is judged, the wire shapes
```

The page and the Worker check the same services, from the same list (`@liveworkspace/status`), so the two can't
drift: a service added there is checked by both.

## The hourly run

A Cron Trigger runs at minute 7 of every hour (`"7 * * * *"`), in production and staging.

1. **Check.** Every service with a check of its own is checked at once, with a 10 second timeout each. A Worker may
   wait on at most six answers at a time, so the checks go out six at a time and each is timed from when its own
   request leaves, never from when it was queued. That is 34 requests in all, well under the 50 subrequests a free
   Worker may make per run (a test keeps it under 40).
2. **Judge.** Each answer is **up** (the answer expected, in 1.5 s or less), **slow** (expected, after more than
   1.5 s) or **down** (no answer in 10 s, a network error, or the wrong answer), with its HTTP code, how long it took
   and a short error code (`timeout`, `network`, `status`, `not_json`). The server can read every answer, so the app
   pages the browser can only call "Reached" get a true state here: up when they answer 2xx or 3xx. No response
   body is ever stored.
3. **Derive.** The realtime rooms take the API's result, and the router is up when any check through it answered,
   as on the page.
4. **Store**, in one D1 batch (one transaction, one round trip):
   - one row per service in `checks`;
   - today's row per service in `daily` (UTC days), worked out again from today's checks: how many, how many up,
     slow and down, the uptime (up and slow both count as answered), the median and 95th percentile answer time
     and the worst state;
   - incidents: outages only. A run of consecutive down checks is one incident, from its first down check to the
     first check after it that answered (up, or slow: a slow answer is still an answer), with how many checks it
     spanned and its first error. A down service opens one or extends its open one; one that answers again closes
     it. A service taken off the list (its app retired, say) is never checked again, so its open incident closes with
     the first run that no longer lists it, and is pruned like any other; the read API sends only the incidents of
     services on the list. A slow hour is no incident: it shows in the day's bar, not in the list;
   - pruning: checks, days and closed incidents older than 90 days go.
5. **Snapshot.** The two answers of the read API are built once here and stored as two rows of `snapshots`, so
   reading them is one row, however many people have the page open.

Nothing alerts anyone. That may come later; the incidents table is where it would read from.

## The read API

Both are `GET` only, public and anonymous, cached for 2 minutes (`Cache-Control: public, max-age=120`, and the
Worker's edge cache), and read one stored row. The page is on the same origin, so there is no CORS. With the
database itself down they answer `503 storage_unavailable`, never an empty status that would then be cached as the
truth ([When a request fails](../002-architecture/architecture.md#when-a-request-fails)).

**`GET /api/status`**: the latest run.

```json
{
  "v": 1,
  "at": 1761390420000,
  "services": {
    "liveworkspace:site": ["u", 200, 84],
    "livediagram:api": ["d", null, 10000, "timeout"]
  }
}
```

Each service is `[state, HTTP code or null, ms, error?]`, the state `u`, `s` or `d`.

**`GET /api/status/history?days=90`**: everything the page shows, in one answer: the latest run, and per service a
bar per day and its uptime over the window, each group's uptime and the whole page's, plus the incidents in the
window, newest first (at most 50). `days` is 1 to 90 (90 when left out). The page reads the whole 90 days; a
shorter window is cut from the stored one, its uptimes worked out again as the mean of its days' uptimes (the
cut window has only those).

```json
{
  "v": 1,
  "at": 1761390420000,
  "from": "2026-07-28",
  "days": 90,
  "latest": { "liveworkspace:site": ["u", 200, 84] },
  "services": { "liveworkspace:site": { "p": 99.98, "w": "uu-sd", "u": [[4, 958]] } },
  "uptime": { "all": 99.97, "groups": { "liveworkspace": 99.98, "livediagram": 99.95 } },
  "speed": { "recent": 3, "usual": 28, "services": { "liveworkspace:site": [84, 79] } },
  "incidents": [["livediagram:api", 1761300420000, 1761304020000, "d", 2, "timeout"]]
}
```

- `p`: the uptime over the days with checks, in percent to two places (null with no checks yet);
- `w`: each day's worst state as one letter (`u`, `s`, `d`), oldest first, `-` for a day without checks;
- `u`: the days under 100%, as `[day's index, uptime in tenths of a percent]`. Only a day with a down check can be
  under (a slow answer still answered), so every other day with checks is 100% and isn't sent. This keeps the answer
  small: most days of most services are fully up;
- `uptime`: the window's uptime per group (`groups`, keyed by the group's id, the part of each service's id before
  the colon) and over every service on the page (`all`). It pools the checks: the answered checks (up or slow) of
  every service in the group over all of their checks across the window's days, so a group's figure says the same
  thing as its services' `p` and its bars, weighted by how many checks each service had. Derived services (the
  realtime rooms, the router) count like the rest, as their rows and bars do. A group with no checks in the window
  is null, never 100. It comes from the `daily` rollups the run already reads, so it keeps every past day's
  non-green bars even when incidents are deleted, and needs no read of its own. An answer stored before this field
  has none, and the page then shows no figure;
- rounding, for `p` and `uptime` alike: percent to two places, and `100` only when every check answered. Short of
  that it is at most `99.99`, so one down check among 75,000 still reads `99.99`, never a rounded-up `100`;
- an incident is `[service, started, ended or null while open, worst, checks, error]`;
- `speed`: how fast each service has been answering lately against its own usual speed, for the page's performance
  badges ("Performance" below). `{ "recent": 3, "usual": 28, "services": { "liveworkspace:site": [84, 79] } }`: the
  two windows in days, and per service `[recent, usual]` in ms, each null when there are too few checks to say. It is
  the same over any `days` (a sliced answer keeps it as stored). An answer stored before this field has none, and
  the page then shows the neutral badge; a malformed one is dropped, never the rest of the answer.

## Performance

Uptime says whether a service answered; the performance badge says whether it has been answering at its usual
speed. It is judged from answer times the run already stores, the `daily` rows' median (`p50`) over the checks that
answered, so it needs no new table, column or query.

- **Recent**: the last 3 days, today so far included. A service's recent figure is the mean of those days' medians,
  each weighted by how many checks answered that day. It needs at least 24 answered checks (a day's worth); with
  fewer it is null.
- **Usual**: the 28 days before the recent ones. A service's usual figure is the median of those days' medians, each
  day with at least one answered check. It needs at least 7 such days; with fewer it is null.
- **Why these**: a day's median barely moves for one slow hour (it takes 12 slow hours in 24), and the recent mean
  spreads even a slow day over three, so one slow hour, or one slow spell in an otherwise usual day, never flips the
  badge. A median over 28 days is a usual speed a bad week can't drag. Three days still shows a real slowdown within
  a day or two.
- **Levels**, for a service with both figures (`speedLevel` in `@liveworkspace/status`), most severe first:
  - **Performing Very Slowly**: recent at least 3 times its usual and at least 750 ms more, or recent of 4.5 s or
    more (three times the slow line);
  - **Performing Slowly**: recent at least 1.5 times its usual and at least 200 ms more, or recent over 1.5 s (the
    slow line a single check is judged by);
  - **Performing Normally**: anything else.
    The ratio is against the service's own usual, so a service that is always 600 ms is normal at 600 ms; the floor in
    ms keeps a fast service from crying wolf (80 ms to 130 ms is 1.6 times, and nobody notices). The fixed lines catch
    a service whose usual is itself slow.
- **Not enough data**: a service with either figure null is not judged. A group or the page with no judged service
  shows a neutral badge, **Not Enough Data**, never Normal or Slow.
- **Roll-up**: a group's level is the most severe level among its judged services, and the page's among every judged
  service on the page, so a slowdown in one service is never averaged away; the badge's card names that service.
  Derived services (the realtime rooms, the router) count like the rest, as they do for uptime. The figures a group
  or the page shows when it is Normal are the medians of its judged services' recent and usual figures.

Before the first run, or with no database, both answer `{"v":1,"at":null,…}` with nothing in them, and the page
shows its live checks only.

The wire shapes and a reader for them are in `@liveworkspace/status` (`wire.ts`).

## Where the checks go

From the Worker, liveworkspace's own services are fetched at `PLATFORM_ORIGIN`, `https://www.liveworkspace.app` (or
`staging.`), as a visitor's browser does. A Worker on a route can't fetch another Worker on the same zone unless it
has the `global_fetch_strictly_public` compatibility flag, which sends the request out to the internet and back in
through the zone's routes, so the status Worker has that flag. Each app is fetched at its live address
(`https://www.<app>`) and the one MCP at `https://mcp.liveworkspace.app/health`, or their `staging.` ones from staging, where the MCP server isn't
checked. Every app, livediagram included, is on its own custom domains, so the Worker has no service bindings to
any app. Locally (`ENVIRONMENT = "development"`) everything is fetched on this machine's ports: the site on 3000 and
each app's router and the one MCP (3013).

There is one MCP server, so it is checked once, as a row under liveworkspace (`liveworkspace:mcp`, "MCP server"): it reads
`GET https://mcp.liveworkspace.app/health`, or `http://localhost:3013/health` locally, and is skipped on staging, which has no
public MCP host. No app group has an MCP row. The per-app hosts (`mcp.<app>`) are only custom domains on that same Worker, so
five rows for them always moved together and none named the real endpoint; they are no longer probed. The old
`<app>:mcp` services are retired: they are off the list, their open incidents are closed on the next run, and their history
is left out of the page (the retired-service path in "Behaviour and state"). Every listed app is on the page, in `APP_SITES`'
order, so livepeople's group is last
([livepeople's platform registration](../../../../livepeople/docs/specs/016-platform/platform-registration.md)), and it reads down until its Workers first deploy. A held app
([Registered before launch](../002-architecture/integrating-an-app.md#registered-before-launch)) is not on the page
until it launches; none is held today (livesites's row went into `APP_SITES` at its registration, so its group showed,
down, until its Workers first deployed at its launch). One round probes 34 services in production (33 on
staging, which has no public MCP host) and stores 50 checks, under a Worker's 50 subrequests. The page shows the group of
every app listed `elsewhere` ([Hidden in some places](../002-architecture/integrating-an-app.md#hidden-in-some-places)),
so livesites's is on it, though the site's header, switcher and footer leave livesites out.

livesites has one row the other apps don't: **Published sites** (`livesites:published-sites`), the Worker that serves
`www.livesites.app/live/<name>`. It is checked at `HEAD <app>/live/status/_host/host.css`, the stylesheet that Worker
answers at every address, whether or not a site has that name, so it reads no storage, needs no secret and doesn't depend
on anyone's site staying published. A day before a service was first checked has no checks, so its bar reads **No data**,
never down, and it counts for nothing in the group's uptime.

## The database

`liveworkspace-status` (production) and `liveworkspace-status-staging`, bound as `STATUS_DB`. The schema is
`apps/status/migrations/0001_status.sql`:

| Table       | Rows                                    | Kept                  |
| ----------- | --------------------------------------- | --------------------- |
| `checks`    | one per service per hour (45 an hour)   | 90 days, about 97,000 |
| `daily`     | one per service per UTC day             | 90 days, about 4,050  |
| `incidents` | one per outage (a spell of down checks) | 90 days after closing |
| `snapshots` | two: `latest` and `history`             | replaced every run    |

## Running it locally

```sh
cd liveworkspace/apps/status
corepack pnpm db:migrate:local
corepack pnpm dev                       # http://localhost:3010/api/status, with /__scheduled
curl 'http://localhost:3010/__scheduled?cron=7+*+*+*+*'   # one run, now
corepack pnpm seed:local                # 90 days of made-up history, for a look at the page
```

`dev` runs `wrangler dev --test-scheduled` on port 3010, in liveworkspace's block. The site's dev server forwards
`/api/status*` to it (`STATUS_DEV_ORIGIN` to point elsewhere), so http://localhost:3000/status shows the stored
history. Locally the edge cache is off. The seed (`scripts/seed.ts`) writes only to the local database and is not
part of the Worker.

## Deploys

CI's deploy ships it ([docs/ci.md](../../../../docs/ci.md#deploys) at the repository root): staging on every push to `main`, production through the manual gate, both on the liveworkspace Cloudflare account. The status Worker is in the first tier, so its D1 migrations (`apps/status/migrations`) apply before its
code; the databases are `liveworkspace-status` and `liveworkspace-status-staging`, with their ids in
`apps/status/wrangler.toml`. It has no secrets. A first run fills the page within the hour; before it, the page
shows its live checks alone.

## Performance

Measured locally (`wrangler dev`, D1's own `rows_read` and `rows_written`, October 2026):

- **A run**: 34 subrequests (27 when measured), at most six at a time. Two D1 batches: one read (today's checks so far, the open
  incidents, the window's 89 earlier days of `daily` and its closed incidents) and one write (35 checks, 35 days, the
  incidents that changed, three prunes, two snapshots). With 90 days stored a run read 3,861 rows and wrote 72;
  most of the reads are the 3,115 `daily` rows the snapshot is built from. In production each run also prunes the
  hour's 35 checks from 90 days before, and once a day 35 days, so about 110 rows written a run. That is about
  93,000 rows read and 2,600 written a day per environment, well inside D1's free allowance.
- **Rows**: 50 checks an hour, 1,200 a day, about 108,000 kept; 50 `daily` rows a day, 4,500 kept (35 when measured).
- **Speed**: the `daily` read adds its `p50` column, from the same rows: no extra query or row read. About 25
  bytes a service in the stored answer (under 1 KB for every service). The page works out the levels and roll-ups
  from those numbers (50 services, no sums over days), with no request of its own.
- **Uptime**: each group's and the page's are summed from the same `daily` rows the snapshot already reads, in the
  same pass, so they add no query, no row read and no index; about 200 bytes to the stored answer (seven numbers).
- **A read**: one row by primary key, then the edge cache for 2 minutes. `/api/status/history` for every service
  over 90 days is 7,435 bytes (956 gzipped) with the local seed's realistic history; `/api/status` is 1,265 (346).
  The worst case, every service down two days in three, stays under 24 KB (4 KB gzipped), tested in `api.test.ts`.
- **The page**: one request on load and one every 5 minutes while visible, nothing per service.

The edge cache is the Worker's `caches.default`, on the `liveworkspace.app` zone. A miss is the one D1 row; the
snapshot is what keeps that cheap.
