# Subscription: blueprint

Derived from [subscription.md](../subscription.md). The spec decides; this file only adds engineering precision, read
from the code. Paths are relative to the repository root.

This file covers the Worker (`liveworkspace/apps/subscription`), the contract (`packages/subscription`) and how
every app is wired to them. The pieces people see (`packages/subscription-ui`, the Settings category, the site's
pricing, checkout and billing pages) are not described here.

## Files

| File                                               | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/subscription/src/index.ts`     | The Worker: 404 outside `/api/subscription`; 404 for everything when `PRO_ENABLED` is off; `/internal/*` (no CORS); `OPTIONS`; `/mock/*`; the browser routes; the cron                                                                                                                                                                                                                                                                                        |
| `.../src/config.ts`                                | The Worker's own constants (below)                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `.../src/env.ts`                                   | `Env`, `appKey`, `subscriptionEnabled`, `environmentOf`, `accountsUrl`, `siteOrigin`, `audiences`                                                                                                                                                                                                                                                                                                                                                             |
| `.../src/http.ts`                                  | `json`, `refusal` (each error's status), `readObject` (a capped JSON body), `withCors`, `preflight`                                                                                                                                                                                                                                                                                                                                                           |
| `.../src/origins.ts`                               | `isKnownOrigin` (the site and every app, per environment), `safeReturnTo`                                                                                                                                                                                                                                                                                                                                                                                     |
| `.../src/account.ts`                               | `callerOf`: the account behind an access token, checked offline (`createPersonVerifier`); `bearerOf`                                                                                                                                                                                                                                                                                                                                                          |
| `.../src/currency.ts`                              | `currencyOf`: `request.cf.country`, or `?currency=` outside production                                                                                                                                                                                                                                                                                                                                                                                        |
| `.../src/rate.ts`                                  | `withinBudget`, `networkKey` over `SUBSCRIPTION_RATE_LIMITER`                                                                                                                                                                                                                                                                                                                                                                                                 |
| `.../src/seats.ts`                                 | `teamMembers`: a team's joined members, from accounts (`readTeamPeople`), remembered 30 seconds; `teamsMembers`: several teams' at once (`readTeamMemberCounts`), 50 a call; `teamMemberNow` and `teamAdminNow`: whether an account is a joined member (or admin) now, never remembered, an organisation's admin counted as the team's admin (`enteredTeamNow`, accounts' `teams/of`); `accountName`: the name accounts shows for an account (`readProfiles`) |
| `.../src/team-requests.ts`                         | Ask an Admin: `recordTeamRequest` (one a member, team and UTC day), `clearTeamRequests`, `teamRequestStatements` and `teamRequestsFrom` (`/me`'s two reads, in its one batch)                                                                                                                                                                                                                                                                                 |
| `.../src/team-billing.ts`                          | `teamBillingRefusal`: the refusal for someone who may not change a team's billing now, or for accounts not saying                                                                                                                                                                                                                                                                                                                                             |
| `.../src/spaces.ts`                                | A space's two names: `namedSql` and `heldSql` (the owner a scope's rows are under, in SQL), `ownerOfNamed`, `payerNamed` and `ownerNamed` (a guest's is none), `spaceOfOwner`                                                                                                                                                                                                                                                                                 |
| `.../src/own-spaces/`                              | A person's own space ("Own spaces" below): `route.ts` (`/internal/own-space`), `convert.ts`, `put-back.ts`, `rows.ts` (what the two share), `stripe-name.ts` (what Stripe calls it), `due.ts`                                                                                                                                                                                                                                                                 |
| `.../src/me.ts`                                    | `GET /me` and `GET /team`: a person's own space and the others, each as they may see it                                                                                                                                                                                                                                                                                                                                                                       |
| `.../src/organisations.ts`                         | Organisations (subscription.md "Organisations"): `readCoverage`, `organisationNow` (accounts' `organisations/read`), `organisationAdminRefusal`, `syncOrganisation` (covered teams' rows, a self-paying team set to end with its period, seats at the provider, audit on a state change), `syncOrganisations` (the sweep), `afterPayerChanged` (after a provider writes an `o:` row)                                                                          |
| `.../src/organisation-routes.ts`                   | `GET /organisation`, `POST /organisation/coverage`, `POST /organisation/merge`                                                                                                                                                                                                                                                                                                                                                                                |
| `.../src/gone-owners.ts`                           | Subscriptions of owners that are gone (subscription.md "When the owner is deleted"): `sweepGoneOwners` (the sweep's), `endGoneOwners` (named owners), `handleOwnersGone` (accounts' poke)                                                                                                                                                                                                                                                                     |
| `.../src/payers/store.ts`                          | `subscription_payers`: `PayerRow`, `readPayer`, `payerOf`, `notePayerStatement`, `replacedStatement`, `markLeft`, `noteChecked`, `keepProUntil`, `handedToStatements`, `customerOfPayer`                                                                                                                                                                                                                                                                      |
| `.../src/payers/rules.ts`                          | Pure: `mayManage`, `mayCancel`, `mayAddCard`, `firstChargeAt`, `payerShown` (the `SpacePayer` a reader is sent)                                                                                                                                                                                                                                                                                                                                               |
| `.../src/payers/leaving.ts`                        | A payer who left (subscription.md "Whose card pays"): `peopleMayHaveLeft` (accounts' poke), `payersMayHaveLeft` (after a paid checkout, and for a space that moved between organisations), `sweepPayers` (the sweep's), `payerStandingNow`, `paidBy`                                                                                                                                                                                                          |
| `.../src/payers/notices.ts`                        | `tellAboutLeavers`: the emails, each claimed before accounts is asked to send it. `tellAboutAdmins`: payers from before the checkout said what other admins may do, 50 a run, each at most once a day until told. `tellAboutCancel` and `tellAboutCancels`: that another admin cancelled, as it happens and by the sweep                                                                                                                                      |
| `.../src/payers/work-out.ts`                       | `workOutPayers`: the payers of subscriptions from before they were kept                                                                                                                                                                                                                                                                                                                                                                                       |
| `.../src/billing/stripe/paying-since.ts`           | `payingSince`: when a payer's payment began, from the subscription's metadata or its own start, or null                                                                                                                                                                                                                                                                                                                                                       |
| `.../src/billing/stripe/stop.ts`                   | `stopCharging`, `dropWaitingItems`, `holdRetries`, `endsByItself`: nothing more billed for one set to end or stopped                                                                                                                                                                                                                                                                                                                                          |
| `.../scripts/unknown-payers.ts`                    | `payers:unknown`: lists, reading only, the subscriptions with no known payer or start, any the safety stop holds and any leaver not confirmed stopped                                                                                                                                                                                                                                                                                                         |
| `.../scripts/stripe-clock.ts`                      | `stripe:clock`: the main journeys against Stripe's test mode with a test clock (`sk_test_` keys only)                                                                                                                                                                                                                                                                                                                                                         |
| `.../src/media-usage.ts`                           | `mediaUsage`: what media holds for several owners, in one call; `withMediaUsage`                                                                                                                                                                                                                                                                                                                                                                              |
| `.../src/internal-routes.ts`                       | `handleInternal`, `callerApp` (the app's key, in constant time), the four internal routes                                                                                                                                                                                                                                                                                                                                                                     |
| `.../src/browser-routes.ts`                        | `handleBrowser`: `/prices`, `/me`, `/team` (an entered team's plan), `/owner`, `/checkout`, `/portal`, `/cancel`, `/team-request`, `/ended/dismiss`                                                                                                                                                                                                                                                                                                           |
| `.../src/subscriptions/state.ts`                   | `SubscriptionRow`, `liveUntil`, `stateAt` (the row AND the clock), `isLive`, `endedAt` (when it stopped giving its paid tier, swept or not), `changed` (every state change), `renewedTo` (the mock's renewal), `subscribed`, `seatsOf`                                                                                                                                                                                                                        |
| `.../src/subscriptions/store.ts`                   | `readSubscription`, `subscriptionsOf`, `writeSubscriptionStatement`, `applyChange` (a guarded write), `dismissEnded`                                                                                                                                                                                                                                                                                                                                          |
| `.../src/subscriptions/entitlement.ts`             | `tierAt`, `entitlementAt`, `summaryAt` (with `endedAt` and `endedTier` for 30 days after a paid tier ends)                                                                                                                                                                                                                                                                                                                                                    |
| `.../src/meters/limits.ts`                         | `LIVE_AT` (`liveUntil` in SQL), `ENTITLED_LIMIT`: the SQL clause that works out an owner's limit inside the statement that enforces it; `limitBinds`; `meterResult`, the one mapping of a meter statement's row to its answer                                                                                                                                                                                                                                 |
| `.../src/meters/spend.ts`                          | `spend`: one statement                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `.../src/meters/gauges.ts`                         | `addToGauge`, `removeFromGauge`: one batch each                                                                                                                                                                                                                                                                                                                                                                                                               |
| `.../src/meters/item-usage.ts`                     | `countItem`: an item's standing count, a growing one refused past the owner's total; a count of nothing drops the row and reads the rest in one batch                                                                                                                                                                                                                                                                                                         |
| `.../src/meters/usage.ts`                          | `readOwners`: several owners' rows and usage in one batch                                                                                                                                                                                                                                                                                                                                                                                                     |
| `.../src/billing/provider.ts`                      | `BillingProvider` (`startCheckout`, `openPortal`), `billingProvider(env)`: Stripe when configured, else the mock outside production, else none; `providerName`, `isMock`, `isStripe`                                                                                                                                                                                                                                                                          |
| `.../src/billing/mock.ts`                          | The mock provider: its two session tables, `sessionId`                                                                                                                                                                                                                                                                                                                                                                                                        |
| `.../src/billing/mock-routes.ts`                   | `handleMock`: the mock checkout and portal                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `.../src/billing/stripe/config.ts`                 | `stripeConfig`: the key, webhook secret, both Prices and the portal configuration, or null; `tierOfPrice`                                                                                                                                                                                                                                                                                                                                                     |
| `.../src/billing/stripe/api.ts`                    | `stripeApi`: the Stripe calls over `fetch`, form-encoded, pinned to `STRIPE_API_VERSION`; `StripeError`; the object shapes read                                                                                                                                                                                                                                                                                                                               |
| `.../src/billing/stripe/provider.ts`               | `stripeProvider`: Checkout with Managed Payments (one open checkout an owner, the last expired), the portal; `setStripeSeats`                                                                                                                                                                                                                                                                                                                                 |
| `.../src/billing/stripe/sync.ts`                   | `rowFromStripe` (pure: Stripe's subscription to the owner's row, the state table) and `syncSubscription` (read from Stripe, write, cancel a duplicate)                                                                                                                                                                                                                                                                                                        |
| `.../src/billing/stripe/customers.ts`              | `stripe_customers`: each owner's customer and open checkout                                                                                                                                                                                                                                                                                                                                                                                                   |
| `.../src/billing/stripe/signature.ts`              | `isSignedByStripe`: the `Stripe-Signature` HMAC, constant time, within 5 minutes                                                                                                                                                                                                                                                                                                                                                                              |
| `.../src/billing/stripe/webhook.ts`                | `handleStripeWebhook` (`POST /stripe/webhook`), `subscriptionOfEvent`; `events.ts` holds `STRIPE_EVENTS`                                                                                                                                                                                                                                                                                                                                                      |
| `.../src/billing/stripe/connect.ts`                | `stripeOf`: Stripe's config and API caller, or null, for what runs outside a request to the provider                                                                                                                                                                                                                                                                                                                                                          |
| `.../scripts/stripe-setup.ts`                      | Sets up and checks a Stripe account: Products, Prices, the portal, the webhook endpoint                                                                                                                                                                                                                                                                                                                                                                       |
| `.../src/sweep.ts`                                 | `sweepSubscriptions` (the cron's run), `oldestMonthKept`                                                                                                                                                                                                                                                                                                                                                                                                      |
| `.../src/test-sqlite-d1.ts`, `.../src/test-kit.ts` | A real SQLite behind the D1 API, signed access tokens and HTTP helpers for the tests                                                                                                                                                                                                                                                                                                                                                                          |
| `.../migrations/0001_subscription.sql`             | Every table and index, in one migration: nothing was applied anywhere before it, so the schema is written as it stands                                                                                                                                                                                                                                                                                                                                        |
| `packages/subscription/src/tiers.ts`               | `TIER_LIMITS`, `limitsFor(tier, seats)`, `seatsFor`, `readTier` (a stored `team` is `pro`), `PER_MEMBER_LIMITS`, `limitReached`                                                                                                                                                                                                                                                                                                                               |
| `packages/subscription/src/image-sizes.ts`         | Largest Image (one number, every tier) and `IMAGE_MAX_BYTES_ANY_TIER`, apart from the limits table so a page that only stops an oversized upload (the Explorer's gallery) carries none of it in its first load                                                                                                                                                                                                                                                |
| `packages/subscription/src/prices.ts`              | `PRICES`, `currencyForCountry`, `priceList`, `formatPrice`                                                                                                                                                                                                                                                                                                                                                                                                    |
| `packages/subscription/src/owner.ts`               | `OwnerScope`, `personScope`, `teamScope`, `parseOwnerScope`                                                                                                                                                                                                                                                                                                                                                                                                   |
| `packages/subscription/src/periods.ts`             | `dayKey`, `monthKey`, `addMonth(from, anchorDay)`, `anchorDayOf` and the day and month starts                                                                                                                                                                                                                                                                                                                                                                 |
| `packages/subscription/src/wire.ts`                | The route path, the app header, states, meters, gauges, every request and answer shape, the errors                                                                                                                                                                                                                                                                                                                                                            |
| `packages/subscription/src/client.ts`              | `createSubscriptionClient`, `subscriptionClientOf(env, app)`, `SubscriptionEnv`, `limitOf`, `freeEntitlement`, `refusedByService`, `forgetEntitlementsForTests`                                                                                                                                                                                                                                                                                               |
| `packages/subscription/src/browser.ts`             | `createSubscriptionBrowserClient`, `SubscriptionRequestError`                                                                                                                                                                                                                                                                                                                                                                                                 |
| `packages/subscription/src/rows.ts`                | `LIMIT_ROWS` and the formatters the comparison is drawn from                                                                                                                                                                                                                                                                                                                                                                                                  |
| `packages/subscription/src/flag.ts`                | `proEnabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## Routes

All under `/api/subscription`, on `www.liveworkspace.app`, `liveworkspace.app` and `staging.liveworkspace.app`. With
`PRO_ENABLED` off every one answers `404 {"error":"not_found"}` with no CORS headers, a preflight included, and
nothing is read from the database.

Refusals are `{ "error": <code> }`:

| Code                   | Status | When                                                                                                |
| ---------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| `unauthorised`         | 401    | No app key, or no account's access token (a guest's is refused)                                     |
| `bad_request`          | 400    | A body or query that cannot be read, or a `returnTo` that is not allowed                            |
| `not_found`            | 404    | No such route or session, or Pro is off                                                             |
| `not_team_admin`       | 403    | Checkout or the portal for an owner the caller does not run the billing of                          |
| `not_payer`            | 403    | The portal, or a change in the mock's, for a subscription somebody else's card pays                 |
| `already_subscribed`   | 409    | Checkout for an owner already on a paid tier                                                        |
| `not_subscribed`       | 409    | The portal, or a change, for an owner with no subscription                                          |
| `invalid_state`        | 409    | A change the subscription's state does not allow                                                    |
| `rate_limited`         | 429    | The budget is spent                                                                                 |
| `billing_unavailable`  | 503    | `BILLING_PROVIDER` names no provider this Worker has here (the mock, in production, is none)        |
| `accounts_unavailable` | 503    | A team's billing, and accounts could not say whether the caller is its admin now (`Retry-After: 5`) |
| `method_not_allowed`   | 405    | The wrong method, with `Allow`                                                                      |
| `storage_unavailable`  | 503    | D1 is down (`Retry-After: 5`), from the shared request guard                                        |

A request body is JSON, an object, and at most 4,096 bytes.

### Accounts' poke

`POST /owners-gone` `{ owners }` (scopes, the first 100 read; anything else in the list ignored) → `202
{"received":true}`, always the same, with the work in `waitUntil`. No key: it is only a reason to ask accounts
(`handleOwnersGone`). A request with `CF-Connecting-IP` (Cloudflare puts it on every one from the internet, and a service
binding's has none) gets the 404. No CORS. Owners holding nothing here are not asked about.

The same route takes `{ people }` (account ids, the first 20 read), with or without `owners`: people who may have left
something their card pays for. For each, a Stripe checkout they have open for a space they are no admin of is expired, and
what they pay for is asked about (`readPayerStandings`), marked, stopped and told of, as the sweep does. A `t:` owner named
that is still here (a team moved between organisations) has its payer asked about the same way. The mock's own checkouts
close too.

### Internal routes

`POST` only. `Authorization: Bearer <the app's key>` and `X-Subscription-App: <app>`, where the key is the env's
`SUBSCRIPTION_KEY_<APP>` for that app, compared in constant time. No CORS. Each body names an `owner`
(`t:<spaceId>`, or `p:<accountId>` for a person's own space now), and the answer names it the same way.

| Route                        | Body                                                                                                                                      | Answer                                                                                                                              | Cost                                                                     |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `POST /internal/entitlement` | `{ owner }`                                                                                                                               | `Entitlement`                                                                                                                       | One statement: a primary-key read, and one more for a person's own space |
| `POST /internal/spend`       | `{ owner, meter, amount }`, `amount` a whole number from 1 to 1,000                                                                       | `SpendResult`; `ok: false` when refused                                                                                             | One statement                                                            |
| `POST /internal/gauge`       | `{ owner, gauge, op: 'add' \| 'remove', key }`, `gauge` one of `GAUGES` (`publicRoadmaps`, `publicKnowledgebases`)                        | `GaugeResult`; `ok: false` when an add is refused                                                                                   | One batch of two                                                         |
| `POST /internal/item-count`  | `{ owner, meter, item, used, adding? }`, `meter` `rules` or `pages`, both retired: answered yes, counted nowhere                          | `ItemCountResult`: the owner's total; `ok: false` when a growing count is refused                                                   | One statement (two when refused)                                         |
| `POST /internal/pays`        | `{ account }`, with the platform's own key (`liveworkspace.app`) only                                                                     | `{ spaces: [{ owner, endsAt }] }`: what a closing account pays for besides its My Work                                              | Two reads a space                                                        |
| `POST /internal/own-space`   | `{ personId, ownSpaceId, op: 'convert' \| 'put_back' \| 'count' \| 'point' }`, with the platform's own key only; a guest is `bad_request` | `convert` and `put_back`: `{ ok, counts, stripe: 'none' \| 'done' \| 'pending' }`; `count`: `{ counts }`; `point`: `{ ok, counts }` | One batch, then Stripe                                                   |

- **Spend** is one `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` whose `WITH` clause reads the owner's
  subscription, judges it against the clock and works out the limit. The row is written only while
  `used + amount <= limit`, so concurrent spends can never pass the limit, and a limit of 0 refuses everything. A
  meter with no limit (none has one today) takes every spend, and answers `limit: null` as a gauge does. Only a
  refusal makes a second read, to say what was used.
- **Gauge add** inserts the entry only while what the owner holds is under the limit, in one statement; an entry
  already there is a success that changes nothing. What an owner holds of a gauge is its entries. There is no
  reported number: Image Storage and Walkthroughs Stored are media's to count ("What media holds" below), and `set`
  is a `bad_request`.
- **Item counts** keep one row per item (`period` `all`). A count of 0 deletes the row. A growing count with `adding` is
  written only while the owner's other items plus it stay within the limit, in the same statement; any other is written
  whatever the total. Rows of a day or a month are an older meter's (Automation Runs, Email to Board, Form Responses
  were item meters before 2026-11-22): nothing reads them, and the sweep drops them.

### Browser routes

`Authorization: Bearer <account access token>`, checked offline against `${ACCOUNTS_URL}/api/auth`'s keys for any
audience in `INDEX_AUDIENCES` (every registered app's API, as the index's; `src/audiences.test.ts` holds both
environments' lists to `REGISTERED_APP_SITES` and the index's), through the `ACCOUNTS` binding. CORS answers the site's and every app's origins in
this environment (`@liveworkspace/sites` `appOrigins`), and any localhost origin in development; no credentials.

| Route                 | Who             | Answer                                                                                                                                                                                                                                        |
| --------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /prices`         | Anyone          | `PricesResponse`. Currency from `request.cf.country`; `?currency=XXX` in development and staging. `Cache-Control: private, max-age=300`                                                                                                       |
| `GET /me`             | An account      | `MeResponse`: the personal summary, one `TeamSubscription` per team in the token's `teams` claim (the first 50), usage per owner; a team's billing only for its admins                                                                        |
| `GET /owner?scope=`   | An account      | `OwnerView`: what the caller may do, and for the owner or its team the tier and limits                                                                                                                                                        |
| `POST /checkout`      | The owner       | `RedirectResponse`. Body `{ owner, returnTo }`                                                                                                                                                                                                |
| `POST /portal`        | The owner       | `RedirectResponse`. Body `{ owner, returnTo }`                                                                                                                                                                                                |
| `POST /cancel`        | Another admin   | `{ ok: true }`. Body `{ owner }`. `403 not_payer` for whoever pays (they have Stripe's page), before the payer was told, and for one cancelled already                                                                                        |
| `POST /team-request`  | A joined member | `TeamRequestResponse` (`{ sent, askedAt }`). Body `{ owner: 't:<team>', limit?, note? }`. `Cache-Control: no-store`                                                                                                                           |
| `POST /ended/dismiss` | An account      | `{ ok: true }`. Body `{ owner }`. Writes only for the person themself or an admin of the team (its organisation's admin too, asked of accounts when the token doesn't name the team); anyone else is answered the same and nothing is written |

- **`/me`** reads every owner in one D1 batch of four statements (the owner each one's rows are under, subscriptions, spend
  counters for this month, gauge entries counted) and, in the same batch, the two of
  Ask an Admin (below), and beside it asks media once for
  what every owner holds. `prices` are in the currency of the caller's own live subscription, else the visitor's.
  `provider` is `mock` where the mock may be used, else `none`.
- **A team for someone who is not its admin** (`role: 'member'` in the claim) has `currency`, `amount`, `periodEnd`
  and `graceEnds` null and its usage without `item` names (`forMember`): the tier, state, seats, limits and counts
  are a member's to see, the billing and the team's items' names are its admins'. `/me` and `/owner` read the role
  from the token's claim, which is good enough for a read.
- **A team's `members`** cost `/me` at most one call to accounts however many teams: a subscribed team's are its
  row's `seats`; every other team's (an admin's or a member's) are a remembered answer (30 seconds), and all the rest
  are asked for together in one `POST /api/account/internal/teams/member-counts` (`teamsMembers`, at most 50 teams,
  which is `ME_TEAMS_MAX`). A team accounts did not answer for (no credentials, out of reach, deleted) shows 1.
- **Back on Free.** On Free, a summary whose row stopped giving its paid tier less than `ENDED_SHOWN_MS` (30 days)
  ago and has `ended_seen = 0` carries `endedAt` (`endedAt` in `state.ts`: the row's `ended_at`, or for a row the
  sweep has not reached the moment the clock passed `liveUntil`, the same figure) and `endedTier`. `forMember`
  drops both. `/ended/dismiss` sets `ended_seen = 1` on a row that is not live; any change that lands on the row,
  a mock renewal and a new subscription set it back to 0.
- **Ask an Admin.** `/team-request` checks the body (a team scope, a limit key or null, a note of at most
  `TEAM_REQUEST_NOTE_MAX` = 500 characters or null), the budget (`account:<id>`), then asks accounts whether the
  caller is a joined member now (`teamMemberNow`: `not_team_member` 403 if not, `accounts_unavailable` 503 with
  `Retry-After: 5` if accounts cannot say), then refuses a team that is not Free (`already_subscribed`). It keeps the
  member's name as accounts lists it, never an address. One `INSERT ... ON CONFLICT DO NOTHING` on `(team, account,
day)` makes two presses one request; `sent: false` with the first `askedAt` when it was already there. `/me`
  reads, for the teams the caller is an admin of, each member's newest request of the last 30 days (the newest
  `TEAM_REQUESTS_SHOWN` = 5 a team, all counted) as `requests`, and for the teams they are a member of their own
  request today as `askedAt`; both only while the team is on Free. Paying a mock checkout deletes the team's
  requests in the same batch.
- **The name on a checkout or the portal** is a team's name, or for a person the name accounts shows for them
  (`accountName`, `POST /api/account/internal/profiles/read`), else their email, else "Your account".
- **`/owner`** action: `manage` or `upgrade` for the person themself or an admin of the team, `ask_admin` for a
  team's other members, `none` for anyone else. The team and role come from the token's `teams` claim.
  Anyone else gets `tier` and `limits` null, and no row is read: whether another person or team subscribes is not
  theirs to learn. The item's own app tells a collaborator the limits they meet.
- **Checkout and the portal** are for the person themself or an admin of the team, else `not_team_admin`.
  `returnTo` must be an absolute `http(s)` URL without credentials, at most 2,000 characters, on the site's or an
  app's origin in this environment. Each account has a budget (the rate limiter, keyed `account:<id>`).
- **A team's admin is confirmed with accounts** on both, after the claim, the `returnTo` and the budget
  (`teamBillingRefusal`, `teamAdminNow`): a joined member with the role `admin` in `POST
/api/account/internal/teams/members` at that moment. Anyone else is `not_team_admin`. No credentials, accounts out
  of reach or slow (3 seconds): `accounts_unavailable`, with `Retry-After: 5`. The answer is never remembered. A
  person's own checkout and portal ask accounts nothing.
- **Seats at checkout** are the space's joined members (`teamMembers`), My Work's by its `my_<accountId>` record and 1
  without one. Never fewer than 1, with no most.

### Mock provider routes

Only while `BILLING_PROVIDER` is `mock` AND `environmentOf(env)` is not `production` (`isMock`); otherwise 404, for
every route, whatever session it names. Production, and any `ENVIRONMENT` the Worker does not know (which reads as
production), therefore has no mock checkout, no mock portal and no way to subscribe without a real provider. No
account: the session id (32 random bytes, base64url, 43 characters) is the secret. Each network has a budget (keyed
`net:<address>`), counted before anything is read.

A change to a team's subscription (`POST /mock/portal/:id`, and `pay` on a team's checkout) first asks accounts
whether the account that opened the session is still the team's admin (`teamBillingRefusal`, as above): the session
outlives a role, its holder's standing must not.

| Route                     | Answer                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------- |
| `GET /mock/checkout/:id`  | `MockCheckout`                                                                                          |
| `POST /mock/checkout/:id` | `{ action: 'pay' \| 'cancel' }`: `RedirectResponse` back to `returnTo`. The session is spent either way |
| `GET /mock/portal/:id`    | `MockPortal`                                                                                            |
| `POST /mock/portal/:id`   | `MockPortalRequest`: the `MockPortal` after the change                                                  |

Checkout sends the person to `<SITE_ORIGIN>/subscription/checkout?session=<id>` and the portal to
`<SITE_ORIGIN>/subscription/billing?session=<id>`, both pages of the site.

Paying writes the subscription `active` from now to `addMonth(now)`, with `anchor_day` the UTC day of the month it
was paid on, at the session's currency and unit amount (the visitor's at the moment the checkout was started), in one
batch with the session's deletion.

## States

`liveUntil(row)` is the moment a row stops giving its paid tier, and `stateAt(row, now)` (the stored state while
`now < liveUntil`, else `ended`) is the state every read uses, whether or not the sweep has run:

| Stored state | Live until                                                                              |
| ------------ | --------------------------------------------------------------------------------------- |
| `active`     | `period_end + RENEWAL_TOLERANCE_MS` (3 days): the provider's word on the renewal is due |
| `cancelling` | `max(period_end, grace_end)`: `period_end` exactly, unless it was cancelled past due    |
| `past_due`   | `max(period_end, grace_end)`: grace never ends Pro before the paid period does          |
| `ended`      | Never                                                                                   |

`LIVE_AT` in `src/meters/limits.ts` says the same in SQL, inside the statement that spends or adds.
`subscriptions/state.test.ts` compares the two for every state at every edge, so they cannot part.

| Portal action     | Change              | Allowed from           | Does                                                                                                          |
| ----------------- | ------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| `cancel`          | `cancel`            | `active`, `past_due`   | `cancelling`, `cancel_at_period_end = 1`; `grace_end` is kept, so one cancelled past due keeps what it had    |
| `resume`          | `resume`            | `cancelling`           | `active`, or `past_due` when `grace_end` says the renewal was never paid; `cancel_at_period_end = 0`          |
| `fail_payment`    | `payment_failed`    | `active`               | `past_due`, `grace_end = now + 7 days`                                                                        |
| `recover_payment` | `payment_recovered` | `past_due`             | `active`, `grace_end = null`; a period that ended meanwhile moves on a month from its end, on the anchor day  |
| `end_grace`       | `grace_ended`       | `past_due`             | `ended`, `grace_end = now`                                                                                    |
| `end_period`      | `period_ended`      | `active`, `cancelling` | `ended`, `period_end = now`, `grace_end = null`                                                               |
| `renew`           | `renewed`           | `active`               | `period_start = period_end`, `period_end = addMonth(period_end, anchor_day)`; only from 3 days before its end |
| `set_seats`       | `seats`             | A live subscription    | `seats` 1 or more, whole; anything else is `bad_request`                                                      |

Anything else is `invalid_state`. "Allowed from" is the STORED state while the row is live, so a provider's renewal
or failure that lands after the period ended (within the tolerance) is taken; before, it was judged by the clock
alone and refused, and grace could never start. A renewal reported more than 3 days before the period's end is
`invalid_state`: months never stack. `applyChange` writes only onto the row it read (same state, period end and
`updated_at`), so two changes at once cannot both land.

`addMonth(from, anchorDay)` holds the day of the month the subscription was taken on (`anchor_day`, 1 to 31) to each
month's last day: the 31st of January, the 28th of February, the 31st of March.

The mock provider renews by itself, as a real one does: the sweep moves an `active` mock subscription whose period
has ended on to the period now falls in (`renewedTo`). A real provider's subscription is renewed by the provider's
own report, and ends 3 days past its period if none comes.

## Tables

`liveworkspace-subscription` (D1), from `migrations/0001_subscription.sql` to `0006_admins_manage.sql`. Every table
is `WITHOUT ROWID`.

| Table                    | Key                                       | Columns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Indexes                                                                                                                                                                                                                                                                               |
| ------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `subscriptions`          | `owner`                                   | `tier` (`pro`; `team` in a row from before Work Tracker 2069, read as `pro`), `state`, `seats`, `currency`, `unit_amount`, `period_start`, `period_end`, `anchor_day` (1 to 31), `grace_end`, `cancel_at_period_end`, `provider`, `provider_ref`, `subscribed_by`, `seats_checked_at`, `ended_at`, `ended_seen` (0 or 1), `created_at`, `updated_at`                                                                                                                                                                                                                                           | `subscriptions_lapse (state, period_end)`, under the sweep's lapses and renewals; `subscriptions_seats (seats_checked_at)` where not ended (migration 0003); `subscriptions_provider_updated (provider, state, updated_at)`, under the sweep's Stripe reads                           |
| `spend_counters`         | `owner, meter, month`                     | `used`, `updated_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `spend_counters_month (month)`                                                                                                                                                                                                                                                        |
| `gauge_entries`          | `owner, gauge, key`                       | `created_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |                                                                                                                                                                                                                                                                                       |
| `item_usage`             | `owner, meter, item`                      | `used`, `updated_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |                                                                                                                                                                                                                                                                                       |
| `mock_checkout_sessions` | `id`                                      | `owner`, `owner_name`, `tier`, `seats`, `currency`, `unit_amount`, `return_to`, `created_by`, `created_at`, `expires_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `mock_checkout_sessions_expiry (expires_at)`                                                                                                                                                                                                                                          |
| `team_requests`          | `team, account, day`                      | `name`, `limit_key`, `note`, `created_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `team_requests_created (created_at)`, under the sweep                                                                                                                                                                                                                                 |
| `mock_portal_sessions`   | `id`                                      | `owner`, `owner_name`, `return_to`, `created_by`, `created_at`, `expires_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `mock_portal_sessions_expiry (expires_at)`                                                                                                                                                                                                                                            |
| `stripe_customers`       | `owner`                                   | `customer` (the owner's first), `open_checkout`, `open_checkout_expires`, `open_checkout_by`, `updated_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                       |
| `subscription_payers`    | `subscription` (the row's `provider_ref`) | `owner`, `provider`, `account` (null when unknown), `unknown_why` (`card_changed`, `left_unconfirmed`, `nobody_named`), `customer`, `paying_since` (null when not known), `checked_at`, `held_at`, `left_at`, `stopped_at`, `pro_until`, `replaced_at`, `over_at`, `handed_to`, `told_payer_at`, `told_admins_at`, `reminded_at`, `admins_from` (from when its other admins may cancel or pay instead; null: not told), `admins_asked_at`, `cancelled_by` (the other admin who cancelled, while the payer is still to be told), `cancelled_at`, `created_at`, `updated_at`. Kept after it ends | `subscription_payers_owner (owner)`, `_account (account)` where not left, `_checked (checked_at)` for payers to ask about, `_stopping (checked_at)` for ones left or replaced, `_untold (admins_asked_at)` for those to tell, `_cancelled (cancelled_at)` for cancels to tell them of |
| `own_spaces`             | `person_id`                               | `space_id` (their own space now), `converted_at` (null: only a pointer, their rows are under `p:` still)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                                                                                                                       |
| `own_space_undo`         | `person_id, tbl, owner, id`               | `was`: a converted row's other columns, as JSON                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |                                                                                                                                                                                                                                                                                       |
| `own_space_stripe`       | `person_id`                               | `tried_at`. A row while Stripe may name the space the other way                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |                                                                                                                                                                                                                                                                                       |
| `organisation_billing`   | `organisation`                            | `all_teams` (0 or 1), `last_state`, `synced_at`, `updated_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `organisation_billing_synced (synced_at)`, under the sweep                                                                                                                                                                                                                            |
| `organisation_teams`     | `organisation, team`                      | `created_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |                                                                                                                                                                                                                                                                                       |

An organisation's own row in `subscriptions` is `o:<organisationId>`; a team it covers has a row `t:<teamId>` with
`provider` `organisation` and `provider_ref` `o:<organisationId>` (index `subscriptions_organisation (provider_ref)`
where `provider = 'organisation'`).

An owner without a `subscriptions` row is Free. Times are milliseconds. An `item_usage` row is an item's standing
count: an owner's total is read by the key's prefix.

### Own spaces

[own-space.md](../../003-accounts/blueprints/own-space.md) "subscription", and the spec's "A person's own space".

- **`p:<x>` means two things**, so there are two expressions, each used inside the statement that needs it. `namedSql`, for
  a scope in a request: x's pointer. `heldSql`, for one written down earlier (a row, a session, Stripe's metadata): the
  space made for x. Both turn `t:my_<x>` into `p:<x>` until `converted_at` is set. One primary-key read, and none for any
  other space.
- **Whose rules** a space follows is read from the owner its rows are under: `p:` is a My Work's, `t:` any space's.
- **`convert`** is one batch: the undo rows (the first time only), the payer written down, two subscriptions made one, each
  table moved, the mark for Stripe, and `own_spaces` last. A repeat finds nothing to move.
- **`put_back`** is one batch that does nothing unless `converted_at` is set and the pointer is still `my_<x>`. A count goes
  back less what `t:my_<x>` had of its own. Requests for Pro and the mock's sessions move without an undo row.
- **`point`** moves nothing. Where nothing is under `p:<x>` it sets `converted_at` too: a new account's space is an
  ordinary one from the start.
- **`count`** is of both names together, so it is the same before and after. `plan` (`pro` or `free`) is what the job compares.
- **`nameAtStripe`** runs after either, sets `metadata.owner` and then the description, and drops the mark if the space
  still has the name it told. A sync that reads the other name in the metadata sets the mark.
- **`personal`** in `/me` is the own space, converted or not, its `owner` `t:<space>` as an item in it names it; `teams`
  leaves it out. Converted, it has `name`, `role` and `payer` as a team's does. `/owner` marks it `own`.
- **A gone `p:` owner** has its space asked about as well (`t:my_<x>`): `unknown` or `gone` ends it, `here` converts it,
  anything else leaves it for the next run.

## Bindings and env vars

The Worker, `liveworkspace-subscription` (`-staging`), from `liveworkspace/apps/subscription/wrangler.toml`:

| Name                                           | Kind       | Value                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SUBSCRIPTION_DB`                              | D1         | `liveworkspace-subscription` (`-staging`)                                                                                                                                                                                                                                                                                                                                                                          |
| `ACCOUNTS`                                     | Service    | `liveworkspace-accounts` (`-staging`): the token keys, a team's members and which owners are gone                                                                                                                                                                                                                                                                                                                  |
| `SUBSCRIPTION_RATE_LIMITER`                    | Rate limit | 60 a minute a key; namespaces `1111` and `2111`                                                                                                                                                                                                                                                                                                                                                                    |
| `ENVIRONMENT`                                  | Var        | `production`, `staging` or `development`                                                                                                                                                                                                                                                                                                                                                                           |
| `PRO_ENABLED`                                  | Var        | `"false"` in production; `"true"` on staging; `true` locally (`.dev.vars.example`)                                                                                                                                                                                                                                                                                                                                 |
| `BILLING_PROVIDER`                             | Var        | `stripe` in production and on staging (its sandbox); `mock` locally. The mock never runs in production                                                                                                                                                                                                                                                                                                             |
| `MEDIA`                                        | Service    | `liveworkspace-media` (`-staging`): what each owner holds. The public route (`MEDIA_URL`) when it is absent or fails                                                                                                                                                                                                                                                                                               |
| `MEDIA_URL`                                    | Var        | Media's API; `<SITE_ORIGIN>/api/media` when unset; `http://localhost:8792/api/media` locally                                                                                                                                                                                                                                                                                                                       |
| `SITE_ORIGIN`                                  | Var        | Where the mock pages live: the site                                                                                                                                                                                                                                                                                                                                                                                |
| `ACCOUNTS_URL`, `INDEX_AUDIENCES`              | Vars       | As the Community's and Drive's                                                                                                                                                                                                                                                                                                                                                                                     |
| `SUBSCRIPTION_KEY_<APP>`                       | Secrets    | One per app: `LIVEDIAGRAM`, `LIVEPLANNER`, `LIVEDOCUMENTS`, `LIVEDESIGN`, `LIVEHUDDLE`, `LIVEKNOWLEDGE`, and `LIVEWORKSPACE` for media and the other platform Workers. `LIVEWORKSPACE`'s is also what this Worker shows media when it asks what owners hold                                                                                                                                                        |
| `ACCOUNTS_CLIENT_ID`, `ACCOUNTS_CLIENT_SECRET` | Secrets    | An OAuth client at accounts with no app (`register-client.ts --no-app`), for `teams/members`, `teams/member-counts`, `owners/gone` and `profiles/read`. Needed for a team's billing: without them a team's checkout, portal, billing changes and Ask an Admin answer `accounts_unavailable`, its seats are 3 or what the mock portal set, a Free team shows 3 members and a checkout names a person by their email |

Cron: `17 * * * *` (hourly). Dev port 8794, inspector 9138.

Each product's api Worker and media (with the platform's `liveworkspace.app` key) read `SubscriptionEnv`
(`packages/subscription/src/client.ts`); the index reads none, as an item's messages are spent as Automation Runs by
the app that sends them:

| Name               | Where                                                                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `PRO_ENABLED`      | `"false"` in `[vars]` and `[env.staging.vars]`, turned on by our staging deploys (`PRO_ON`); `true` in `.dev.vars.example`                     |
| `SUBSCRIPTION_KEY` | A secret, the same value as the service's `SUBSCRIPTION_KEY_<APP>`; `dev-<app>-subscription-key` locally                                       |
| `SUBSCRIPTION_URL` | Unset in production (the client's default); staging's in `[env.staging.vars]`; `http://localhost:8794/api/subscription` locally                |
| `SUBSCRIPTION`     | The service binding to `liveworkspace-subscription` (`-staging`). Staging's is on; production's is commented out until that Worker is deployed |

## Constants

From `packages/subscription` (the contract):

| Constant                        | Value      |
| ------------------------------- | ---------- |
| `GRACE_DAYS`, `GRACE_MS`        | 7 days     |
| `RENEWAL_TOLERANCE_DAYS`, `_MS` | 3 days     |
| `MEDIA_USAGE_OWNERS_MAX`        | 60 owners  |
| `SPEND_AMOUNT_MAX`              | 1,000      |
| `ITEM_NAME_MAX`                 | 120        |
| `GAUGE_KEY_MAX`                 | 200        |
| `ENTITLEMENT_FRESH_MS`          | 60 seconds |
| `ENTITLEMENT_STALE_MS`          | 24 hours   |
| `ENTITLEMENT_CACHE_MAX`         | 500 owners |
| `SUBSCRIPTION_CALL_TIMEOUT_MS`  | 3 seconds  |
| `SUBSCRIPTION_RETRY_MS`         | 10 seconds |

From `liveworkspace/apps/subscription/src/config.ts`:

| Constant                      | Value      | What                                                                                  |
| ----------------------------- | ---------- | ------------------------------------------------------------------------------------- |
| `MAX_BODY_BYTES`              | 4,096      | The largest request body                                                              |
| `RETURN_TO_MAX`               | 2,000      | The longest `returnTo`                                                                |
| `MOCK_CHECKOUT_TTL_MS`        | 30 minutes | How long a mock checkout's link works                                                 |
| `MOCK_PORTAL_TTL_MS`          | 60 minutes | How long a mock portal's link works                                                   |
| `MOCK_RENEWALS_PER_SWEEP`     | 200        | The most mock subscriptions one sweep renews                                          |
| `SERVICE_CALL_TIMEOUT_MS`     | 3 seconds  | How long a call to accounts or to media may take                                      |
| `REPORTED_MAX`                | 1e15       | The largest reported gauge value or item count                                        |
| `ITEM_ID_MAX`                 | 200        | The longest item id                                                                   |
| `ME_TEAMS_MAX`                | 50         | The most teams `/me` answers for                                                      |
| `MEMBERS_FRESH_MS`            | 30 seconds | How long a team's member count is remembered in an isolate                            |
| `MEMBERS_CACHE_MAX`           | 500        | The most teams' counts one isolate remembers                                          |
| `SPEND_MONTHS_KEPT`           | 13         | Months of spend counters kept, the current one included                               |
| `SEATS_CHECK_EVERY_MS`        | 30 minutes | How often a subscribed team's seats follow its members                                |
| `SEATS_CHECKS_PER_SWEEP`      | 200        | The most teams checked in one sweep                                                   |
| `GONE_CHECK_EVERY_MS`         | 1 hour     | What turns the sweep's pages of owners                                                |
| `GONE_CHECKS_PER_SWEEP`       | 500        | The most owners asked about in one sweep, 100 a call (`MAX_OWNER_STANDINGS`)          |
| `GONE_CANCELS_PER_RUN`        | 20         | The most gone owners' subscriptions cancelled in one run                              |
| `GONE_ACCOUNTS_TRUSTED`       | 5          | Closed accounts believed at once whatever the share; past it, not when half or more   |
| `PAYER_CHECKS_PER_SWEEP`      | 500        | The most payers accounts is asked about in one sweep                                  |
| `PAYERS_LET_THROUGH`          | 5          | The most recorded leavers believed in one run while the safety stop is on             |
| `PAYER_STOPS_PER_RUN`         | 20         | The most leavers' subscriptions stopped or looked at again in one run                 |
| `PAYER_RECHECK_EVERY_MS`      | 1 day      | How often one stopped is looked at until it is over, and an unknown payer tried again |
| `PAYERS_WORKED_OUT_PER_SWEEP` | 20         | The most payers from before they were kept worked out in one sweep                    |
| `REMIND_BEFORE_MS`            | 7 days     | How long before Pro ends the admins are reminded                                      |
| `NOTICES_PER_RUN`             | 50         | The most leavers whose emails one run sends                                           |
| `NOTICE_TIMEOUT_MS`           | 20 seconds | How long accounts may take to send one                                                |
| `PEOPLE_PER_POKE`             | 20         | The most people one poke names                                                        |
| `PRICES_MAX_AGE_SECONDS`      | 300        | How long a browser may keep the prices                                                |

## Back from the checkout, in the browser

`packages/subscription-ui/src/provider/`, all in the `SubscriptionDriver` chunk.

| File                      | Role                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `return-marker.ts`        | The word of leaving, the return address and its `subscribed` param, `claimWelcome`                                                         |
| `useSubscribedWelcome.ts` | What to say and when: the gain, the wait, the one showing                                                                                  |
| `SubscribedNotice.tsx`    | The modal: the shared `Dialog` with `surface="ink"`, `modal` and `initialFocus="container"`, its pill `HeaderCloseWell` with `tone="dark"` |

- `liveworkspace:subscription:leaving` (session storage): `{ owner, kind, id, paid?, arrived? }`, written as the browser
  leaves for the checkout or the portal. `owner` is any payer, an organisation's included; `id` is new for each leaving;
  `paid` says the owner was on a paid tier already, as last read.
- A page that opens with a `checkout` word that isn't `paid` has an arrival. It marks the word `arrived`, so the
  focus reread leaves it alone. The word goes when the modal shows, or once the read says the owner is still Free.
- The gain is the owner's summary in `/me` (an entered team's included), or an organisation's `GET /organisation`, read
  again with each `/me` until it is paid.
- It shows after `WELCOME_SETTLE_MS` (300 ms) with `consentCoveredNow()` false (`@liveworkspace/ui/consent-cover`: an open
  modal, or a start panel's `data-lw-sheet-open`), and looks again every 300 ms while covered.
- `liveworkspace:subscription:welcomed` (local storage): the `id` last shown. A tab that finds its own `id` there (a
  duplicated tab carries the same session storage) says nothing. Local storage refused: that tab shows it.

## The client an app's Worker holds

`subscriptionClientOf(env, app)` (`packages/subscription/src/client.ts`):

- With `PRO_ENABLED` off it makes no request: `entitlement` is `null`, and every spend and gauge is allowed.
  `limitOf(entitlement, key, legacy)` gives the legacy cap for a `null` entitlement.
- An entitlement is cached per owner for 60 seconds in the isolate (at most 500 owners).
- A call is given up on after 3 seconds.

What a call came to decides the rest. The two failures are never read as one another:

| The call                                                                                            | Entitlement                                                                                        | Spend, gauge add                                                             | Logged                                                                                      |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Answered**, in the shape its route gives                                                          | The answer, cached                                                                                 | The service's own answer                                                     |                                                                                             |
| **Out of reach**: no answer in 3 seconds, a failure on the way, a 5xx, a body that is not JSON      | The last answer for up to 24 hours, then Free. `confirmedEntitlement`: that answer, then `unknown` | `ok: true`, `used: 0`, `unmetered: 'unreachable'`. Nothing is counted        | No. The service is left alone 10 seconds                                                    |
| **Refused**: any 4xx (401 for a rotated key, 400, 404, 429), or a 200 that is not the route's shape | Free, and the last answer is NOT used. `confirmedEntitlement`: `unknown`                           | `ok: false`, `used: 0`, `unmetered: 'refused'`                               | `console.error`, once per 10 seconds, with the app, the route and the status, never the key |
| **No key** (Pro on, `SUBSCRIPTION_KEY` unset or empty): nothing asked                               | Free. `confirmedEntitlement`: `unknown`                                                            | `unmetered: 'no_key'`: `ok: true` with Free's limit and `used: 0`, uncounted | No                                                                                          |

- A fresh cached entitlement (under 60 seconds) is used without a call, whatever the service would say.
- `limit` in a client's own answer is the owner's last known limit, else Free's. `unmetered` is absent on the
  service's own answer, so a caller can tell a count it may show from one it may not.
- `refusedByService(result)` is true for the third row only: the caller refuses the work as "could not be checked"
  (never "limit reached", never an offer to upgrade).
- An entitlement is only taken for the owner asked about, with whole seats of 1 or more. Each limit is checked on its
  own (`limitFrom`): a number of 0 or more, `null` only for a limit some tier leaves unlimited, a boolean for
  `ownAiKey`, `calendarFeeds`, `readerInsights` and `customDomains`. A key the service did not send, or sent as anything else, takes this build's own figure for that
  tier and those seats (`limitsFor`), so an app deployed before the service never reads a new limit as unlimited.

An item's room holds an `ItemTier` (`packages/subscription/src/item-tier.ts`) over the client. Its `settle(item,
counts)` is how item counts heal (spec "Meters"): with Pro on and an owner, it reads the limits if they are stale,
then tells each count with `recount` (never refused), skipping one equal to what this room last told. Every app's room
calls it for its rules (`settleRuleCount`, `@liveworkspace/automations/room`) in its daily upkeep; liveknowledge also
for a knowledgebase's pages, and liveknowledge and liveplanner also when a session joins, in the background. So a
room costs at most one count call a meter for each wake someone opens it in, and one a day.

How each caller copes with a refusal by the service (`refusedByService`):

| Caller                                              | Does                                                                                                                                                                               |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| liveplanner, a rule's messages (`automation-sends`) | None is sent; the step's line reads "Webhook deliveries could not be checked, so nothing was sent"                                                                                 |
| liveplanner, an AI step (`automation-ai`)           | The step is skipped: "AI credits could not be checked, so the AI was not asked"                                                                                                    |
| liveplanner, Describe a Rule, a Plan, a Form        | 503 (`automation_ai_unavailable`, `plan_draft_unavailable`, `form_draft_unavailable`); no model asked                                                                              |
| liveplanner, publishing a roadmap                   | The request fails (500): nothing is published uncounted                                                                                                                            |
| livehuddle, the call meter                          | A join that needs a minute paid is refused 503 `calls_off` (`unconfigured`); a running call keeps going and its minute is asked for again each minute; nothing is recorded as used |
| livediagram, a photo read                           | 503 `ai_not_configured`; no model asked                                                                                                                                            |
| media                                               | Reads entitlements only: an owner reads as Free                                                                                                                                    |

### Built-in AI ceilings

`built-in-ceilings.ts` (spec "Credits first, ceilings behind"): `BUILT_IN_CEILING_PER_PERSON_PER_DAY` (1,500, a Pro month for a space of five) and `BUILT_IN_CEILING_PER_ITEM_PER_DAY` (3,000); `builtInDailyCap(legacy, metered, ceiling)` answers the day's
bound a route hands its counter (the legacy cap unless metered, then the higher of the two); `itemTierMeters(tier)` is
metered for a room's `ItemTier` (on, with a payer); `builtInCeilingWords(way)` says the ceiling with no figure. Every
counter already took its cap as an argument (`spendAsk`, `spendSetupDraft`, `spendPlanDraft`, the room's AI day), so no
binding, class or migration changed. Metered is decided before the count: Ask reads its payer (`builtInPayer`) first,
liveknowledge `builtInMetered(env, head)`, liveplanner `draftMetered(env, payer)`, a room `itemTierMeters`.

## The sweep

Hourly (`17 * * * *`), `sweepSubscriptions`, and nothing when `PRO_ENABLED` is off.

First of all, `sweepGoneOwners`, only with an OAuth client at accounts: a page of 500 rows not ended, in owner order,
the page chosen by the hour so every owner is reached with nothing kept. Accounts is asked in calls of 100
(`readOwnerStandings`), a failed one stopping the asking; `believable` is the mass guard; then up to 20 gone ones are
ended, the starting point moving by the hour so ones that keep failing don't hold back the rest. For a Stripe row: `GET
/subscriptions/:id` (404: the row ends), its `metadata.owner` must be the row's owner, by either name of a person's own space (another scope: only the row
ends, its billing has moved; none: an error, left), `DELETE` unless it is `canceled` or `incomplete_expired` (no
`Idempotency-Key`: a key would replay a failure), then `syncSubscription`, and where that writes nothing a guarded
update ends the row. Mock and `organisation` rows get the guarded update alone. An `o:` row ends its teams' rows too.
`syncOrganisation` runs `endGoneOwners` for an organisation accounts answers 404 for.

Then `sweepPayers` (spec "Whose card pays"), in this order: up to 20 payers worked out (`workOutPayers`); up to 500 payers
of rows not ended, asked about longest ago first, put to accounts 100 a call (`readPayerStandings`, with each one's `paying_since`), under `believed` (more than 5 people gone and half or more of those
answered for: the recorded ones 5 a run by `period_end`, the rest `held_at`); up to 20 due a stop or another look (`STOPS_DUE`: left and never confirmed, hourly; left or replaced and not over,
daily); then the emails due. For a Stripe one `stopCharging`: `POST cancel_at_period_end` unless it ends already; with no
`open` or `draft` invoice, its waiting invoice items are deleted, or where the key may not, `pause_collection` is set to
`void`; with one, or when it isn't `active` or `trialing`, `pro_until` is kept, the subscription is `DELETE`d and those
invoices are voided, and it is only confirmed once none has `auto_advance`. Then `syncSubscription`, which reads one that is
`canceled` but has a `pro_until` ahead as `cancelling` until then.

`syncSubscription` itself holds a subscription to its word on every read: one whose payer left, or that was replaced, and is
renewing again is stopped again; any other set to end has its waiting items deleted, and its failed invoice's
`auto_advance` turned off (marked `held_by_cancel`, and on again when it is resumed). A new subscription whose metadata
`takes_over` names the row's, while that is `cancelling`, takes the row and marks the old one `replaced_at` in one batch.
A checkout sends `payer` and `paying_since` (ms), and to take over `takes_over`, `first_charge_at` and `billing_cycle_anchor` with
`proration_behavior: none`.

Then `nameDueAtStripe`: up to 20 spaces whose new name Stripe has not taken, the longest untried first.

Next, only where the mock provider may be used (never in production): up to 200 `active` rows of the mock's whose
period has ended, oldest first, each moved on to the period now falls in (`renewedTo`), a month at a time on its
anchor day. A write lands only on the row it was worked out from (same owner, still `active`, same `period_end`).

Then the 20 organisations kept in step longest ago, and more than half an hour ago (`syncOrganisations`): their teams'
rows follow their subscription's renewal, coverage and people, and their seats are set at the provider.

Then one batch of six statements, each on an index. The two that end a row change what nobody is entitled to: they
write what `stateAt` already said, and `ended_at` is the moment the clock ended it (`liveUntil`), not the sweep's.

1. `active` rows whose `period_end` is 3 days or more past become `ended` (`ended_at = period_end + 3 days`).
2. `cancelling` and `past_due` rows at or past both `period_end` and `grace_end` become `ended` (`ended_at` the
   later of the two).
3. Expired mock checkout sessions go.
4. Expired mock portal sessions go.
5. Spend counters older than 13 months go.
6. Requests for Pro 30 days old go.

Then, only with an OAuth client at accounts: the 200 subscriptions (My Work's and spaces', never `complimentary` ones' price) whose seats were checked longest ago, and more
than half an hour ago (so every hourly run finds a team due), get their seats set from their joined members, counted 50
teams a call (an organisation's own row is left to its sync). A team accounts could not answer for, or whose seats
Stripe could not take, keeps its seats and is asked again by the next run.

## What media holds

Image Storage and Walkthroughs Stored are not kept here. `mediaUsage(env, owners)` asks media, `POST
<MEDIA_URL>/app/usage/owners` with `{ owners }` (at most 60 scopes), `X-Media-App: subscription` and `Authorization:
Bearer <SUBSCRIPTION_KEY_LIVEWORKSPACE>`, through the `MEDIA` binding and through the public route when the binding
is absent or fails. Media counts each owner's bytes and walkthroughs from its own rows in one batch
([media's blueprint](../../006-media/blueprints/media.md) "What Subscription shows"). `/me` merges the answer into each
owner's usage; an owner media holds nothing for reads 0. No key, no answer in 3 seconds or an answer that is not one:
the two figures are left out of the usage and the read still answers.

Reporting them from media was dropped for this: a report was only made after an upload, a delete and a stored
walkthrough, so a release, either sweep, a copy, a guest's merge and an account's deletion left the figure wrong,
and two reports could land out of order. A read of the rows the caps are enforced on cannot be wrong in either way.

## Seats

A space's seats are its joined members, never fewer than 1, with no most: at checkout, hourly from the sweep, and by
`set_seats` in the mock portal (until the sweep next counts the team). The entitlement reads `seats` from the
row, so the hot path never asks accounts. `/me` shows every team's `members` from accounts (remembered 30 seconds, one call
a read at most, for every team at once), a subscribed team's beside the `seats` billed so the page can say they are
catching up; a subscribed team accounts did not answer for shows its `seats`.

## Local development

`corepack pnpm dev:workspace` starts the Worker with the other services; `corepack pnpm dev:subscription` starts it
alone on 8794. Its `dev` script copies `.dev.vars.example` to `.dev.vars` when there is none and applies the
migrations to the local D1. The site's dev server forwards `/api/subscription/*` to it
(`liveworkspace/apps/site/next.config.ts`, `SUBSCRIPTION_DEV_ORIGIN`), so an app's page reaches it at
`http://localhost:3000/api/subscription` across origins, as it reaches the Community. An app's api reaches it at
`SUBSCRIPTION_URL` with its `SUBSCRIPTION_KEY` (each api's `.dev.vars.example`).

The pages read `NEXT_PUBLIC_PRO_ENABLED`, which each editor's and marketing app's `.env.example` lists, off. To see
Pro in an app locally, set it for the app's dev servers, either in the shell
(`NEXT_PUBLIC_PRO_ENABLED=true corepack pnpm dev:diagram`, and the same for `dev:workspace`) or as a line in the
app's `.env.local` (`<product>/apps/editor/.env.local`, livedesign's `apps/live/.env.local`, and
`liveworkspace/apps/site/.env.local`), then restart the dev server: Next reads it when it starts. The api and media
already read `PRO_ENABLED=true` from the `.dev.vars` their `dev` scripts copy from `.dev.vars.example`.

Every editor mounts the one `SubscriptionProvider` in the provider all five share
(`packages/workbench/src/components/providers/auth-provider.tsx`), inside its auth context, from the kit's
`/provider` subpath so the first load carries only the context. Its `account` is `checking` until the session
answers and on the workbench embed's page, where nothing is asked.

The e2e stacks (`scripts/e2e-stack/stack.mjs`, media's `scripts/e2e-media.mjs`) start their api, index and media with
`PRO_ENABLED:false` and run no subscription Worker.

## Before the first deploy

The Worker deploys like any other. Its staging database is pinned in `wrangler.toml`; production's still holds the
placeholder id, so its first production deploy finds or creates `liveworkspace-subscription` (`ensure-d1.mjs`,
docs/ci.md "A new database") and its notice names the id to pin. Then:

1. Set the secrets on both Workers: one `SUBSCRIPTION_KEY_<APP>` per app, `ACCOUNTS_CLIENT_ID` and
   `ACCOUNTS_CLIENT_SECRET` (a team cannot be subscribed or its billing changed without them, and seats follow
   members with them), and Stripe's `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (the sandbox's on staging).
   Set `SUBSCRIPTION_KEY` on each api, on media and on the index.
2. Once it is deployed, uncomment the `SUBSCRIPTION` service binding in each api's and media's `wrangler.toml`
   (staging's are on).
3. Turn Pro on for the environment: `PRO_ON` in `.github/scripts/deploy-group.mjs` (staging's is on). Its deploys then
   give every Worker `PRO_ENABLED` and every page build `NEXT_PUBLIC_PRO_ENABLED`; each `wrangler.toml` keeps
   `"false"`, so a fork stays off.

Production's Stripe Prices and portal are empty until `stripe:setup` runs with the live key, and the mock cannot be
turned on there: with Pro on in production before then, every owner is Free and Subscribe answers that billing is
unavailable. Deploying media with this Worker matters too: the `MEDIA` binding names `liveworkspace-media`.

The status page has no check for it yet (`liveworkspace/packages/status`): a check would read red while Pro is off.

## Tests

`liveworkspace/apps/subscription/src` (Vitest, a real SQLite behind the D1 API):

| File                                         | Covers                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.test.ts`                              | Every route 404 with the flag off (and nothing read), only the API's path served, 405s, the cron, CORS per environment, a D1 outage as a 503                                                                                                                                                                                                                                                |
| `internal-routes.test.ts`                    | App keys; entitlement for a person and a team, pooled limits, the clock; spend at the limit, at 0, concurrently, per month; gauges; item usage; `readOwners`                                                                                                                                                                                                                                |
| `meters/spend-unlimited.test.ts`             | A spend against no limit: taken, counted, answered `limit: null`                                                                                                                                                                                                                                                                                                                            |
| `browser-routes.test.ts`                     | Prices by country and the override; 401s; `/me` and `/owner` shapes, a member's view of a team, one accounts call a read, media's figures; checkout and portal permissions, the admin asked of accounts, `returnTo`, the provider failing closed, production without the mock, budgets; every Free team counted in one call; the person's name on a checkout; Ask an Admin and Back on Free |
| `billing/mock-routes.test.ts`                | The checkout (pay, cancel, expiry, a spent link), every portal action and refusal, the clock, two changes at once; no mock route in production; Renew and seats bounded; a demoted admin's session                                                                                                                                                                                          |
| `billing/stripe/units.test.ts`               | The signature, form encoding, config, each event's subscription, and every Stripe state's row                                                                                                                                                                                                                                                                                               |
| `billing/stripe/stripe-routes.test.ts`       | Checkout fields, one open checkout, a paid one meanwhile, the portal, every webhook path and refusal, the sweep's seats and day-old reads                                                                                                                                                                                                                                                   |
| `subscriptions/state.test.ts`                | Every change from every state, the clock, `liveUntil` in SQL against TypeScript, the anchor day, the mock's renewal, a new row, entitlement and summary                                                                                                                                                                                                                                     |
| `sweep.test.ts`                              | Lapsed rows by the new rules, the mock's renewals (and none in production), expired sessions, old counters, seats following members                                                                                                                                                                                                                                                         |
| `gone-owners.test.ts`                        | Each kind of owner cancelled, `past_due` and `cancelling` too; nothing on any answer but `gone`; the mass guard; Stripe failing, then retried; already cancelled or missing; mirrors and the mock; pages and caps; a late checkout; the poke, forged and malformed                                                                                                                          |
| `payers/journeys.test.ts`                    | The money, against a Stripe that bills as time passes: every state a payer can leave in, the next payer's card, two at once, checkouts open, who may open the portal, failures, organisations                                                                                                                                                                                               |
| `accounts/test/billing/payer-leaves.test.ts` | Both Workers' own routes and databases together, every space in an organisation: each way of going, that organisation's admin or not; paying from outside the space; moves and merges; the next payer; the money throughout                                                                                                                                                                 |
| `payers/work-out.test.ts`                    | Each way a payer is worked out, and each way one isn't                                                                                                                                                                                                                                                                                                                                      |
| `own-spaces/own-space.test.ts`               | Converting, against a Stripe that bills: twice, at once, a crash before Stripe is told, both names holding something, a webhook and a checkout from before, put back with use since, a payer who leaves, an account that closes in each state, guests                                                                                                                                       |
| `spaces.test.ts`                             | Which owner each name is, converted or not; a shared My Work not converted yet                                                                                                                                                                                                                                                                                                              |
| `payers/mock.test.ts`                        | The same journeys through the mock, and `/internal/pays`                                                                                                                                                                                                                                                                                                                                    |
| `seats.test.ts`                              | Joined members counted, remembered, unknown when accounts cannot say                                                                                                                                                                                                                                                                                                                        |
| `origins.test.ts`                            | `returnTo` and the env readers                                                                                                                                                                                                                                                                                                                                                              |
| `schema.test.ts`                             | The tables, their checks, and an index under every hot and sweep statement                                                                                                                                                                                                                                                                                                                  |

`packages/subscription/src/*.test.ts` hold the contract to 100% of lines, branches, functions and statements
(`corepack pnpm --filter @liveworkspace/subscription test:coverage`).
