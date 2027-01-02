# Blueprint: the site dashboard

Derived from [Site dashboard](../site-dashboard.md).

## Modules

| File                                                             | Does                                                                                                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/api-schema/src/site-visits.ts`                         | The wire shapes (`SiteVisits`, `VisitBatch`, `SiteAnswers`, `DeadLinks`), the day key and `referrerName`. Pure; the host imports it alone                 |
| `apps/host/src/visit.ts`                                         | `visitOf(request, answer, address)`: a view, a visit and its referring name, or null. Pure                                                                |
| `apps/host/src/look.ts`                                          | `markLook`: a look's page with its own links marked                                                                                                       |
| `apps/host/src/bots.ts`                                          | `isBot(userAgent)`                                                                                                                                        |
| `apps/host/src/count.ts`                                         | `noteVisit`: the isolate's totals and their send after `FLUSH_MS`                                                                                         |
| `apps/api/src/visits/entrypoint.ts`                              | `SiteCounts`, the named `WorkerEntrypoint` the host's `COUNTS` binding calls: `record(batches)`                                                           |
| `apps/api/src/visits/visit-store.ts`                             | The tables' writes and reads over the room's SQLite: `recordVisits`, `readVisits`, `noteAnswer`, `readAnswers`, `markAnswersSeen`, `visitTables`          |
| `apps/api/src/visits/dashboard-routes.ts`                        | The doors below, called by `publish-routes.ts` after the grant                                                                                            |
| `apps/api/src/visits/dead-links.ts`                              | The links to other websites that are gone, kept a day                                                                                                     |
| `apps/api/src/visits/form-answers.ts`                            | Each form's count and new answers                                                                                                                         |
| `packages/site-build/src/fingerprint.ts`                         | `changeList`: what differs, in parts the dashboard can name                                                                                               |
| `packages/workbench/src/components/canvas/SidebarViewSwitch.tsx` | The shared switch, from liveknowledge                                                                                                                     |
| `packages/ui/src/charts/trend-line.ts`                           | A line chart's points and path, from liveworkspace's telemetry page, which reads it here too                                                              |
| `apps/live/components/site/dashboard/`                           | The dashboard: `SiteDashboard` and its cards, `DashboardNav` (the jump links), `dashboard-store`, and the pure `dashboard-model` and `dashboard-problems` |
| `apps/live/components/offers/DashboardOffers.tsx`                | Let It Run Itself, a chunk of its own, shown once the site is live ([automations.md](../../013-workspace/blueprints/automations.md#offers))               |

## Counting, step by step

1. `index.ts` answers the request as before. For a `file` path whose answer is `200` or `304` and `text/html`, it calls
   `noteVisit` with the original request (before the free address's prefix and `Referer` are taken off), inside a
   `try`. A `text/html` answer to a marked address (`lookMarkOf`: `ls-look` is today or yesterday, UTC) is then rewritten:
   every `a` and `area` whose `href` starts with one `/` gets the same mark, and the answer is `no-store` with no `ETag`.
2. `visitOf` answers null unless: the method is `GET`; `Sec-Fetch-Dest`, when sent, is `document`; no `Sec-Purpose`,
   `Purpose` or `X-Moz` names a prefetch; the address carries no live look mark; the user agent is present and not a bot's; and the request did not come from
   the app (`Referer`'s host is `APP_HOST` outside `/live/`, or, on a free address, `Sec-Fetch-Site` is `same-origin`
   with no `Referer`).
3. The visit rule, in order: a `Referer` on this site (custom: the same host; free: the same host under `/live/<name>`)
   is no visit; a `Referer` elsewhere is a visit with `referrerName` of it; none on a free address with `Sec-Fetch-Site`
   other than `none` is no visit; else a visit with no name. A browser that sends no `Sec-Fetch-Site` and no `Referer` is a
   visit.
4. The page is the site's own path, one leading slash, at most 200 characters, never its query.
5. Totals gather per isolate in a `Map` keyed by site, day and page. The first view of a batch hands `waitUntil` a wait of
   `FLUSH_MS` and then the send; later views join it. Past `BUFFER_MAX` entries views of new pages are dropped.
6. `SiteCounts.record` checks each batch's shape and bounds and calls the site's room. The entrypoint has no address, so
   nothing on the web can reach it.
7. The room writes in one transaction. A room with no stored schema (never used, or purged) writes nothing, so a count that
   arrives late never brings a deleted site back.

## Tables (the site's Durable Object, `_site_schema` step 25)

| Table             | Key                 | Columns                                 |
| ----------------- | ------------------- | --------------------------------------- |
| `visit_pages`     | `(day, page)`       | `views`, `visits`                       |
| `visit_referrers` | `(day, page, name)` | `visits`; `name` `''` is Other Websites |
| `answers_seen`    | `(person, section)` | `seen`, out of every answer received    |
| `answer_totals`   | `section`           | `answers` ever received                 |

`day` is `YYYY-MM-DD`, UTC. Writing the first count of a day drops days older than `KEEP_DAYS`. `anonymise` and a closed
account delete a person's `answers_seen`.

## Doors

Under `/api/sites/<id>/publish`, after the Publish panel's own checks. Each needs an Editor of the whole site, signed in:
`404 not_found` with no grant, `403 forbidden` for a Participant, `403 sign_in_required` for a guest.

| Door                | Answers                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GET visits`        | `SiteVisits`: today, since, 60 days of totals, and each page's and the site's 7 and 30 day numbers and referrers |
| `GET answers`       | `SiteAnswers`: each form with its count, new ones and where they are kept                                        |
| `POST answers/seen` | Marks a Contact form's answers seen by this person                                                               |
| `GET dead-links`    | `DeadLinks`: the links gone, and when they were asked                                                            |

`GET publish` gains `changed`: `PublishChange[]`, what `changes` counts.

## Constants

| Name                | Value | Safe range | Why                                                      |
| ------------------- | ----- | ---------- | -------------------------------------------------------- |
| `FLUSH_MS`          | 10 s  | 1 to 25 s  | Under the 30 s a Worker may run on after answering       |
| `BUFFER_MAX`        | 2,000 | 500 to 10k | An isolate's memory under a scan of addresses            |
| `KEEP_DAYS`         | 400   | 60 to 400  | The spec's; older days go in the room's `maintain`       |
| `REFERRERS_A_DAY`   | 100   | 20 to 500  | The spec's                                               |
| `REFERRER_NAME_MAX` | 253   |            | A host's own longest                                     |
| `PAGE_MAX`          | 200   |            | A route's longest, with room                             |
| `PAGES_A_DAY`       | 1,000 |            | A build's pages and posts, with room                     |
| `LINKS_MAX`         | 40    | 10 to 45   | Each is a lookup or two and a fetch or more, six at once |
| `LINKS_EVERY_MS`    | 1 day |            | The spec's                                               |

## Presentation

- Title "Dashboard" (`h2`; the site's name is the page's `h1`), cards `h3`. With the rail, the title starts under the
  menu box. Cards: white (slate-900 in dark), a hairline
  border, 16 px corners, one soft tint in a top corner. Visits and Came From stand side by side from 672 px of room (a tablet beside its rail), one under the other
  below; the live card takes its third column from 896 px.
- The dashboard's code is one dynamic import, asked for when the switch is pressed. The switch and the store are all the
  editor's first load gains.
- The canvas stays mounted, `inert` and hidden, so Pages comes back as it was.
- The live card's columns: picture (up to 374 px), words, and 248 px for the third from 896 px. `useBelowReady` holds the
  rest until the reads settle, at most `HOLD_MS` (4 s). `current-part` watches the cards with one
  `IntersectionObserver`: the part jumped to while it is three quarters in view, else the first that is.
- The chart is one line, its last 7 days shaded, drawn in `currentColor`. The pointer, or Left, Right, Home and End once
  it is focused, reads a day out, in a tooltip and to a screen reader.
- Opening it sends `UI / Opened / SiteDashboard` ([Telemetry](../../017-telemetry/telemetry.md)); what it shows is never
  sent.

## Tests

`visit.test.ts`, `bots.test.ts` and `count.test.ts` (the host: every row of the spec's table on both kinds of address, hostile
referrers, grouping, a failing and a hanging count), `look.test.ts`, `current-part.test.ts`, `visit-store.test.ts` (totals, caps, days under a pinned clock, a purged
room), `dashboard-routes.test.ts` (each role on each door), `dead-links.test.ts`, `form-answers.test.ts`,
`fingerprint.test.ts` (`changeList`), and the editor's `dashboard-model.test.ts`, `dashboard-problems.test.ts`,
`SiteDashboard.test.tsx` and `dashboard-switch.test.tsx`. `e2e/signed-in/dashboard.spec.ts` publishes from the dashboard,
visits the site through the host Worker and reads the one visit back.
