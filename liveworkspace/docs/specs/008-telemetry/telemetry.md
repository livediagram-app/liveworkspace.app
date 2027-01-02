# Telemetry

Every liveworkspace app sends its anonymous product events to one service, whose API is
**liveworkspace.app/api/telemetry** (every liveworkspace API sits under `/api`). The service stores
them in its own D1 database, and its numbers are published on one public dashboard,
**liveworkspace.app/telemetry**, a page of liveworkspace's static site ([site.md](../010-site/site.md)). The
dashboard shows every app together, or one app at a time.

```
packages/telemetry                       @liveworkspace/telemetry: the apps, the batch format, the summary
liveworkspace/apps/telemetry             the API Worker: ingest, summary, retention
liveworkspace/apps/site/app/telemetry    the dashboard page, in the static site
```

Before October 2026, each app had its own `/api/events` ingest, its own `events` table, and its own
`/telemetry` dashboard. Those are gone. Each app's `/telemetry` now redirects to the central
dashboard, filtered to that app. Nothing was carried over: the central database started empty, and
the apps' old `events` tables are no longer read or written.

## What an event is

The same three fields as before, plus the app it came from:

| Field      | What it is                                                                                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app`      | The app's site: `livediagram.app`, `liveplanner.app`, `livedocuments.app`, `livedesign.app`, `livehuddle.app`, `liveknowledge.app`, `livesites.app` or `livemanage.app` (`TELEMETRY_APPS`), or a held app's (`HELD_TELEMETRY_APPS`, empty today) |
| `category` | The parent, such as `Document` or `Element`                                                                                                                                                                                                      |
| `action`   | The verb, such as `Created` or `Added`                                                                                                                                                                                                           |
| `type`     | Optional. One short reference token, such as `Square`; never user content                                                                                                                                                                        |
| `ts`       | Stamped by the service when the batch arrives                                                                                                                                                                                                    |

There is no identity, IP address, owner id or document id. Each app keeps its own closed vocabulary
in its own api-schema (`telemetry-schema.ts`), because its editors and its vocabulary change
together. The service imports each sending app's vocabulary (livediagram's, liveplanner's,
livedocuments', livedesign's, livehuddle's, liveknowledge's, livesites's and livemanage's), and only stores an event that its app could have sent. The check
itself is one copy (`@liveworkspace/telemetry` `telemetryEventCheck`): each api-schema binds it to its categories,
actions and its page-view, call-to-action and timing checks.

### Counting errors

The `Error` category holds more than failures, so its total is never an error count (Work Tracker 1624: a weekly
report that summed it read liveplanner's errors as rising from 21 to 80, when 45 of the 80 were warnings from pages
that had been away mid-load and 4 were recoveries). Every app splits it by action:

| Action    | What it is                                                                                          | A hard failure?            |
| --------- | --------------------------------------------------------------------------------------------------- | -------------------------- |
| `Api`     | A request a caller saw fail (`Http*`, `Network.*`, `Auth.NoSessionToken`), and a server's own crash | Yes                        |
| `Client`  | An uncaught exception, rejection or area that failed to render                                      | Yes, but for the two below |
| `Client`  | `RealtimeResync` and `StaleChunkReload`: the editor recovering by itself                            | No: recoveries             |
| `Warning` | A degradation the person was carried through (a slow load, a token ask that gave up)                | No: warnings               |

A report of errors counts the hard failures only: `Error·Api` (without the server crashes,
`Internal.<Method>.<Route>`, which repeat the `Http500` their callers saw) and `Error·Client` without the
recoveries. That is the Exceptions headline on each app's dashboard (Failed Requests and Client Exceptions), and the
rule `apps/site/app/telemetry/_shared/error-kinds.ts` reads. Warnings and recoveries are reported apart.

## Sending events

`POST https://www.liveworkspace.app/api/telemetry/events` with a JSON body:

```json
{ "app": "livediagram.app", "events": [{ "category": "Document", "action": "Created" }] }
```

The answer is always `204`, whether the batch was stored or not, so telemetry can never surface an
error to the page or Worker that sent it. A batch stores at most 100 events.

**Stored twice, at once.** Each event is kept as a row of its own (`events`), and it adds one to its
day's count (`event_counts`: one row per UTC day, app and event, holding how many arrived). Both are
written in one transaction, so the two never disagree. The dashboard reads only the day counts; the
rows are the record the counts can always be rebuilt from.

**From a browser**, each app buffers events and sends them in batches, on page hide too, every request a
`keepalive` fetch with credentials omitted, never `navigator.sendBeacon`, which always sends the page's cookies
(on liveworkspace.app that would be the session and `lw_guest` cookies with every page-hide batch; Work Tracker
1945). A batch past 16 KiB goes as several (`TELEMETRY_KEEPALIVE_BODY_MAX`), so the page-hide sends stay inside
the 64 KiB the browser lets keepalive requests carry between them. The batching is one engine for every sender, `@liveworkspace/telemetry/emitter`
(`createTelemetryEngine`). The browser side around it (the opt-out rule, the public sites' tracker,
client error tracking, timings, page hide) is `@liveworkspace/telemetry-client`, also shared; each
app's `@<app>/telemetry-client` only binds it to the app: its name here, the key its preferences are
stored under, its vocabulary's types and its error and timing tokens. It sends the body as `text/plain`, with no cookies, so a
cross-site send needs no CORS preflight. The service stores a browser batch only when its `Origin` is
one of its app's own sites (`TELEMETRY_APP_ORIGINS`), so one site can't post in another's name.
Browser batches are rate-limited per network (120 a minute; the IPv4 address or the IPv6 /64, an IPv4-mapped IPv6 address as its IPv4 address, keyed by
`@liveworkspace/api-kit` `clientRateKey` as every api is), and the address is never
stored.

**From a Worker** (the apps' api Workers and the one MCP report server-side events, such as a sign-up, an
email sent or a 500), the request carries `X-Telemetry-Key` with that app's own secret. A key only
ever speaks for its own app, but for the two events of [How people sign in](#how-people-sign-in), which any app's key may
send in liveworkspace.app's name. The accounts Worker holds each app's key too: it counts the onboarding
emails it sends once per account under the app each one speaks for
([accounts.md](../003-accounts/accounts.md#onboarding-emails)), and the team invitation, reminder and answer emails
under the app the inviter signed up through ([accounts.md](../003-accounts/accounts.md#reminders-and-expiry)), and
the expiring-token warnings under the app the token's owner signed up through
([accounts.md](../003-accounts/accounts.md#expiry-warnings)), so
each app's dashboard reads them from `Email·Sent` as before. It also counts what is done to teams and
API tokens on liveworkspace.app, under the app the person acting signed up through (an email's
Decline, which needs no account, under the inviter's): `Team·Created`, `Team·Changed` (a rename, or
`Role`), `Team·Deleted`, `Team·Added·Member` (an invitation sent), `Team·Shared·Link` and
`Team·Removed·Link` (the join link on and off), `Team·Removed·Member` / `Invite` / `Self`,
`Team·Joined`, `Team·Declined·Invite` / `Email`, `Team·Shared·MyWork` (a My Work shared for the first time), `Token·Created·Manual` and `Token·Removed`. Each is
reported after the change succeeds and the app is looked up only when the batch goes, after the
response, so a request does no extra query or request for it. One that speaks for liveworkspace.app
itself isn't counted, since no dashboard charts it. The two exceptions are new accounts and sign-ins by method, which it
counts in liveworkspace.app's name too ([How people sign in](#how-people-sign-in)). An account closed from liveworkspace.app's own Settings (Work Tracker 1758) counts as `Session·Deleted·Account` the same way, in that app's Account Activity chart beside the editors' own
count of it; its app is read before the close, which deletes the record of it, so that one request does one extra
query. The media service counts its own crashes and storage outages the same way, under the app that called it
(`Error·Api·Internal.<Route>` and `Error·Api·Unavailable.<Route>`, [media.md](../006-media/media.md#telemetry), Work
Tracker 2011), at most 10 of one type per app a minute per isolate. The dashboard's emitter checks scan
the accounts and media Workers beside each app (`apps/site/app/telemetry/platform-emitters.ts`). Worker batches skip the rate limit, and they are the only way to send
the events an app marks as server-only (its `server-emitted-events.ts`), so a stale browser bundle
can't count those twice.

**From a CLI**, which runs on people's machines with no page origin and no key, events go to the
app's own api (`POST /api/events`). The api checks them against its vocabulary and passes them on
under its key, so the service never needs to trust an unsigned, origin-less batch.

Each app configures where to send:

| Where          | Setting                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| Browser builds | `NEXT_PUBLIC_TELEMETRY_URL` (default `https://www.liveworkspace.app/api/telemetry`)                          |
| api Workers    | `TELEMETRY_URL` var (same default) and the `TELEMETRY_KEY` secret                                            |
| api Workers    | `TELEMETRY` binding to `liveworkspace-telemetry` (`-staging`), used first at the URL's path                  |
| media service  | `TELEMETRY_KEY_<APP>` secrets, the same value as that app's api `TELEMETRY_KEY`, and the `TELEMETRY` binding |
| the one MCP    | `<APP>_TELEMETRY_KEY` secrets, the same value as that app's api `TELEMETRY_KEY`                              |
| the one MCP    | `TELEMETRY` binding (`-staging` in staging), handed to every app's package, used first                       |
| Both           | The app's own `TELEMETRY_ENABLED` / `NEXT_PUBLIC_TELEMETRY_ENABLED` gates still apply                        |

An api posts its own events over its `TELEMETRY` binding, falling back to `TELEMETRY_URL` with no binding or when
local dev's telemetry Worker isn't running (`bindingFetch`, `@liveworkspace/auth-client/binding-fetch`): a call the
one MCP makes starts on liveworkspace.app's zone, where the public route is not routed to the telemetry Worker
(liveworkspace/docs/specs/006-media/media.md "Over the binding", liveplanner Work Tracker 1718).

A person's opt-out (the app's user preference) is still honoured in the browser, before anything is
sent.

## The Explorer on liveworkspace.app

The one Explorer lives on liveworkspace.app ([site.md](../010-site/site.md#the-explorer-explorer)), so the events
each app's own Explorer used to send now come from there: Home's first run, Home's picks (a card opened from Most
Used or Recent, or See More followed: `Home·Selected·MostUsed` / `Recent` / `SeeMore`, which were
`JumpBackIn.MostUsed` / `.Recent` / `.SeeMore` before November 2026, and a space's Dashboard's picks,
`Dashboard.Recent` / `.Images` / `.People` / `.Activity` / `.Stat` / `.Heading`; each app's Opened from Home chart reads
them all, `apps/site/app/telemetry/_shared/home-picks.ts`; an editor's own workbench frame reports the same picks
from its Explorer, through `onHome` in `app/embed/workbench/ExplorerHost.tsx`, so a pick is counted by the one
Explorer it was made in and never twice), the
filter lens, the Inbox, the Card / Details toggle, Home's banner closed and its Try Again
(`Home·Loaded·Retry`), the Share dialog (links copied and revoked, and each link made by level,
lifetime and tab, extended, rescoped or given a password: `<Noun>·Shared`), folders made,
renamed (`Folder·Renamed`), re-parented and deleted, default folders set and cleared (`Folder·Changed` / `Cleared`, `Kind` or
`Template`), the Trash (`Trash·Restored` / `Deleted` / `Cleared`, `Personal` or `Team`), items moved
into, within and out of a team (`Team·Added` / `Moved` / `Removed` with the item's noun). They keep the names the apps always gave them, so each app's dashboard keeps
counting them. The Timeline's events (`Timeline·*`) and Home's What Happened ones (`Home·Selected·WhatHappened`,
`SeeTimeline`, `Home·Opened·Group`) are retired (November 2026), and so are Home's old arrivals
(`Home·Opened·Landing` / `Nav`, which stopped when the Explorer moved here), and so is a guest's sign-in banner
(`UI·Selected` / `Closed·SignInBannerExplorer`, `UI·Opened·SignInReasonsExplorer`, gone 2026-11-20), and so is the switch to List View (`UI·Toggled·ExplorerViewList`, which went with the view, Work Tracker 2192): nothing sends them, and every app's
dashboard drops them as a retired feature (`apps/site/app/telemetry/_shared/retired-explorer.ts`). An app that draws the shared Explorer itself (its panel, its Explorer page, the
Workbench) reports the same events through its own hosts, so each is counted once, where it happened.

**Returning visitors.** Shown on an app's own address (`liveplanner.app/explorer/…`), the Explorer also
counts the app's daily return, `Participant·Returned·Anonymous` / `Authenticated`, once the person is
known, exactly as the app's editor and `/new` do: through the one gate (`createDailyReturn` in
`@liveworkspace/telemetry-client`) and the app's own `<app>:v2:last-active-day` key on that origin, so the
first open of the day wins wherever it happens and a visitor who only opens the Explorer still counts (only
once the site's cookie choice is Accept: [Consent first](#where-sign-ups-come-from)). It
is not one of the Explorer's events: it goes out only from the app's own origin, which the service already
takes the app's whole vocabulary from, so liveworkspace.app itself still can't send it in an app's name
(`apps/site/lib/explorer/daily-return.ts`). On liveworkspace.app, in no app's name, nothing counts it.
New visitors, returns and sign-ups are all per app: a browser that has used livedocuments is still new
to liveplanner on its first visit there.

Settings changed on liveworkspace.app count for their app too. In the Settings panel, a change to an
app's row reports the event the app's own Settings sends for that row; a switch of its Account section
(every app shares it) counts for the app the panel was opened for, and opened for no app it counts
once, for `liveworkspace.app`, with the event the first app with that switch reports
(`sharedCatalogueEvents`). The events come from the app's settings catalogue
(`packages/settings/src/catalogues`, `catalogueEvents`), and a change made in the app's own Settings is
the app's to report, so each change is counted once.

- **Whose they are.** An event counts for the app the page is filtered to, or, filtered to All Apps,
  for `liveworkspace.app` itself (`PLATFORM_TELEMETRY_APP`). A Share dialog's events count for the
  app of the item it shares, and a revoked pass under that app's noun (liveplanner's `Project`, the
  others' `Document`).
- **Its own events.** Besides the Explorer's, liveworkspace.app sends a few of its own, never in an app's name:
  the project kits' and a token minted on its OAuth pages: an AI tool connected through the one MCP's consent page
  (`Token·Created·MCP`) or an app's CLI signed in there or on `/oauth/device` (`Token·Created·Cli`), and the front
  door's tour (`Intro·*`, [tours.md](../006-media/tours.md#telemetry)), and the first-run setup's steps (`Onboarding·Reached`,
  `·Skipped`, `·Completed` and `·Left`, by step, [onboarding.md](../003-accounts/onboarding.md)); all in `PLATFORM_OWN_TELEMETRY_EVENTS` in `packages/telemetry/src/platform-events.ts`), and the All
  Apps help's at www.liveworkspace.app/help (`isPlatformHelpTelemetryEvent` there: `Help·View`, `Help·Helpful` and
  `Help·Unhelpful` by article id, `Help·Searched` by outcome, `Help·Changed·Scope.<scope>` for the app switch,
  [017-help](../017-help/help-centre.md) "Telemetry"), which the ingest takes only for `liveworkspace.app` and only
  from its origin. They follow the signed-in person's `telemetryEnabled` as the site's do, and none goes before it is
  known.
- **What it may send.** The Explorer's events, each with its closed set of type tokens:
  `EXPLORER_TELEMETRY_EVENTS` in `packages/telemetry/src/explorer-events.ts`, and in an app's name
  that app's settings events. The site's emitter (`apps/site/lib/explorer/telemetry.ts`) drops any
  other Explorer event before it is kept (the list and the batching engine load with the first event that may go
  out, and an event tracked before they land waits to be checked, never sent unchecked), and the ingest takes a batch from liveworkspace.app's origin
  (`PLATFORM_TELEMETRY_ORIGINS`) only for these events, in an app's name (and in that app's
  vocabulary) or, for the Explorer's and a shared switch's, in its own. No app's page or Worker key can speak for
  `liveworkspace.app`.
- **Batching.** The same engine as the apps': one request per app every 10 seconds, sooner once 25
  events wait, and at once on page hide (a keepalive fetch, no cookies). Never one request per event.
- **The person's choice.** Signed in, their `telemetryEnabled` setting (the `all` scope every app
  shares, on unless turned off), read with the app's settings once per page; until it is read, a
  few events wait rather than go out unasked. A guest's choice lives in each app's own browser
  storage (`<app>:user-preferences:v1`). On an app's own address the Explorer shares that origin, so
  it reads the guest's `telemetryEnabled` there, as the app's editor does, and sends nothing once it
  is off; a change made in another tab holds from the next event. On liveworkspace.app, which can't
  see that storage, a guest follows the browser. Either way a browser that asks sites not to track
  (Global Privacy Control or Do Not Track) sends nothing.
- **The dashboards.** Each app's checks scan the site's emitter beside the accounts Worker
  (`apps/site/app/telemetry/platform-emitters.ts`), through that app's vocabulary, and read its
  computed types from `EXPLORER_TELEMETRY_EVENTS`; every one has a chart on each app's dashboard.
  All Apps adds `liveworkspace.app`'s own events (the Explorer on All Apps) to its totals.

## The dashboard

`https://www.liveworkspace.app/telemetry` shows **All Apps**. `?app=livediagram.app`,
`?app=liveplanner.app`, `?app=livedocuments.app`, `?app=livedesign.app`, `?app=livehuddle.app`, `?app=liveknowledge.app`, `?app=livesites.app` or `?app=livemanage.app` opens one app's own dashboard, with all of
its tabs, catalogues and explanations. Picking an app on the page updates the link.

- **All Apps** adds every app's events together, in the shape of an app's own dashboard: the three windows (today,
  last 7 days, last 30 days) and the 30-day trend line, then the same tab row. Its **Dashboard** opens with **At a
  Glance**, six cards for every app added up (Events, Avg Daily Visitors, New Visitors, Returning Visitors, Sign-Ups,
  Sign-Ins), each the card an app's Dashboard uses (its number, its arrow against the span before, a sentence, its
  30-day line), then **Apps**, a card an app under its logo: its events and share of them, its new and returning
  visitors and sign-ups, its 30-day line in its accent, and **Open Dashboard**, which picks the app. Its Detail tabs
  are **Events by App** and **Visitors & Accounts** (Apps Compared, its own section below), **Project Kits**
  (liveworkspace.app's own kit events, [../004-index/kits.md](../004-index/kits.md) "Telemetry": Started, Retried,
  Completed and Removed a day, every kit together, with each window's totals), **Front Door Tour** (liveworkspace.app's
  own `Intro` events, [../006-media/tours.md](../006-media/tours.md#telemetry): opened, started, watched to the end and
  failed, with each window's totals, and opened against started and ended against closed early a day), **Onboarding**
  (liveworkspace.app's own `Onboarding` events, [../003-accounts/onboarding.md](../003-accounts/onboarding.md#behaviour):
  the welcome reached and the setup finished, with each window's totals, each step reached, completed, skipped and
  left, what people chose inside the steps (`Onboarding·Selected`), and reached against finished a day), **Explorer
  Controls** (liveworkspace.app's own `Workspace·Selected`, the one Explorer's newer controls, each counted against the
  span before), **Connections** (liveworkspace.app's
  own token events, [021-mcp](../021-mcp/mcp.md) "The app MCPs fold in": AI Tools Connected, `Token·Created·MCP` from
  the one MCP's consent page, and CLI Sign-ins, `Token·Created·Cli` from there or `/oauth/device`, each window's totals
  and both a day; the rows the apps sent in their own names before the fold add in, so the lines carry on, while each
  app's dashboard drops them), **Forum Checks** (the Community
  Forum's server check: today's checks and Neurons against the daily caps, and both a day for the last 30 days, read
  from the Community service's `GET /forum/checks`, which keeps the tally itself, [007-community](../007-community/community.md)
  "The Forum"; the read is made when the tab is opened, not with the page), and **Busiest Events**, the 25 sent most.
  All Apps has no Search: each app's events read in its own vocabulary.
  The same event from two apps counts as one busiest-events row, added up.
- **One app** shows the dashboard that app had before. Every app's dashboard is the same views, in
  `_shared/` in the dashboard's folder (a private folder, so it is no route), filled from that app's
  data in `<app>/`, which only loads when that app is picked.

```
app/telemetry/_all        All Apps' tabs: its Dashboard cards (Overview), Apps Compared's figures, charts and tables
app/telemetry/_shared     the views and their logic, once: AppDashboard, the tabs, cards, charts, rankings
app/telemetry/<app>       the app's data: config.ts, its catalogue, event explanations, retired events, tests
```

`<app>/config.ts` is the whole difference between two apps' dashboards (`TelemetryAppConfig` in
`_shared/app.ts`): its name, the noun for what it makes (document, project, design), its accent, its
category colours, how its events read (`createEventExplanation` over its own sentences), its retired
events, its call-to-action vocabulary, and the charts on each tab (The tabs, below). `<app>/Body.tsx` hands the config to `AppDashboard`,
which gives it to every view through context. The accent itself is CSS: the page wraps the dashboard in
`data-app="<app>"` and `telemetry.css` sets that app's brand scale under it. Anything portalled out to
`<body>` (a stack's modal) copies the `data-app` of the card that opened it, so it wears the same accent
rather than falling back to the default sky (Work Tracker #588). The views draw with the shared design system,
`@liveworkspace/ui` (buttons, fields, tooltips, hover cards, menus), and import their glyphs (`Glyph`,
`CloseIcon` and the rest, which `@livediagram/ui` re-exports from `@liveworkspace/ui`) and brand marks
through `@livediagram/ui`. The shared views are tested against
every app's config (`_shared/test-apps.ts`).

**The tabs.** Under the window panel sits one tab row, the same on All Apps and on every app. **Dashboard** (and,
for an app, **Search**) stand on their own at the left; every other view is a closer look at one area, in a bar
titled **Detail**. **A tab an area**: an area is found by its name in the row, never by scrolling a longer page.
(Until November 2026 four tabs gathered the areas as sections: Features, Pages & Help, Community and Health; Pages &
Help alone held three.) An app's Detail tabs, in order: **Editing**, **Palette**, **Modes**, **Look & Feel**,
**Settings**, its people tab (**Facilitation**, or **Discussion & Teams**: the config's `teamwork`), **Explorer**,
**Community**, **Connections**, **Pages**, **Help**, **Tours & Prompts**, **Exceptions**, **Timings** (the editor's)
and **Web Vitals** (each site's page loads). A tab an app has nothing for is left out rather than shown empty: Modes
for liveplanner, which has no canvas modes, Palette and Modes for livesites, whose sites have no element palette (its
config's `palette.tabs` is empty, and `canvasStyles: false` leaves the Canvas Styles ranking out of Look & Feel),
and Explorer for every app but liveplanner, whose Explorer charts sit on
its Dashboard. Every app has Community, the same view over its own categories. The keys, their order and which an
app shows are `DETAIL_KEYS` and `detailTabs` (`_shared/view-keys.ts`, `_shared/detail-tabs.tsx`). From a tablet up the
Detail bar **wraps** onto further rows, so no tab hides behind a chevron; on a phone it is one row that scrolls
sideways, with chevrons. A stack's **See also** names a tab: following it opens that tab at its top. Only the
Dashboard's code ships with the page; each other tab's loads on its own, fetched while the browser is idle.

**Naming an app.** Wherever the dashboard names an app (the chips, a legend entry, a scope picker, a table row, a
card) it shows the app's logo: its prism and its wordmark with "live" in its accent (`AppBrand`), and liveworkspace.app
its own slate wordmark. Never the bare address. A chart's tooltip, which is plain text, spells the name as the logo
does (`livediagram`).

**The window.** Today, Last 7 days and Last 30 days are the three windows, picked on the panel at the top, and
every number under it follows the one picked. The page holds the window, not each dashboard, so picking another
app (or All Apps) keeps it: a switch never starts again at Last 7 days. A reload does, since the window is in
neither the URL nor storage. There is no 90-day window: the events are kept 60 days.

**Loading.** The page never goes blank while numbers load: on the first visit, on picking an app
whose summary hasn't come yet, and while that app's own dashboard code downloads. The header, the
app chips and the closing note stay put, and where the numbers go a skeleton holds their shapes in
the layout they will take: the three window tiles and the trend chart, then the tab row and the Dashboard tab's
grid of metric cards (for All Apps, At a Glance's six and a card an app). The skeleton reserves the heights of the panel and tabs above the fold, so
nothing above the cards moves when the data lands. It is static markup with a gentle pulse that
stops under reduced motion, and it is marked busy for assistive tech. An app's earlier numbers are
not kept on screen dimmed in the meantime: the two dashboards are different shapes, and another
app's numbers under the new app's chip would read as the new app's. A summary already fetched shows
at once, and changing the window or tab never fetches, so neither shows the skeleton. A failed fetch
keeps its own message.

The numbers come from `GET /api/telemetry/summary?app=all|<an app in TELEMETRY_APPS>`, built from
one read of the day counts over the last 59 days (the last 30, and the 30 before them for the trend
arrows). It reads one row per day and event, never the events themselves, so its cost follows how
many kinds of event arrive, not how many. Each window carries `byApp`, and the daily series carries `byApp` too. `audience` keeps the five audience
events per app, not merged (`packages/telemetry/src/audience.ts`): each app's 30-day series of each, and each
window's and its previous span's counts, folded in the same pass. The response is
cached at the edge for 5 minutes per filter, so a traffic spike on the public page is answered from
the cache, not D1. In development the cache is off.

### Apps Compared

All Apps' comparison of the apps, in place of the per-app cards it had until November 2026. Each block reads the
window above and compares it with the same number of days just before it.

1. **Events by App.** One chart of every app's daily events over the 30 days, each app's line in its own accent,
   with a dashed Total; the window is shaded. A legend entry per line hides or shows it (hiding the Total spreads
   the apps' lines over the chart). Under it, a table: each app's events in the window, its share of them, its
   change against the span before, and its events per visit, then liveworkspace.app's own events (the Explorer and
   Settings on All Apps, accounts made and signed in to there) when it has any, and the Total. An app's name opens its dashboard.
2. **Visitors and Accounts.** For All Apps (every app added up) or one app, picked beside the title: six tiles
   (Avg Daily Visitors, New Visitors, Returning Share, Sign-Ups, Sign-Ins, Sign-Ups per 100 New), each with its
   arrow against the span before where it has one; a chart of new and returning visitors per day and one of
   sign-ups and sign-ins per day, the window shaded; new accounts and real sign-ins by method
   ([How people sign in](#how-people-sign-in)); new visitors as likely real and likely bots
   ([Likely real and likely bots](#likely-real-and-likely-bots)); and a table comparing every app, whatever the pick: Avg Daily
   Visitors, New, Returning, Returning Share, Signed In of Returning, Sign-Ups, Sign-Ins and Sign-Ups per New, with
   the Total. A "What These Count" note under it says what each number is, as below.

Every chart hides its drawing from a screen reader and carries the same numbers as a table of its days; its tooltip
(Tooltips, below) lists every line's count for a day. With nothing counted in the 30 days, a block says so instead of drawing flat
lines. On a phone the tiles go two to a row and the tables scroll sideways inside their card; the page itself never
does, so a screen reader's table and caption are clipped inside their card, never by the page.

What the numbers are, all from events every app already sends, per app:

| Number               | From                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New visitor          | `Participant·Created`: a browser new to the app (a guest identity it has not had)                                                                                         |
| Returning visitor    | `Participant·Returned·Anonymous` / `Authenticated`: a browser that has been before, on a later UTC day, at most once a day (`createDailyReturn`), as a guest or signed in |
| Visit                | New plus returning: one browser on one UTC day. A day's visits are the browsers that opened the app that day; over 7 or 30 days a browser counts once a day               |
| Avg Daily Visitors   | Visits over the window's days. Today is a day still running                                                                                                               |
| Returning Share      | Returning visits of all visits                                                                                                                                            |
| Sign-up              | `Session·SignedUp`, from the app's api: an account the app has never seen finishing sign-in (one made on another app counts as new here)                                  |
| Sign-in              | `Session·SignedIn`, from the app's api: any other finished sign-in, never a token refresh                                                                                 |
| Sign-Ups per 100 New | Sign-ups for each 100 new visitors: a rough conversion, which can pass 100, since a returning guest may sign up too                                                       |
| Events per Visit     | The app's events over its visits: how much each visit does                                                                                                                |

The Total adds the apps: a person who joins two apps is two sign-ups, and a browser using two apps is a visitor to
each. Browsers that turned telemetry off or ask sites not to track send no visits, while the apps' servers still
count sign-ups and sign-ins, so the ratios lean high; clearing a browser's storage makes it new again.

**No unique people, by design.** There are no weekly or monthly unique visitors and no DAU/MAU stickiness: telling
two days' visits from the same browser apart from two browsers would need an id kept per person (or per browser)
across days, and events carry no identity (What an event is). Returning Share stands in for stickiness: how much
of the traffic is browsers coming back. No table is added for this section: the
summary reads these five events, and the three that split them, from the day counts it already reads.

### Tooltips

Every chart on the dashboard (the window panel's trend line, a metric card's line, a chart stack's lines, Search's
charted metric, Apps Compared's three charts, and a timing card's bucket bars and daily p75 line) answers hover,
touch and the keyboard the same way, through one shared hover model and one tooltip. The events table's
sparklines stay plain: dozens of them sit in a table, and the row already carries its numbers.

Until November 2026 each day was its own hover card: 30 invisible columns per chart, each a separate trigger, so
crossing the chart closed one card and opened the next (a flash at every day), the card hung off the whole column
above or below the chart rather than beside the data, nothing marked which day or point it was about, a
multi-line day was one run-on sentence ("livediagram.app 120 · liveplanner.app 45 · ..."), the columns took no
keyboard focus, and a phone needed a long press on a sliver of the chart.

- **Snapping.** Anywhere over the plot snaps to the nearest day (or, on a bar chart, the column whose band holds
  the pointer); there is no dot to aim at. A thin vertical crosshair runs through the day, and every line shown
  gets a filled dot at that day's value, ringed in the card's background so it reads on any line. On a bar chart
  the hovered column's band is tinted and the others dim slightly.
- **One tooltip per day.** Its heading is the day ("Tue 10 Nov", in the reader's locale, UTC like the axis) or
  the bucket ("100 to 250 ms"). Each line is a row: its colour swatch (dashed for a dashed line), its name, its
  count with thousands separators, and its change against the day before ("+12%", "−5%", "New" from nothing,
  "Flat"), smallest-print grey so the counts lead. Rows are sorted by count, largest first. A chart whose lines
  add up shows a **Total** row under a rule (Events by App's Total line is that row; New and Returning add to
  Visits); a chart whose lines don't (sign-ups and sign-ins, a stack's members) has none. A day without a reading
  (a p75 day with too few timings) says "No Reading".
- **Placement.** The tooltip sits beside the crosshair, to its right, and flips to its left when it would leave
  the viewport, so it never covers the day's points; where neither side has room (a phone) it sits above the
  chart, or below when the chart is at the top of the screen. It is portalled to the page so no card clips it,
  wears the chart's app accent, and moves by transform only, gliding between days (none under reduced motion).
  Moving within one day changes nothing on screen.
- **Pinning.** A click pins the tooltip on its day, so the pointer can move onto it; a second click, a click
  elsewhere or Escape lets it go. A chart inside a card that opens on a click (a chart stack's head) doesn't pin,
  so the click still opens the card.
- **Series emphasis.** Hovering or focusing a legend entry, or hovering a row of a pinned tooltip, emphasises
  that line: its dot grows, its row is bold, and the other lines fade.
- **Touch.** A tap shows the day under the finger; dragging along the chart scrubs day by day while the page
  still scrolls vertically; the tooltip stays after the finger lifts until a tap elsewhere.
- **Keyboard.** Each chart is one tab stop. Focus shows the latest day; Left and Right step a day, Home and End
  go to the first and last, Up and Down move the emphasis through the rows, Escape closes. A screen reader hears
  the focused day read out once per step (a polite live region: "Tue 10 Nov. livediagram.app 120, up 12%. ...
  Total 165."); a chart that carries a table of its days keeps it.
- **Look.** The tooltip is the design system's hover-card surface (white with a slate border, the dark chrome's
  slate 800 in dark mode), the crosshair a slate hairline, every label in Title Case, the counts tabular figures.

## Where sign-ups come from

Each app's sign-ups are counted by the channel that first brought the browser to that app: Product Hunt, a
comparison page, a shared item, a connector directory and the rest. It is **first touch**: the
first landing is kept and never overwritten by a later visit, and it is counted once, when the app's api counts the
sign-up. It stays inside what an event is: the dashboard sees a channel token from a closed list, never the raw
campaign, source or address, and no identity.

```
packages/attribution                     @liveworkspace/attribution: the cookie, the boot script, the channels
<app>/apps/marketing/app/layout.tsx      the capture on each product's marketing pages
<app>/apps/editor/app/layout.tsx         the capture on each editor's pages: share links, embeds, /join, /new
liveworkspace/apps/site/app/layout.tsx   the capture on liveworkspace.app, which carries it to the apps
<app>/apps/api/src/auth/session-telemetry.ts   the count, beside Session·SignedUp
```

**What is kept.** On a browser's first landing on a page that captures, one inline script in the head (before the
silent sign-in's, so a bounce never loses the address) reads:

| Field      | From                                                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `source`   | `utm_source`                                                                                                                                                                                |
| `medium`   | `utm_medium`                                                                                                                                                                                |
| `campaign` | `utm_campaign`                                                                                                                                                                              |
| `ref`      | `ref`                                                                                                                                                                                       |
| `referrer` | `document.referrer`'s host, only when it is another site's (the page's own host leaves it empty)                                                                                            |
| `landing`  | what the page is: `share` (a share link, `?s=`, or a `/<kind>/shared` path), `embed`, `comparison` (`/alternatives`, `/compare`), `invite` (`/join`), `template` (`/templates`), else empty |

Each value is lower-cased, anything outside `a-z 0-9 . _ -` becomes `-`, and it is cut at 64 characters. They are
kept in one first-party cookie, `lw_first_touch` (path `/`, 90 days, SameSite=Lax, Secure on https, not HttpOnly
since the page writes it), scoped to the app's registrable domain (`www.livediagram.app` writes it for
`livediagram.app`, so bare and `www.` share it; a dev port's `localhost` keeps it to the host). A landing with nothing to say is still kept (as `d=1`), so it counts as `Direct`. A browser that has
the cookie is never written again, so a later visit with other parameters changes nothing. A cookie rather than
storage, because the one moment that reads it is the app's own api at `/api/auth/callback`, on the same address.

**Only where telemetry may count.** The capture follows the same consent as every event: nothing is kept when the
browser asks sites not to track (Global Privacy Control, or Do Not Track `1`), when the app's own preferences in
this browser have telemetry off (`telemetryEnabled: false` under the app's preferences key, the key its editor
and public sites read), in a frame (an embed on another site captures nothing, since a cookie there would be a
third-party one), for a crawler or an automated browser, or when the build's telemetry is off
(`NEXT_PUBLIC_TELEMETRY_ENABLED`). A person who later turns telemetry off keeps no new first touch, and the
cookie they have is deleted on the next page that captures; the server sends nothing at all when the api's own
telemetry is off.

**Consent first (owner, 2026-12-18, Work Tracker 1946).** Neither the first-touch cookie nor the app's
`<app>:v2:last-active-day` stamp ([Returning visitors](#the-explorer-on-liveworkspaceapp)) is strictly necessary, so
neither is kept until the person accepts them in the **cookie choice**, a small notice in a bottom corner of each site's public pages and
editors (below). The choice itself is kept in a strictly necessary cookie, `lw_consent` (`1` accepted, `0` declined; path `/`,
a year, SameSite=Lax, Secure on https, on the registrable domain like the first touch), per site: each app and
liveworkspace.app ask on their own, since they share no parent domain. Until there is a choice:

- the boot script still reads the landing (and takes a carried `lw_ft` out of the address), but holds it in the
  page's memory only; Accept writes it then (`window.__lwFirstTouch()`), so the first landing is still the one kept
  when the person accepts on it or on a page reached from it without a reload. A `lw_first_touch` cookie a browser
  already holds from before the choice is taken back into memory and deleted, and written again only on Accept;
- the daily-return gate (`createDailyReturn`) reads and writes no stamp, so it reports nothing.

Decline keeps nothing: the first touch is dropped, any `lw_first_touch` cookie and every `*:v2:last-active-day` key
on the origin are deleted, and neither is written again while the choice stands. Accept keeps both from then on.
The person's events opt-out wins over the choice, and is honoured before the choice is even asked: where it is off
(the app's preferences in this browser; on liveworkspace.app the signed-in account's `telemetryEnabled`, which the site
mirrors into `liveworkspace:telemetry-choice:v1` once it reads it, and the app's preferences on an app's address),
or the browser sends Global Privacy Control or Do Not Track, the notice is never shown, nothing is kept even after an
earlier Accept, and a `lw_first_touch` cookie already there is deleted.

**The cookie choice.** One component, `ConsentNotice` (`@liveworkspace/ui/consent`), drawn by the header of every
public page: each product's marketing pages, help centre and dashboard (the shared `SiteHeader`) and liveworkspace.app
(the site's `Header`). It is a small card floating in the bottom-left corner, out of the page's flow (owner,
2026-12-18: "tiny and at the bottom of the site"): it moves nothing on the page, has no overlay, timer or nag, and
never blocks the scroll or a click outside it. On a desktop it is about 340px wide and 74px tall, 16px in from the
corner: one short sentence ("May a cookie note which link brought you here?") on one line, then the privacy policy's
cookie section (**Privacy**, staging's own policy on a staging address) and **Accept** and **Decline**, the same size and the same style, side by side. On a
phone or a window under 640px it is inset 12px from the sides and bottom (above the home indicator, `safe-area-inset-bottom`),
one row about 54px tall: the sentence and Privacy on two lines beside the two buttons. It sits clear of the share rail
(middle of the right edge) and the toasts (bottom centre, above it), and below every menu, popover and dialog
(`--z-chrome`), so a menu or a dialog opens over it. It enters with a short fade and rise (none under reduced motion),
its region is announced politely (`aria-live="polite"`), and Escape never chooses: it only closes the notice when
Cookie settings reopened it, keeping the choice. Whether it shows is decided before the first paint, by the boot
script's `data-lw-consent` on `<html>` (`ask`, `granted`, `denied`, or `off` where nothing is kept), so server HTML is
the same for everyone. The editors draw the same notice too (owner, 2026-12-18), in the same corner lifted clear of
their bottom chrome: above the tab bar on a desktop (56px up), and on a phone above the tab bar and the corner's
Undo, zoom and tools row (112px up), never over a palette flyout or a menu. An editor's sheets and dialogs live
inside its root's stacking context, so while any modal is open (`aria-modal="true"` or an open `<dialog>`) or a start
sheet is up (the shared `setStartPanelOpen`, which marks `<html data-lw-sheet-open>`), the notice steps aside, and it
comes back when they close (`@liveworkspace/ui/consent-cover`). The choice is the address's one
`lw_consent`, so someone who chose on the product's public pages is not asked again in its editor, and the other way
round. It is never shown:

- in an embed: in a frame the boot script returns before marking anything, and an embed opened in its own tab
  (`/embed/…`) is marked quiet (`data-lw-consent-quiet`, the boot script's `quietPaths`), since an embed is one
  item's view sized to its frame or tab and a notice would cover it. Nothing is kept there until a choice is made
  elsewhere on the address;
- while the page is full screen (presenting, a call's full-screen view): `html:has(:fullscreen)` hides it, and a
  presentation overlay covers the page anyway.

A share link's view is the editor's own layout, so it asks like any other editor page: it is the landing the `share`
channel counts.

**Changing it.** In every app's Settings › Privacy, **Cookie Choice** shows the choice that stands with Accept and
Decline beside it, changed in place (`CookieChoiceControl`). **Cookie settings** in every public footer (the shared
`SiteFooter`, the site's `Footer`) and in the privacy policy's cookie section opens the same notice again in its corner, saying what is chosen now in a few words
("You allowed the cookie."), the choice in force pressed and a close button (Keep my choice), at the first ask's size, and moves focus to it (Escape or Close returns it to the opener); the choice made there replaces the last one at once (Decline deletes what Accept kept).

**Across the apps.** Each app is its own site (livediagram.app, liveplanner.app and the rest share no parent
domain), so no cookie can follow a person from one to another, and the sign-in pages served on an app's
address never pass the app's own cookies to the accounts Worker ([accounts.md](../003-accounts/accounts.md#signing-in-on-the-apps-own-address)).
So the first touch travels in the link instead: on a page that captures, a click on a link to another of
liveworkspace's sites (any of `@liveworkspace/sites`' ids, bare or under a subdomain; any `localhost` port in
development) adds `lw_ft=<the kept first touch>` to it, unless it already has one, it is a tagged link that speaks for
itself (with `utm_source` or `ref` of its own), or the browser has none to carry. The page that opens adopts it as its own first touch when it has none, and takes `lw_ft` out of its
address (`history.replaceState`) so a copied link doesn't pass it on. That is how a visitor who lands on
liveworkspace.app from Product Hunt, signs up there and then opens livediagram from the apps list counts as a
Product Hunt sign-up in livediagram. A landing on an app straight from another of the sites, with nothing
carried, is `CrossApp`.

**The count.** When the app's api counts a `Session·SignedUp` (an account the app has never seen finishing sign-in,
clicked or silent, as above), it reads the `lw_first_touch` cookie the callback request carries and sends
`Session·Attributed·<Channel>` in the same batch. `Session·SignedUp` itself is unchanged, so every count of
sign-ups stays as it was, and every sign-up has exactly one `Session·Attributed`, so the channels add up to the
sign-ups. Both are server-only events (`SERVER_EMITTED_EVENT_PAIRS`): a browser batch can't send them. A sign-in
of an account the app already knows sends no channel. The cookie is left to expire: it is read only at a sign-up.

**The channels.** `signupChannelOf` reduces a first touch to one token, the first rule that matches:

| Channel       | When                                                                                                                                                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ProductHunt` | the source is Product Hunt (`producthunt`, `product-hunt`, `ph`), or the referrer is `producthunt.com`                                                                                                                |
| `Directory`   | `utm_medium=directory`, or a source naming a connector or software directory (an MCP registry, Smithery, Glama, PulseMCP, the Chrome Web Store, AlternativeTo, G2, Capterra, SaaSHub, a `directory` or `marketplace`) |
| `Email`       | `utm_medium` `email` or `newsletter`, or a source of either                                                                                                                                                           |
| `Paid`        | `utm_medium` `cpc`, `ppc`, `paid`, `paid-social` or `display`                                                                                                                                                         |
| `Social`      | a source or referrer that is a social site (X and `t.co`, LinkedIn, Reddit, Facebook, Instagram, YouTube, Hacker News, Bluesky, Mastodon, Threads, TikTok)                                                            |
| `AI`          | a source or referrer that is an AI assistant (ChatGPT, Claude, Perplexity, Gemini, Copilot)                                                                                                                           |
| `Search`      | a source or referrer that is a search engine (Google, Bing, DuckDuckGo, Ecosia, Yahoo, Brave, Kagi, Yandex, Baidu)                                                                                                    |
| `Campaign`    | any other `utm_source` or `ref`                                                                                                                                                                                       |
| `Share`       | landed on a share link                                                                                                                                                                                                |
| `Embed`       | landed on an embed (opened in a tab of its own)                                                                                                                                                                       |
| `Comparison`  | landed on a comparison page                                                                                                                                                                                           |
| `Invite`      | landed on a team's `/join`                                                                                                                                                                                            |
| `Template`    | landed on a template page                                                                                                                                                                                             |
| `CrossApp`    | the referrer is another of liveworkspace's sites                                                                                                                                                                      |
| `Referral`    | any other referrer                                                                                                                                                                                                    |
| `Direct`      | a first touch with none of the above                                                                                                                                                                                  |
| `Unknown`     | no first touch at all: telemetry was off or the browser asked not to be tracked when it landed, or it signed up from a page that doesn't capture                                                                      |

A tagged link wins over where it landed (a launch post's link to a marketing page is `ProductHunt`), and where it landed
wins over the referrer (a comparison page found through Google is `Comparison`, a share link pasted in a chat
`Share`). The rules are the package's, tested once (`packages/attribution`), and the list is closed, so a new
channel is a change there and in the dashboard's members.

**On the dashboard.** All Apps' Visitors & Accounts tab has **Sign-Ups by Source** under its table: for the window
above, every app added up, each channel's sign-ups, its share of them and
its change against the span before, largest first, with the Total; a channel with none in both spans is left out.
Each app's **Pages** tab (where its landing pages and calls to action are) opens with a **Sign-Ups by Source**
stack: one member a channel. Both read the day counts the summary already reads (`Session·Attributed·*` rows), so nothing is added
to the service, its query or its tables.

## How people sign in

Which way in people choose: an emailed code, Google or GitHub (Work Tracker 2076, Work Tracker 2099).

**What is counted.** Two things, each once, and only when someone used a method:

- **A new liveworkspace account**, by the method that made it, wherever it was made: from an app's sign-in or on
  liveworkspace.app itself.
- **A sign-in to an account that already existed**, by the method used that time, wherever it was. Making an account is
  a sign-up and not a sign-in as well.

Opening an app with a liveworkspace session already open uses no method, so it counts nothing, the first time in that app
or any other. Connecting Google or GitHub in Settings or the welcome is not a sign-in and counts nothing.

**Why the totals differ from the Sign-Ups and Sign-Ins tiles.** The tiles count per app: an account's first time in each
app is a sign-up there, and every arrival after it a sign-in, with a method or not. The methods count per account and per
real sign-in. Someone who joins through livediagram with Google and then opens liveplanner is two sign-ups on the tile and
one under Google. Someone who joins on liveworkspace.app and opens no app is none on the tile and one here. Neither number
is a share of the other, so the method charts have a total of their own and say so.

**Where it is counted.** The accounts Worker, the one place every account and session is made
([Counting how people sign in](../003-accounts/sign-in.md#counting-how-people-sign-in)). It sends, after the response:

| Event                              | When                                             |
| ---------------------------------- | ------------------------------------------------ |
| `Session·AccountCreated·<Method>`  | A liveworkspace account was made                 |
| `Session·AccountSignedIn·<Method>` | Someone signed in to an account they already had |

| Token     | Shown as  | When                                                                                  |
| --------- | --------- | ------------------------------------------------------------------------------------- |
| `Email`   | Email     | The person typed the emailed code                                                     |
| `Google`  | Google    | They came back from Continue with Google                                              |
| `GitHub`  | GitHub    | They came back from Continue with GitHub                                              |
| `Unknown` | Not Known | The account or sign-in is real, but the method couldn't be read, or isn't in the list |

The list is `@liveworkspace/auth-client/sign-in-methods`: another way to sign in (Apple, say) is one more entry there,
and the accounts Worker, the service and the dashboard take it from it. **The method is the one used that time**, never
another provider the account has connected.

**In whose name.** The app whose sign-in it was, with that app's key. On liveworkspace.app itself, or from a client that
is no app's, it is `liveworkspace.app`. The platform has no key, so the service takes these two events, and nothing
else, in its name from a Worker that proves itself with any app's key. They are one shared list
(`ACCOUNT_METHOD_EVENTS`, `@liveworkspace/telemetry`), not part of any app's vocabulary, and only a Worker may send them.

**Counting never holds up a sign-in.** It is one push to a list in memory while the account or session is made. Finding
the app and sending the batch happen after the response, bounded at two seconds, and a failure ends in nothing counted,
never in a failed sign-in.

**With telemetry off** (no `TELEMETRY_URL` on the accounts Worker, or `TELEMETRY_ENABLED` off on the service) nothing is
held, or nothing is stored. A person's own switch turns off what their browser sends. It doesn't reach the counts only a
server can make, sign-ups and sign-ins among them, as Privacy and What We Collect say.

**Privacy.** Only the method's token and the app's name are sent and stored: never an address, an account, a session or a
provider's id.

**On the dashboard.** Visitors & Accounts has **Sign-Ups by Method** and **Sign-Ins by Method** side by side: a bar of
the shares, then a row a method with its count, share and change against the span before, in the list's order, and the
Total. Under them a line says what the total means and why it isn't the tile's number.

- **Shares** are of Email, Google and GitHub together. Not Known is a row only when there is one. It is in the Total, with
  no share and no part of the bar.
- **The app picker.** All Apps is every account and sign-in, liveworkspace.app's own included. An app is the accounts made
  from its sign-in and the sign-ins started there. So the apps don't add up to All Apps: what is missing was on
  liveworkspace.app, and the line under the charts gives its number.
- **Each app's Pages tab** has the same two as stacks, for that app, with the same meaning in their blurb.

**When it began.** The events are new, so a day counted the old way is never mixed in. The old ones
(`Session·SignedUpWith·*` and `Session·SignedInWith·*`, sent by each app's api for a short while in December 2026, with an
Already Signed In that hid which method people prefer) are retired: nothing reads them but the check for when the new
count began, and each app's dashboard drops them. While the 30 days reach behind the first day counted this way, a line
under the charts, and in each app's stacks, names that day. A change shows a dash when the span before wasn't wholly
counted this way.

Each method has one colour and one dash in both places, whatever the app's accent, at least 3:1 on the card in light and
dark (`_shared/split-lines.ts`): Email blue and solid, Google orange, GitHub violet, Not Known neutral. A stack's legend
shows the dash, so crossing lines never rely on colour alone.

## Likely real and likely bots

How many new visitors are people (Work Tracker 2087). **An estimate**: a bot that hides itself well counts as real, and
the dashboard says so.

**The event.** Where a page counts `Participant·Created` it also sends `Participant·Judged·Real` or `·Bot`.
`Participant·Created` still counts everyone, so New Visitors and its history don't change.

**The signals.** The browser is judged first, then the request that carries the event, in this order:

1. **The browser says so.** `navigator.webdriver` is set, or the user agent names a crawler, a link preview, an audit or a
   headless browser. This is the one shared check (`@liveworkspace/sites/automated-browser`), which the silent sign-in
   and the first touch use too, so the three agree. A bot by this stays a bot.
2. **Cloudflare's score**, on a request that has one (Bot Management, an Enterprise add-on): 1 to 29 is a bot, 30 to 99
   a person. None, or 0 (not scored), changes nothing.
3. **Two weak signals together**: a data centre's network, no `Accept-Language`, a user agent no browser sends.

No single weak signal makes a bot. A person on a VPN is a normal browser on a data centre's network: one signal, so
real.

**Our own automated tests are bots.** A browser Playwright drives sets `navigator.webdriver`. One driven another way
against the live sites adds `LiveworkspaceBot/1.0` to its user agent (`OWN_TEST_BROWSER`), the one name for all of them.

**Privacy.** The service judges the request in memory and drops it. Only `Real` or `Bot` is stored: no user agent,
network, address, score or id is kept, logged or put in an error. Any other type a page sends is replaced by the
service's own answer.

**On the dashboard.** Under the methods: **New Visitors, Real or Bot**, the same bar and rows, and a daily chart of both.
The two and Not Known add up to New Visitors: Not Known is the days before this shipped, and a visitor whose word didn't
arrive. The service keeps no more words than a batch has new visitors, so the split can't pass its total. Each app's
**Pages** tab has the same as a stack.

**Returning visitors aren't split.** A returning visitor kept this browser's storage to a later day; automation starts
afresh each run, so it counts as new each time and hardly ever as returning.

## Retention

A daily cron (03:17 UTC) deletes events older than 60 days, and the day counts of every UTC day before
the one 60 days back (that day and older are outside the dashboard's 59). In the same run it counts yesterday again from its events and replaces yesterday's
day counts with that, in one transaction: if anything ever wrote one without the other (the seconds
during a deploy between the migration and the new code, when the old code still writes only events),
the counts heal by the next morning.

## Running it locally

```sh
cd liveworkspace/apps/telemetry
corepack pnpm dev                     # the API, http://localhost:8790/api/telemetry
```

Its `dev` script makes `.dev.vars` from `.dev.vars.example` when there is none (never over one) and applies the
local migrations before it starts ([sign-in.md](../003-accounts/sign-in.md#local-clients)).

Development accepts events from any `localhost` page. Point an app at it with
`NEXT_PUBLIC_TELEMETRY_URL=http://localhost:8790/api/telemetry` (and `TELEMETRY_URL`, plus the dev key
from `.dev.vars`, for its Workers). The dashboard is the site's: `corepack pnpm dev:workspace` from
the repo root runs the site with this Worker behind it, at http://localhost:3000/telemetry.

## Which apps send

livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livemanage send events, and each has
its own dashboard data under `apps/site/app/telemetry/<app>/` (`livediagram/`, `liveplanner/`, `livedocuments/`,
`livedesign/`, `livehuddle/`, `liveknowledge/`, `livesites/`, `livemanage/`). Each folder's tests read that app's source: every event an emitter can send must be
in its vocabulary and have a chart (`metric-emitters.test.ts`, `computed-emitters.ts`), and every
event has an explanation (`event-explanation.test.ts`). An event of a removed feature goes in the app's
`retired-events.ts`, and the dashboard drops it before any chart (`_shared/retired-events.ts`). livehuddle's checks also
run the other way round: every chart must count something its source can still send ("every chart has a sender"), so a
feature that leaves takes its charts with it. They run the other way for sentences too: every exact explanation key must be an event the emitter scan finds being sent (a computed site's values, in `computed-emitters.ts`, count; a site that only samples an open set, such as help slugs, exempts its category and action) or a named retirement in `retired-events.ts`, or an entry in its `KEPT_AS_HISTORY` list for rows that still read (Work Tracker 602).

The scan (`emitter-scan.ts`) reads a `track('A', 'B', 'C')` call and its forwarding helpers, a shared package's bound
track called on its bindings with the category written out (`avatarBindings.track('UI', 'Changed', 'AvatarStatus')`),
and each Settings catalogue row, including one built by a helper or spread from a shared base, whose kind it reads from
the row's event (an on/off pair is a toggle, a lone `changed` a slider; `emitter-scan-settings.ts`). Each app's scan
adds what the platform sends in its name (`platform-emitters.ts`): the accounts Worker, the Explorer and the Community
page on liveworkspace.app, the shared browser client, editor and UI packages, and the shared help centre. A shared
package's emit counts for an app only when the app's code reaches its file through its imports (`shared-reach.ts`), so
the shared spotlight sliders are not liveplanner's events, which mounts no spotlight. The shared packages are read with
the app's own code beside them, so an emit a shared hook makes with the app's values resolves to them (`const schedule =
useDebouncedCanvasTelemetry(); schedule('k', 'BackgroundColor')` reads as Canvas·Changed·BackgroundColor for each app
that calls it). A package
only one product uses lives in that product's folder and its own scan reads it (livehuddle's Avatar mode,
`@livehuddle/avatar`, since Work Tracker #650).

An app whose palette is not the diagram one gives its config `palette.cards`, one ranking card per palette category in
the palette's order, and the shared Palette section shows those (livehuddle's Space categories); without it the
section shows the diagram palette's Shapes, Tools, Components, Devices and Icons.

## Deploys

CI's deploy ships it ([docs/ci.md](../../../../docs/ci.md#deploys) at the repository root): staging on every push to `main`, production through the manual gate, both on the liveworkspace Cloudflare account. The Worker is in the first tier, so its D1 migrations (`apps/telemetry/migrations`) apply before its
code, and it takes the route `liveworkspace.app/api/telemetry*` only, so the rest of the zone is untouched. The
databases are `liveworkspace-telemetry` and `liveworkspace-telemetry-staging`, with their ids in
`apps/telemetry/wrangler.toml`. The dashboard ships with the site ([site.md](../010-site/site.md)).

Secrets are set once per environment by `corepack pnpm keys install` or a deploy's top-up (liveworkspace/docs/specs/001-platform-scope/service-keys.md) and survive every deploy: one key per app,
`TELEMETRY_KEY_LIVEDIAGRAM`, `TELEMETRY_KEY_LIVEPLANNER`, `TELEMETRY_KEY_LIVEDOCUMENTS`,
`TELEMETRY_KEY_LIVEDESIGN` and `TELEMETRY_KEY_LIVEHUDDLE` (each generated), with the same value as that app's api and mcp
Workers' `TELEMETRY_KEY`. The apps reach the service over HTTPS, not a service binding.

## Adding an app

1. Add its site to `TELEMETRY_APPS` and its origins to `TELEMETRY_APP_ORIGINS` in
   `packages/telemetry/src/apps.ts`. Its vocabulary must take the Explorer's events
   (`EXPLORER_TELEMETRY_EVENTS`), which its dashboard then charts.
2. Add its vocabulary to `apps/telemetry/src/vocabularies.ts`, and a `TELEMETRY_KEY_<APP>` secret to
   `src/env.ts` and `appKey`.
3. Add its dashboard data under `apps/site/app/telemetry/<app>/`: a `config.ts` (a
   `TelemetryAppConfig`), its catalogue and explanations, and a `Body.tsx` that hands the config to
   `AppDashboard`, which the page loads when the app is picked. Add the config to
   `_shared/test-apps.ts` so the shared views' tests run against it, and its brand scale to
   `telemetry.css`.
4. In the app, send batches as above, and allow `https://www.liveworkspace.app` in its CSP
   `connect-src`.

An app registered before its launch ([Registered before launch](../002-architecture/integrating-an-app.md#registered-before-launch))
goes in `HELD_TELEMETRY_APPS` instead of `TELEMETRY_APPS` for step 1: the service stores its events and takes its
key, and the dashboard's app picker and All Apps view, which read `TELEMETRY_APPS`, leave it out, so step 3 waits
for its launch. No app is held today. liveknowledge was never held: it joined `TELEMETRY_APPS` at its registration,
with a dashboard started from livedocuments' (its fork emits the same events today), checked against its own
api-schema's vocabulary (`@liveknowledge/api-schema`); its checks read no help edition, as it has none yet. livesites
was never held either, so the app picker and All Apps have counted it since: it joined `TELEMETRY_APPS` at its registration
([livesites's platform registration](../../../../livesites/docs/specs/016-platform/platform-registration.md)), with a
dashboard at `apps/site/app/telemetry/livesites/` started from livedesign's, checked against its own api-schema's
vocabulary (`@livesites/api-schema`) and its settings catalogue (`@liveworkspace/settings/catalogues/livesites`). Its
events arrive once its Workers deploy at its launch, with the `TELEMETRY_KEY_LIVESITES` the deploy's service-key top-up
sets on its api, accounts, the one MCP and telemetry. livemanage joined the same way
([livemanage's platform registration](../../../../livemanage/docs/specs/016-platform/platform-registration.md)), with a dashboard at
`apps/site/app/telemetry/livemanage/` and a vocabulary that names the kind of thing done and never a feeling, a rating or a
person ([its telemetry](../../../../livemanage/docs/specs/017-telemetry/telemetry.md)). livehuddle was: it launched (Work Tracker #189) before its dashboard was
built, and moved into `TELEMETRY_APPS` with its dashboard (Work Tracker #400). It is checked against its own
api-schema's vocabulary (`@livehuddle/api-schema`). Its dashboard has no MCP or CLI views, and its checks leave
out livehuddle's `apps/mcp`, `apps/cli` and `packages/agent-verbs`: livehuddle drops its MCP server and CLI
(Work Tracker #562, #563), so their events get no charts.

## Performance

- **Ingest**: one D1 batch per request: an insert per event, and one count update per distinct event
  in the batch (the batch's events are added up first, so 100 of the same event are one update).
- **Summary**: one read of the day counts per filter, at most once per 5 minutes per edge location.
  It reads one row per day, app and event, never the events. Until November 2026 it grouped every event
  of the 59 days instead: on a local SQLite copy with 1 million events, All Apps took 1.5 to 2.3 s (3.4 to 32.5 s
  when the events were stored out of order) and one app 0.25 to 0.4 s, growing with every event, so it would
  near D1's 30-second limit at about 10 million events in 60 days, and every cache miss was billed a
  row read per event. The counts make it a few milliseconds, whatever the traffic (blueprint
  "Performance and limits" has the numbers). Folding the rows is linear; a test folds a worst case
  (59 days × 2 apps × 1,500 events) inside a time budget.
- **The splits** (methods, real or bot) add no query, table or request: one more map lookup a row in the summary, a
  second event in a batch already sent, and a few comparisons per new visitor in ingest. The method costs the accounts
  Worker one array push during a sign-in, then one primary-key read (the app) and one batch after the response.
- **Apps Compared** adds no query, statement or table: the five audience events are found with one map lookup
  per day-count row in the fold the summary already makes, and add about 1,000 numbers (a few KB, before gzip) to
  the All Apps answer: six senders (the five apps and liveworkspace.app, whose stay 0), five numbers, 30 days,
  plus three windows twice. The page works them out once per window or scope pick (memoised), and draws three
  charts of at most six 30-point lines.
- **Tooltips**: a pointer move costs one read of the chart's box and one division per animation frame, at most (the
  moves are coalesced on `requestAnimationFrame`; the day is a binary search over the days' centres), and nothing
  re-renders unless the day changes; then only the overlay does (crosshair,
  dots, tooltip), never the chart's lines. Each chart is one overlay instead of 30 hover cards. Numbers measured
  in the blueprint ("Performance and limits"), with a test budget at 365 days by six lines.
- **Index**: `events` keeps `(ts)` for the sweep and for counting a day again; the day counts' key starts
  with the app, so one app's read is a range of it.
- **The counts' first fill**: the migration that adds them counts every event already stored, in one
  statement, so the dashboard shows the same numbers on the day it ships. In production that was
  44,203 events (6,238 day counts) in November 2026, about 30 ms of D1 time.
- **Dashboard**: "All Apps" loads none of the apps' catalogues. Each app's dashboard is split out and
  loads when picked. Its styles are its own stylesheet, loaded only on `/telemetry`: the site's
  other pages carry 9.5 KB of CSS (gzipped), and the dashboard adds 16.6 KB.
- **One set of views** (October 2026): the four apps' dashboards were near-copies (420 files, 65,261
  lines); with the views shared they are 200 files and 43,705 lines. In the production build, an app's
  dashboard loads 83.6 to 108.6 KiB of JavaScript (gzipped; 96.1 to 113.6 before), and every app's
  together 290.0 KiB, against 415.5, since the views' chunks are now one set the browser caches across
  apps. livediagram's own grew 1.5 KiB (the shared views read the app's config through context).
  The page's first load is unchanged (219 KiB). The dashboard's stylesheet reads only
  `@livediagram/ui` and the other apps' `Brand.tsx` (20.5 KiB gzipped, was 20.7).
- **Accounts' team and token events**: reporting one is an array push on the request; the app it
  counts for is read (one primary-key read each) and the batch sent, one per app, in `waitUntil` after
  the response, bounded at two seconds. No query or request is added to the request itself.
- **Telemetry Worker**: taking settings events from liveworkspace.app bundles the five settings
  catalogues. The first four took it from 112 KiB to 182 KiB (19.4 to 25.0 KiB gzipped); livehuddle's
  adds 9.2 KiB (0.3 KiB gzipped, 228 KiB and 30.2 KiB in all, November 2026). Their events become one
  set per app once per isolate, in about 0.3 ms.
- **Apps**: a browser batch is now cross-site, so it can't reuse the app's own connection; the first
  send on a page opens one more connection, to liveworkspace.app. Sends are batched (every 10
  seconds, and on page hide), so this is one connection per page view, off the critical path.
