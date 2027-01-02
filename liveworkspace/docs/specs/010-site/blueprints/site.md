# liveworkspace.app: blueprint

Derived from [site.md](../site.md) and [site-switcher.md](../site-switcher.md). The spec decides; this file only adds engineering precision, read from the code. Defaults are cited as `SITEn`. Paths are relative to the repository root.

## Domain and naming

| Term          | Identifier                         | Meaning                                                    |
| ------------- | ---------------------------------- | ---------------------------------------------------------- |
| Site          | `@liveworkspace/site`              | A static Next.js export, served as Worker assets           |
| Explorer page | `/explorer/*`                      | The One Explorer, also served on each app's address        |
| Community     | `/community`, `/community/post`    | Every app's posts, also served on each app's address       |
| Blog          | `/blog`, `/blog/<guide>`           | Guides as data, built as static pages (site.md "The Blog") |
| Sign-in pages | `/sign-in`, `/sign-up`, `/consent` | Accounts' pages, drawn by the site                         |
| Site switcher | `@liveworkspace/sites`             | Every site, in the public, Explorer and Community headers  |

## Behaviour and state

### Who is signed in (`lib/session.ts`)

One `GET /api/auth/get-session` per page load, however many parts ask (`useSession`): `checking`, then `out` or `in
{ name, fullName, colour, picture, email, joined }`. A network failure or a 5xx is asked again (`SESSION_RETRY_MS`)
before it reads as `out`, then once more on `online` or when the page is looked at again. The Explorer on an app's own address skips it: there the app's
session is the one that counts (`components/explorer/AppAccountControl.tsx`). A colour picked in Settings repaints the
avatar at once (`setSessionColour`). `signOut` resolves false when the API refused. `AppAccountControl` wraps the
control in a positioned box with `SignedOutHereNotice` (`@liveworkspace/account-menu`) named by `pageApp()`, so after a
sign-out of that app alone the reloaded page says so (`components/explorer/app-account-control.test.tsx`; Work Tracker
1283, accounts.md "Signed out of this app only"); on liveworkspace.app (`pageApp()` null) it draws none.

Signing out from the Explorer leaves it (Work Tracker 1443, accounts.md "From the Explorer"). On liveworkspace.app,
`useExplorerIdentity` sees the session go `in` then `out` and, instead of asking for a token again (which made a
guest and reloaded a team's page as that guest), forgets the cached token, sets `identity` to null (the Explorer's
skeleton, none of the old account's teams or items) and replaces the page with `SIGNED_OUT_HREF` (`/`,
`lib/explorer/signed-out.ts`); after that the hook asks nothing, Try Again included. On an app's address the site's
`appSignOut` passes `returnTo: SIGNED_OUT_HREF` to the account menu's, so the hop (or the straight return) lands on
the app's landing page rather than the Explorer, whose reload would take a guest hand-off. Pinned by
`components/explorer/explorer-sign-out.test.tsx` (the real session and token modules: after `POST …/sign-out`, no
request at all), `useExplorerIdentity.test.tsx` and `lib/explorer/app-sign-out.test.ts`.

### Opening from an open item (`components/explorer/useItemArrival.ts`)

`/explorer?item=<id>` ([one-explorer.md](../../004-index/one-explorer.md#opening-from-an-open-item)): `pending` while
the person is unknown and the place is looked up (Offline's list, else one `GET /items/:id` through
`resolveItemView`), during which ExplorerShell shows the skeleton; then `router.replace` to the place, or, when the
index can't answer, the address without `item`. From the answer until the address first shows the place, the hook
hands back the place as `view`, and ExplorerShell renders the Explorer on it rather than on the address's view, so
the Explorer draws without waiting for the router's move (its lists key on the view's path, so the move fetches
nothing again); once the address has shown the place the hook hands back the address's view, wherever the person
goes. `arrivedItem` is the id while the view shown is that place (whatever the lens), handed to the Explorer, whose
list views bring it into their window and mark it.

### Signing in (`components/account/SignInFlow.tsx`, `lib/accounts.ts`)

Steps `email` → `code` → `name` (only when the account has no name) → `done`:

1. `GET /sign-in-options` says whether Google is on and Turnstile's site key.
2. `POST /email-otp/send-verification-otp { email, type: 'sign-in' }` with the Turnstile answer in
   `x-captcha-response`; `POST /sign-in/email-otp` with the 6 digits.
3. `GET /get-session`; with no name, `POST /update-user` with the first and last name.
4. With an app's OAuth request on the URL (`signedOAuthQuery`), `POST /oauth2/continue` (`created: true` when
   registering) and the browser goes where it answers; without one, back to the `return` path, kept only when it is a
   path on this site (`returnPath`).
5. Google: `POST /sign-in/social`; a mark in the tab's `sessionStorage` (`liveworkspace:google`) tells the return trip.

The email step ends with `TermsConsent` (`@liveworkspace/subscription-ui/terms-consent`) under its button, on both
pages: the Terms of Use and Privacy Policy, linked on liveworkspace.app (`workspaceOriginFor`), opening in a new tab.

`busy` is set at the press and cleared only on a failure, on the `done` step, or on `pageshow` with `persisted`
(Back into a page the browser kept); steps 3 and 4 and the navigation run under the same busy label.

The API is `/api/auth` on liveworkspace.app and `/api/workspace/auth` on an app's address (`accountsApi`). There, the
last step asks `POST /handoff/start { return, bind }` and goes top level to liveworkspace.app, which sends the browser
on to the app's callback; `bind` is the nonce hash from `?handoff=` (43 base64url characters), kept for the tab so a
consent step after signing in still has it ([sign-in.md](../../003-accounts/blueprints/sign-in.md)).

### The Explorer's host (`lib/explorer/host.ts`)

The app the person came from: `?from=<app>`, else the referrer's site, else none (every app's work). Decided once a
visit (`components/explorer/explorer-landing.ts`); then `keepFrom` puts `?from=<app>` back on every Explorer address
the page moves to (the Explorer's links, its navigation, a search result, an editor's door), unless the page is on
the app's own address (Work Tracker 1681). The last app is
kept in `localStorage` (`liveworkspace:explorer-app`, `lib/explorer/arrival.ts`): what New makes and whose welcome Home shows in no app; it never
filters the lists. On an app's address the app is the host's. Settings opens through `?settings=<section>`.

Three parts are modules of their own, which `host.ts` hands on, because pages outside the Explorer read one of them and
none of the rest: `arrival.ts` (the app the person came from, which every page that asks for a session reads),
`keep-from.ts` (`keepFrom`) and `item-addresses.ts` (an item's, a share link's and New's addresses). Such a page imports
the part, never `host.ts`.

Which apps is the Explorer's own (`useAppsInAddress` in `packages/explorer/src/explorer/Explorer.tsx`): read from
`?apps=` (`EXPLORER_APPS_PARAM` in `@liveworkspace/sites`) as the page mounts, written back with `replaceState`, and
never stored. An app's own pages hand it the app (`explorerHomeHref`, `explorerLandingHrefHere`), so the Explorer
opened from them starts on that app; `?from=` carries no filter, so an editor's links start on All Apps (Work Tracker
2051).

### Appearance (`lib/appearance/`)

One store for the whole site (`SITE_APPEARANCE_STORE`, `createAppearanceStore` from `@liveworkspace/ui`), under the
key `appearanceKeyForHost` names for the page's own address when the module loads: the app's own
(`APP_APPEARANCE_KEYS`, each the `APPEARANCE_STORAGE_KEY` of `<app>/packages/ui/src/appearance/appearance-storage.ts`)
when `appOfPageHost` finds one, else `PLATFORM_APPEARANCE_KEY` (`livediagram:v2:ui-mode`). The root layout inlines
`siteAppearanceBootScript()` at the top of `<body>`: a `{host: key}` map built from `appHosts()`, the bare host
looked up, or locally `localhost:` plus the first port of its block (`PORT_BLOCK`), falling back to the platform's
key, then the shared rule (`dark` paints dark, `light` stays light, anything else follows `DARK_MEDIA_QUERY`), all in
one `try`. The rail's and the Explorer bar's `SiteAppearanceToggle`, `useSiteAppearance` (previews, telemetry
colours) and the root error page read this store alone; no product UI package's store is read
(`appearance-guard.test.ts`). The boot does not read an E2E stack's `liveworkspace-app` meta; the store does
(through `appOfPageHost`) and repaints on hydration.

### The site switcher's logo tap (`packages/ui/src/SiteSwitcher.tsx`, `packages/ui/src/touch-tap.ts`)

The switcher wraps the header's logo in a `display: contents` span with a capture-phase click handler. A click on a
link inside it, while the card is shut, is a tap when `isTouchTap(event, pressedWith)` says so: never a keyboard
click (`detail === 0`), else the `pointerType` of the `pointerdown` that started it (`pressedWith`, kept by a
capture-phase `pointerdown` handler on the same span and cleared by each click, since iOS Safari's click from a tap
can name a `mouse` pointer), else the click's own `pointerType` when the browser gives one, and otherwise
`matchMedia('(pointer: coarse)')` (SITE4). A tap cancels the navigation, keeps the link's `href` and opens the card
(`openMenu('checked')`, as a chevron click does). While that `href` is kept, the current site's row links to it in
place of its usual address, so home is still reachable; until then (and always, with a mouse or the keyboard) every
row is unchanged. With the card
open, a tap on the logo is not intercepted and follows the link. Outside taps close it through `useClickOutside`, as
before.

### The categories (`packages/sites/src/index.ts`, `packages/ui/src/rail-list/`)

`APP_CATEGORIES` names the categories in order, `AppSite` (`Site` plus a required `category` and `makes`) is an app's
row, and `appsByCategory` groups a list of them, leaving out an empty category. Two shared parts draw them:

- `RailList`: a rail with the chosen group's list beside it, and an optional foot. Used by the switcher's card and the
  Explorer's Which Apps panel. Every group's list is in the same grid cell, the others `invisible` and `inert`. A mouse
  over a rail row shows its group after `RAIL_HOVER_MS` (120); focus shows it at once; a touch never does by hovering.
- `TabBar`: the bar of tabs, as a tab list or, inside a menu, as `menuitemradio`s. Used by the switcher on a phone, the
  Explorer's sheet, and the front door's orbit (`look="hero"`).

The switcher is in every page's first load, so its phone form (`TabbedLists`, with `TabBar`) is a chunk of its own, fetched
once a phone's page is up; a tap that beats it opens the wide form.

Arrow keys are `moveInRows` (`rows.ts`): a control carries `data-arrow`, and its line of controls `data-arrow-row`. The
switcher's card is still one `useMenu` menu: the arrows are taken on the way down, before `useMenu` sees them, which keeps
Escape, Tab, Enter and typing.

`packages/sites/src/fourteen-apps-testing.ts` is a list of fourteen apps (five, five and four) for tests and pictures
alone; `SiteSwitcher`, `HubArt` and `HeaderScope` take it as `sites`. Nothing that ships imports it.

### The orbit (`components/landing/HubArt.tsx`, `HubStage.tsx`)

`HubArt` is a server component: it draws every category's tiles, lines and glows, and hands them to `HubStage`, the one
client part, which holds which category shows. `HubStage` waits `HUB_TURN_MS` (4500) between categories, and only while
nothing is picked, pressed still, pointed at, focused, hidden, off the screen or under reduced motion (`useWhileSeen`
from `@liveworkspace/brand`). `lw-stream` moves each line's dashes by `transform`, one dash and gap at a time.

### The current site's row (`packages/ui/src/SiteSwitcher.tsx`)

A click on the current site's row is cancelled (`preventDefault`) and
only closes the card when the link's address, resolved against the page's, is the page's own (origin, path and query;
the hash ignored): `isThisPage(href)`. A modified click (Cmd, Ctrl, Shift, Alt or a middle button) is never
cancelled. No header passes `hrefFor` on the Explorer, so every row there is the site's home (Work Tracker 1866).

### Old addresses

`/account`, `/account/settings…` and `/account/tokens` send the browser to `/explorer?settings=<section>`, the anchor
(`#profile`, `#notifications`, `#privacy`, `#accessibility`, `#tokens`) choosing it (`lib/account-redirect.ts`). The
retired Explorer addresses in the table below render the Explorer from the address.

### The status page's performance badges (`components/status/`; Work Tracker 1823)

`SpeedBadge` (`status-ui.tsx`) is a `<button data-speed="normal|slow|very|none">` with an icon and `SPEED_WORDS`,
tinted by `SPEED_LOOK` (`chip` in a group header, after the Uptime chip; `plain` in the hero's Performance tile). Its
card (`data-speed-card`, `aria-hidden`) opens on a mouse `pointerenter` and on focus, closes on `pointerleave` unless
pinned, on blur and on Escape; a click pins it open, a second click closes it, so a tap opens and closes it. The
card's words are always in a `hidden` span the button is `aria-describedby`. The card is absolute against the
nearest positioned ancestor (the header's chip row, the `relative` Stat tile), `inset-x-0` on a phone and `w-72`
from sm, below in a header and above in the tile (the hero is `overflow-hidden`). The hero's tiles are `grid-cols-2`
(Performance `col-span-2`), `sm:grid-cols-6` (three of 2, then Uptime and Performance of 3) and `xl:grid-cols-5`.

### The status page holding still (`components/status/`)

`StatusBoard` passes `historyPending` (the history's read still out, `stored === undefined`) to each
`ServiceGroupCard`, whose rows then draw `PendingHistory`: the cloud line, a flat strip (`h-7`) and its footer, in the
same classes as `HourlyLine` and `UptimeBars`, `aria-hidden` and marked `data-hourly="pending"`. The hero's title and
line, and each jump link's `StateBadge` (`hold="Checking"`), stack an invisible copy of the checking words under the
live ones (`HOLD`, a one-cell grid whose `::after` takes `content: attr(data-hold)`), so they never shrink below the
checking state's size; each header keeps an invisible performance badge (`data-speed-pending`, "Performing
Normally") beside the invisible Uptime chip; so does the "Checked by liveworkspace …" footer (`CHECKED_HOLD`, its longest within the hour),
and a browser line keeps its label's room once the shorter answer replaces it. Measured with a `layout-shift`
PerformanceObserver in Chromium: production scored 0.22 at 1316x860 (the jump links' second row going) and 0.39 at
1316x2000 (the history growing the cards too); held, 0.001 or less at 1316x860, 1316x2000, 1440x1600, 450 px and
390x844, whichever of the round and the history lands first.

### Settings' Delete Account on liveworkspace.app (`components/settings/SiteSettingsDialog.tsx`; Work Tracker 1758)

The site's `AccountHost` on liveworkspace.app carries `deleteAccount`, as on an app's address: it opens
`components/settings/SiteDeleteAccountDialog.tsx` (loaded with `next/dynamic` the first time it is asked for). That
dialog is `DeleteAccountDialog` from `@liveworkspace/workbench`, with no `appName` and no `localItems` (the copy then
names no app and has no Offline line), `sendCode` a `POST /api/account/deletion-code` and `deleteAccount(code)` a
`POST /api/account/close { code }` through `accountApi` (this origin, the session cookie), each read as the apps'
answers are (`deletionCodeSentOf`, `accountDeletionOf` over a `Response` made from the `ApiResult`'s status and
error). Its `DeferredAuthContext` names the session's account (`user.email` the session's address); `deleteAccount`
(ending the session) is the site's `signOut()`, whose failure is let go (the close already ended the session, so a
cookie left behind reads as signed out); `onDeleted` replaces the page with `/goodbye`. `profileRows`
(`@liveworkspace/settings-ui`) draws the `deleteAccount` row under its own **Danger Zone** section from
`AccountSection.deleteAccount`; the old `closeAccountHelp` pointer row is gone. An editor hands no `deleteAccount` (its
own catalogue draws the row), so no second row appears beside an editor's own Delete Account.

### Sorry to See You Go (`app/goodbye/page.tsx`; Work Tracker 1759)

A server component with no client code: `AccountPage alone` and a narrow `AccountCard`, every listed app's mark
(`AppMark`, `listedApps()`, eight since livemanage) in a row over the heading, two paragraphs, then the actions as anchors drawn with
`buttonClassName`: **Sign Up** (`/sign-up`, primary) and **Tell Us Why** (`CONTACT_DELETED_ACCOUNT_URL`, new tab,
`rel="noopener"`), and **Go to the Home Page** as a text link. `metadata`: its own title (`Sorry to see you go ·
liveworkspace`), `robots: { index: false, follow: false }`, no Open Graph. Not in `sitemap.ts`.
`CONTACT_DELETED_ACCOUNT_URL` (`lib/legal.ts`) is `CONTACT_URL` with `?q.<Subject question id>=I deleted my account`,
the liveplanner form's pre-filled answer (liveplanner/docs/specs/030-forms/blueprints/forms.md "Pre-filled answers").
Every delete flow reaches it through `goodbyeUrlFor(location.host)` (`@liveworkspace/sites`): each editor's
`SettingsDeleteAccountRow` passes it as `signOut`'s `redirectUrl` (the close already dropped the refresh cookie, so
the sign-out has no hop and the page goes straight there), and the Explorer's `AppDeleteAccountDialog` assigns it.

### Settings' Sign Out and Delete Account on an app's address (Work Tracker 1228)

On an app's address (`pageApp()`), the site's `AccountHost` carries `onSignOut: () => appSignOut()` (`lib/explorer/
app-session.ts`, the account menu's own app sign-out: `POST /api/auth/sign-out?return=/` (the app's landing page) on the page's own
origin, then the accounts site's hop it answers; `lib/explorer/app-sign-out.test.ts` pins that it signs out
everywhere, as the row's copy says, and `site-settings-app-account.test.tsx` pins the copy, Work Tracker 1283; when
the accounts site didn't answer it notes "Signed out of this app only" for the landing page, see above) and
`deleteAccount`, which opens
`components/settings/AppDeleteAccountDialog.tsx`, loaded with `next/dynamic` the first time it is asked for. That
dialog is `DeleteAccountDialog` from `@liveworkspace/workbench/components/dialogs/DeleteAccountDialog`, unchanged,
bound to the app: `appName` the app's name, `localItems` its `APP_ITEMS[app].nouns`, `sendCode` a `POST
/api/account/deletion-code` and `deleteAccount(code)` a `DELETE /api/account { code }` on the page's own origin (the
app's router sends both to the app's api) with `Authorization: Bearer` the app account's token (`appAccount()`), read
through the workbench's `deletionCodeSentOf` and `accountDeletionOf`; no token is `failed`. It reads the person through
a `DeferredAuthContext` the site provides: `user.email` the app account's address, `deleteAccount` (ending the session
once the data is gone) `appSignOut` with no navigation and `noteHereOnly: false` (no app is left signed in, so no
notice), throwing when the app refuses so the dialog says "Sign out to
finish". `onDeleted` goes to `goodbyeUrlFor(location.host)`, liveworkspace.app's `/goodbye`; `onDataDeleted` counts `Session Deleted Account` in the app's
name (`trackAppEvent`). `profileRows` (`@liveworkspace/settings-ui`) draws the `deleteAccount` row in its Danger Zone from
`AccountSection.deleteAccount`: a `SettingsRowShell` with the editors' description and a **Delete Account** button. A guest's
`AccountHost` is `{ guest }`, which has neither.

## Interfaces and contracts

The site has no server code: every page is static and calls the services on its own origin.

## Security and trust

No secrets: the site's Worker serves assets only. Pages read the session through accounts' routes.

## Performance and limits

Every page is prebuilt; first-load JavaScript is the cost to watch (each page's budget is in the products' perf
rules).

**Finish setting up loads with its card (2027-01-01).** The Explorer's Home card for a first run left for later
(`SetupCard`) is fetched only when it is due, which takes `/explorer` from 389.8 to 389.3 KiB.

**Chunk split after the Webhooks rework (2026-11-02, Work Tracker #207).** Commit `ad24a3eec8` (Settings › Webhooks
reworked) took first-load gzip on `/` from 209,145 to 210,152 B (+1,007 B) and on `/explorer` from 397,581 to 398,661 B
(+1,080 B), and one more script request on each (9 to 10 and 17 to 18 files). Comparing the first-load chunks of the
builds before and after, the same 45 modules sit in the changed chunks. One module grew: the vendored Lucide glyph
table (`packages/icons/src/lucide.generated.ts`), by about 1.2 KB raw, because the panel's lazy chunk imports up to 13 more
glyphs from it (`lucideBraces`, `lucideHash`, `lucideUsers`, `lucideSend`, `lucidePause`, `lucidePlay` and others).
Turbopack keeps that table as one module, so every glyph any chunk uses is in the copy the first load fetches, and the
largest shared chunk (62.9 KB) grew past the size Turbopack keeps a chunk under and was cut in two. No webhook code is in first-load;
the cost is the glyphs' path data plus the extra chunk's framing. The split is Turbopack's own choice and is left as
it is: the extra chunk is fetched in parallel, and a glyph added to the table will move the cut again. Watch the
table's size when adding glyphs to a lazy panel.

**Lucide a module per glyph (2026-11-09).** Since then each glyph is a module of its own (`packages/icons/src/lucide/`,
re-exported by `lucide.generated.ts`), so a first load carries only the glyphs its own code imports and a lazy panel's
glyphs stay in its chunk. `/` went from 223.1 to 220.3 KiB gzipped and every editor page lost 6 to 12 KiB.

**The error card loads on demand, and a budget (2026-11-12, Work Item 341).** Next ships `app/error.tsx` and
`app/global-error.tsx` in every page's first load, and Turbopack gives each its own copy of what they import, never
sharing it with the page's chunks. Both drew `PageError` statically (the shared empty state, `Button` and a
`lucideGlyph`, whose optical centring brings `svgpath` and `svg-path-bbox`), so since the browser bug hunt that added
them (`6a798b4b49`, #1181) every page carried three copies of the glyph maths. Both now draw
`components/LazyPageError.tsx`, a `lazyPanel` (`@liveworkspace/ui/lazy-panel`) whose chunk is fetched only when a
page fails; a failed fetch draws `PlainPageError`, the same words without the card. Measured with each build's own
export (every script the page's HTML asks for, gzip level 9):

| Page        | `ad24a3eec8^` | main before (`3236ee3d97`) | now       |
| ----------- | ------------- | -------------------------- | --------- |
| `/`         | 204.2 KiB, 9  | 223.2 KiB, 12              | 208.7, 11 |
| `/explorer` | 388.3 KiB, 17 | 385.7 KiB, 18              | 371.1, 17 |

(KiB gzipped, script files.) What `/` still carries over `ad24a3eec8^`, from the two builds' source maps: about
3 KiB was `global-error.tsx`'s own copy of the appearance store and the app list it resolves the address with
(the page stands in for the layout and must be light or dark as the site is; cut on 2026-11-14, below); about 2 KiB is the lazy
card's wrapper, the plain card, the title hook and Turbopack's async-import runtime, a copy in each error file; about
1.5 KiB is the app list itself growing with livehuddle (#1186, #1251) and each app's logo on sign-in (#1333); 0.5 KiB
is the account menu's dark-mode hover (#1606); 0.4 KiB is Next 16.4.2 to 16.4.5's runtime. Against that, the
glyph-per-module split (#1525) saved 2.8 KiB. `/explorer` is below its baseline because Settings and the Explorer's
panels moved out of its first load. The page's HTML (51.7 KiB gzipped on `/`) is not part of this budget.

The site's `build` ends with `scripts/first-load-budget.ts` (`lib/first-load/budget.ts`): it sums the same numbers
from `out/` and fails the build when `/` passes 216 KiB or `/explorer` 390 KiB. `app/first-load-lazy.test.ts` keeps
the error files' imports light and the check in the build.

**The root error boundary reads light or dark off the page it replaces (2026-11-14, Work Tracker 772).**
`global-error.tsx` no longer imports the Appearance store: its first render, which runs before its own `<html>`
replaces the page's, reads the `dark` class the layout's pre-paint script and store keep on `<html>`
(`useState(wasDark)`) and renders its `<html>` with it, so it is light or dark as the failed page was. Measured the
same way, from production builds before and after: `/` 208.9 to 206.2 KiB and `/explorer` 374.2 to 371.4 KiB, 2,782
bytes gzipped off every page (2,890 off five). Against import-free `error.tsx` and `global-error.tsx`, the two files
now add 2,110 bytes to every page: the lazy card's wrapper, the plain card and the title hook, a copy in each.
`app/first-load-lazy.test.ts` holds `global-error.tsx` to `react` and `LazyPageError`. The editors' root error
boundaries were measured the same day and add 327 to 414 bytes each (what they import is already in their layouts'
chunks; each product's `docs/specs/016-platform/web-performance.md`).

**The team Audit Log loads on demand (2026-11-17, Work Tracker 1240).** `/explorer` had crept back to 389,113 bytes
gzipped on main, 7 under its 380 KiB budget, so the archived-arrival toast (+128 bytes) put it over. The team view
(`packages/explorer/src/explorer/TeamPane.tsx`) imported the Audit Log statically, so every first load carried its
rows, filters and CSV export, which only a team's admins ever draw. It is now a `lazy` import inside `Suspense`, as
History is (`Dialogs.tsx`). Measured the same way: 389,241 to 379,814 bytes (380.1 to 370.9 KiB), the
same 19 scripts. The budget stays at 380 KiB.

**The team card loads with the team view (2026-11-19, Work Tracker 1315).** Holding the Inbox's done rows across a
reload (`packages/explorer/src/data/inbox-settled.ts`) took `/explorer` to 380.5 KiB, over its budget. The team view
imported the team card (a module since removed with the panel's Members dialog) statically, and Home's spaces and Invites took
`initialsOf` from the same module, so every first load carried the card's member rows, menus and Invite by Link
dialog. What the view needs before the card (`useTeamDetails`, `teamHeadline`, `initialsOf`) is now
`teams/team-details.ts`, and the card is a `lazy` import inside `Suspense`, its members skeleton standing in, fetched
by the Explorer's idle preload with the lazy sections. Measured the same way: 380.5 to 377.5 KiB (386,555 bytes), the
same 19 scripts. `panes-lazy-load.test.ts` keeps the card out of a static import. The budget stays at 380 KiB.

**Suggested edits in the Inbox (2026-11-22, Work Tracker 1362).** The Inbox's suggested edits and the toasts' page
column took `/explorer` to 389,325 bytes (380.2 KiB), over its budget. The Inbox pane is already its own chunk, so the
growth was what loads up front: the sidebar's count (`sections.ts`), the Inbox's actions and the shared toast stack.
A refused Accept or Dismiss now reads its error from `packages/explorer/src/inbox-refusal.ts`, imported only when an
app refuses; the Inbox's total sums every section rather than naming each; and inside the Inbox's chunk, a
suggestion's verbs, failure line and body load only when one is opened (`SuggestionPane.tsx`, with what the reader
needs first in `suggestion-answer.ts`). Measured the same way: 389,116 bytes (380.0 KiB), the same 19 scripts, 4 bytes
under. The budget stays at 380 KiB; the next addition to the Explorer's first load needs its own saving.

**The Inbox's count leaves its list model (2026-11-22).** The sidebar's badge, the rail's and Home's pill imported
`packages/explorer/src/explorer/inbox/sections.ts`, and with it the whole list model (filters, labels, entries), into
every first load. The count and its sections are now `inbox/inbox-count.ts`, and the row keys and settling
`inbox/inbox-keys.ts`; `sections.ts` re-exports both for the Inbox itself. Measured the same way: 389,116 to 387,795
bytes (378.7 KiB), 18 scripts, 1,325 bytes under. The budget stays at 380 KiB.

**Pro's account menu raises `/explorer` to 382 KiB (2026-11-22, Pro).** The Explorer's account menu now sits inside
the site's subscription provider (`SiteSubscription`, `packages/subscription-ui/src/provider/SubscriptionProvider.tsx`),
so its Pro badge and Upgrade to Pro read the person's tier. The provider's first-load half is its context and the
dialogs' open state; everything that asks the service or draws is the lazy driver, and the menu's Pro parts are their
own chunk. Measured from production builds on main at #2131: 387,795 bytes (378.7 KiB), 18 scripts, then 390,160
(381.0 KiB), 19 scripts, with Pro on or off in the build, since the flag is read at run time. Building without the
provider gives 379.6 KiB, so 1.4 KiB is the provider and 0.9 KiB the menu's lazy Pro parts and the Library's Pro
reads. Moving the Library's parsing into its panes was tried and cost 0.8 KiB more (a shared chunk). The budget is
382 KiB; the next addition to the Explorer's first load needs its own saving.

**Add Widget raises `/explorer` to 384 KiB (2026-12-02, Explorer Home "Widgets you add").** Home's three added
widgets (My Cards, Folder, Ask Knowledge) are one lazy chunk and the Add Widget dialog another, holding the add and
change logic; what stays eager is the layout's new ids and their checks (`packages/index-client/src/home-dash.ts`),
the widgets' names and the Add Widget button. Measured from production builds: main at #2421 380.8 KiB in 23 scripts,
then 382.3 KiB in 24. Most of the 1.5 KiB is the bundler splitting existing shared code into one more script, not
new code: the first cut, with each widget its own chunk and the dialog's logic eager, measured 382.5 KiB. The budget
is 384 KiB.

**Next 16.5 raises `/` to 216 KiB and `/explorer` to 388 KiB (2026-12-06, Work Tracker 1601).** The upgrade from
Next 16.4.6 to 16.5.0 changes no site code. Measured from production builds of main at #2470 before and after: `/`
211.7 to 214.3 KiB (12 to 13 scripts) and `/explorer` 382.0 to 384.4 KiB (23 to 22 scripts). On `/`, 1.8 KiB is
Next's own runtime (its React and router chunks and Turbopack's runtime) and 0.7 KiB is Turbopack 16.5 splitting one
shared chunk of 20.7 KiB in two. Neither is site code to make lazy, so the budgets move by the same few KiB of room
they had: 216 and 388 KiB.

**The apps' tours raise `/` to 217 KiB (2026-12-12, site.md "The front door" item 2).** Each app's section plays its
tour as a muted preview (`components/landing/TourPreview.tsx`), a client component: its observer, reduced-motion
check, Pause button and the hold while the player is open are in the first load, while the address (the tour list
and the sites list) is a further chunk fetched when a section first comes on screen, and the player stays the chunk
it was. Measured from production builds: main at #2619 220,658 bytes (215.5 KiB, 13 scripts), then 221,661 bytes
(216.5 KiB, 13 scripts), 1,003 bytes for six previews over a budget main had kept 526 bytes under. The budget is
217 KiB; the next addition to the front door's first load needs its own saving.

**The rail is its own chunk, and Send Feedback keeps `/` within 217 KiB (2026-12-16, Work Tracker 1583).** The
page-edge rail (`components/SiteRail.tsx`: the Share card, the appearance switch and Send Feedback's smiley) loads
through `components/LazySiteRail.tsx` (`lazy`, no fallback): it is fixed at the right edge and shown only from 1400px
wide, so it arriving a moment after the page moves nothing. Send Feedback's window is a further chunk on first use.
Imported eagerly the smiley put the front door at 217.3 KiB; with the rail lazy it is 214,969 bytes (209.9 KiB, 13
scripts), 7.1 KiB under, and `/explorer` 377.9 KiB.

**The glyph maths and the settings store leave `/` (2026-12-26).** `/` had grown back to 221,670 bytes (216.5 KiB,
14 scripts), 0.5 KiB under its budget. Two things in it were not needed for it. Every glyph's ink margin was measured
through `svg-path-bbox` and the general path library under it (`svgpath`), about 13 KB raw on any page that draws one
glyph in the browser; `packages/icons/src/path-bounds.ts` now reads a path's box itself, held to the library's answer
over every vendored glyph and brand mark (`path-bounds.test.ts`, the library's one remaining use): 216.5 to 212.8 KiB,
and `/explorer` 383.9 to 380.6 KiB. And the cookie choice (`components/SiteConsentNotice.tsx`) imported the settings
store statically, with the account API and every error's words, for a read only someone signed in makes: it is fetched
when that read is made. `/` is now 209.9 KiB in 13 scripts, 7.1 KiB under, and `/explorer` 380.9 KiB.
`app/first-load-lazy.test.ts` keeps both out. The budgets stay at 217 and 390 KiB.

**The Explorer's header menus raise `/explorer` to 390 KiB (2026-12-08, Work Tracker 1631).** In no app the
Explorer's header carries the site header's Product and Support menus (`components/HeaderMenus.tsx`, the same
component). Imported statically, the two buttons took `/explorer` from 396,914 bytes (387.6 KiB, 23 scripts) on main
to 398,734 (389.4 KiB, 24 scripts): their menu button, glyph and the account menu's palette came into the first load
and the bundler split one more script. So the Explorer's header loads them as a `lazyPanel` of their own
(`components/explorer/ExplorerHeader.tsx`), fetched as the module loads on liveworkspace.app's own address and never
on an app's, and their open menu stays the further chunk it is on every page (`HeaderMenuSurface.tsx`). Measured the
same way, with the header's room rules (the search square up to `lg` beside them) and the menus' right-edge
alignment: 397,485 bytes (388.2 KiB), the same 23 scripts, 571 bytes over main: the lazy wrapper, its import and the
header's class switches, 173 bytes past a budget main had kept 398 bytes under; `/` measured 219,442 bytes against main's 219,566. The budget is 390 KiB; the next addition to the
Explorer's first load needs its own saving.

**The Explorer header's room (Work Tracker 1786).** `components/AppPageHeader.tsx` makes its middle slot a named
container (`@container/search`), and the bar's search box (`packages/explorer` `SearchField.tsx`) hides itself with
`@max-[2.25rem]/search:hidden` and is never wider than the slot (`max-w-full`): the square shows only when the row
leaves it room, whatever the widths beside it, where fixed breakpoints (360px, 375px) had let it sit over Product once
the Which apps switch joined the row. With the menus, below 450px the right group hides every `data-chevron` (the
menus', the switch's, the account trigger's) and gives each button holding one 4px either side; the menus' chevrons
also hide below 340px on the site's own header. With the menus the wordmark is its mark alone below `md` and the
account trigger hides its `data-account-label` below `lg`. CSS alone: no measuring script, no resize listener, nothing on the
first load but the classes. `AppPageHeader.test.tsx` holds the classes; the browser check measured every width from
320 to 1280px for overlap and overflow.

**The Explorer's telemetry code loads with the first event (2026-12-10, a space's Dashboard).** The space Dashboard's
tab, view and address code took `/explorer` past the size at which Turbopack cuts a shared chunk, so the first load
gained a script and measured 399,359 bytes (390.0 KiB, 24 scripts) against the merge base's 398,270 (388.9 KiB, 23),
over its 390 KiB budget. The Dashboard itself was already a `lazyPanel`. So the Explorer's telemetry
(`lib/explorer/telemetry.ts`) no longer imports the closed list of events (`@liveworkspace/telemetry/explorer-events`,
now its own entry) or the batching engine (`@liveworkspace/telemetry/emitter`) statically: the first event that may go
out fetches both, an event tracked before they land waits (25 at most, the engine's own buffer) and is checked against
the list once it does, never sent unchecked, and with the person's choice off neither is fetched. Measured with the
site's own export: 398,453 bytes (389.1 KiB), the same 24 scripts; the first-load modules now sum to the merge base's,
and the extra script's framing is the rest. `app/first-load-lazy.test.ts` keeps both imports dynamic. The budget stays
at 390 KiB.

**The not-found card's logo ships no script, and the Which apps switch fits (2026-12-10, Work Tracker 1671).** Next
carries `app/not-found.tsx`'s tree in every page, and its card drew the live `WorkspaceWordmark`, a client component:
its chunk (the apps' palettes from `@liveworkspace/brand`, the colour helpers and the logo's sizes) loaded on every
page beside the copy the page's own code already had, two copies of the same modules in one first load. The card now
draws `StaticWorkspaceWordmark` (`@liveworkspace/brand/static`, no `'use client'`, the prism at rest), rendered on the
server. Measured with the site's own export: `/explorer` 389.2 to 380.8 KiB (24 to 23 scripts), and with the header's
Which apps switch back in, 382.0 KiB; `/` 214.8 to 215.0 KiB. `app/first-load-lazy.test.ts` keeps the card on the
static logo. The budget stays at 390 KiB.

**Every list and Home's cards leave `/explorer`'s first load (2026-12-13, Work Tracker 1791).** Main sat at its
budget: 389.5 KiB gzipped in 26 scripts (CI's build of `3f9fcb67c5`), so each Explorer change had to trim its own
bytes to pass. `/explorer` opens on Home, which draws no list, yet the list pane (`packages/explorer/src/explorer/
ItemsPane.tsx`, with its rows, cards, List layout, toolbar, Shared With Me's list, Archived's group, the folder header
and the lens's parsing) was a static import of the Explorer, and Home's dashboard took Live Now's words from
`home/HomeItem.tsx`, which put Home's cards, the rows and the ⋯ menus they draw with in the first load though only
Home's widgets (each already a chunk) draw them. The list pane is now a `lazyPanel` (`lazy-panes.ts` `ItemsPane`, its
skeleton rows standing in, a failed load thrown to the error card), and Live Now's words are `home/live-info.ts`.
Nothing waits on them: landing on a list, the site's Explorer shell fetches its code as the page starts
(`preloadExplorerView`), beside the sign-in the skeleton waits on; on Home it comes with the sections once the page is
idle, or sooner as a pointer or focus reaches the sidebar or the phone's sections bar opens its drawer. Measured from
the source maps of production builds, about 17 KiB of modules left the first load (the biggest: `rows.tsx`,
`ItemsPane.tsx`, `HomeItem.tsx`, `menus.tsx`, `SharedList.tsx`, `FolderInside.tsx`, `ArchivedThisBrowser.tsx`,
`LibraryToolbar.tsx`, `CardView.tsx`, `ListView.tsx`, `lens/parse.ts`). Measured with the site's own export: 380,935
bytes (372.0 KiB) in 25 scripts, 18.0 KiB under the budget; `/` is unchanged at 216.8 KiB. The budget stays at 390
KiB. `app/first-load-lazy.test.ts` and `packages/explorer/src/explorer/panes-lazy-load.test.ts` keep both out.

**A space's page and the team error words leave `/explorer`'s first load (2026-12-31, Work Tracker 2078).** Everyone's
own space becoming an ordinary space took `/explorer` from 388.2 KiB in 24 scripts to 392.2 KiB in 26, over its budget:
about 5.6 KB of modules before compression (the biggest: the own-space store, `TeamPane.tsx`'s states for it, the
addresses and the token's spaces), and two more scripts from how the bundler then cut the shared chunks. Home draws no
space's page, so `SpacePage` is now a `lazyPanel` (`packages/explorer/src/explorer/lazy-panes.ts`), and `TeamPane.tsx`,
`teams/team-details.ts` and `teams/rules.ts` load with it. `preloadExplorerView` fetches it beside the list's code where
a visit lands on any other view, and the idle preload does on Home. The account client (`data/teams.ts`) used one
constant of `data/team-errors.ts`, which brought every refusal's words with it: the constant is now
`data/team-unconfirmed.ts`. Measured with the site's own export: 386.7 KiB in 25 scripts, 3.3 KiB under; `/` is
unchanged at 212.4 KiB. `app/first-load-lazy.test.ts` and `panes-lazy-load.test.ts` keep both out. The budget stays at
390 KiB.

**Each app's hero drawing leaves `/explorer` (2027-01-01, Work Tracker 2004).** livemanage as an eighth app took `/explorer`
to 391.1 KiB (27 scripts), over its budget, in small pieces: its names, colours, tile and its drawing behind Home's hero. Home
opens in no app, on the dots, and drew none of the eight drawings it carried. They are now `hero/AppBackdrop.tsx`
(`packages/explorer`), a `lazyPanel` the dots stand in for, fetched on idle too. `first-load-lazy.test.ts` keeps it out of a
static import. Measured the same way: 388.0 KiB, 26 scripts. The budget stays at 390 KiB.

**Closing a toast stays inside the budget (2026-11-20, #2058).** Closing a toast now dismisses it (it fades in place
and leaves the notification list) and a popover risen from the bottom chrome is a toast floor. The toast provider,
stack and floor hook are in `/explorer`'s first load, and the first cut added 135 bytes gzipped (389,052 to 389,187,
over 380 KiB by 67). The close now runs through the same `answer` and `retire` path as an offer, with how a toast
left kept in `leaving` (`'closed'`) and the record removed by `settleToast(id, 'closed')` rather than a new export, and
the floor hook marks the rect it already measures (`rises`) instead of copying it: 389,119 bytes, the same 19 scripts.
On top of the lazy team card above it measures 386,312 bytes. The budget stays at 380 KiB.

**The dialogs leave the first load (2026-11-23).** Main had grown back to 388,681 bytes (379.6 KiB) gzipped, 19
scripts, so every PR that added to the Explorer tripped the 380 KiB budget. The Explorer's dialog switch
(`packages/explorer/src/explorer/Dialogs.tsx`) drew every confirmation, Change Folder's spaces and This Browser's
dialogs from static imports, and took two constants from `dialogs/PlacementBrowser.tsx`, so the whole placement
browser came too; the sidebar's, Home's and the rail's New Team imported the team form; and Trash and Shared With Me
imported `ConfirmDialog`, which with the rest kept the dialog frame and focus trap up front. The switch is now
`OpenDialog.tsx`, a `lazyPanel` that `Dialogs.tsx` draws only while a dialog is open; New Team's dialog and the
lists' confirmation (`@liveworkspace/ui/confirm-dialog`) are `lazyPanel`s too (`lazy-dialogs.ts`). All three are
fetched once the page is idle, and the open dialog's as a ⋯ menu opens, so a press still opens its dialog in its
own commit. Measured the same way: 388,681 to 375,932 bytes (379.6 to 367.1 KiB), 19 to 18 scripts, 12,749 bytes
saved and 13,188 under. `/` is unchanged at 212,832 bytes. `dialogs-lazy-load.test.ts` keeps them out of a static
import. The budget stays at 380 KiB.

**The header's menus and Pro leave `/` (2026-11-23, Pro).** Pro took `/` from 212,832 bytes on main to 216,995
(211.9 KiB, 13 scripts; 212.1 KiB in CI, over its 212 KiB budget). Two things in the header, which is on every
page, did it. The Product and Support menus (`components/HeaderMenus.tsx`) replaced four links the server drew, and
as a client component brought their rows, seven glyphs and the open menu into the first load. And the account
control (`components/AccountControl.tsx`) imported `SiteSubscription` statically, so a visitor's page carried the
provider's shell, its hooks and `lib/subscription.ts`. Now `HeaderMenus.tsx` is the two buttons alone, with the
pages each leads to (`header-menu-pages.ts`) so a button still reads as current; the open menu is
`HeaderMenuSurface.tsx`, a `lazyPanel` fetched as a pointer or focus reaches a button, so a press opens it in its
own commit. The account control fetches `SiteSubscription` only once someone is known to be signed in, and only
with Pro on: the unseen Guest button holds the place until it lands, a failed fetch draws the menu without a
provider, and in the Explorer, whose shell already has the provider around the page, the control adds none
(`subscribed`). Measured the same way: 216,995 to 214,699 bytes (211.9 to 209.7 KiB), 13 to 12 scripts, 2,296 bytes
saved; `/explorer` 370.9 to 370.7 KiB (379,623 bytes). What `/` still carries over main, about 1.9 KiB, is the two
menu buttons as client code, the Pro flag and the account menu's lazy Pro parts. `app/first-load-lazy.test.ts`
keeps both imports dynamic. The budget stays at 212 KiB.

**A team's Usage tab stays with the team card (2026-11-25).** The tab's list (`UsageList`, its app logos and the
comparison rows' app line) first came in through `teams/TeamPlan.tsx`, which the sidebar also draws, and from the
`@liveworkspace/subscription-ui` barrel: `/explorer` went from 380.2 to 387.4 KiB (21 to 23 scripts), over its 382 KiB
budget. Now the tab and the hook that finds the team are `teams/page/TeamUsage.tsx`, imported only by the lazy team
card, and the list is its own entry, `@liveworkspace/subscription-ui/usage-list`, out of the barrel. Measured with
each build's own export: 381.2 KiB in 22 scripts. None of the tab's code is in the first load; the extra script is
Turbopack cutting the largest subscription chunk (69.6 KB raw on main, byte-identical modules after) in two, as after
the Webhooks rework above, and its framing is the 1 KiB.

**My Work's Usage tab stays out of the first load too (Work Tracker 1633).** Its list is
`explorer/space-tabs/MyWorkUsage.tsx`, a `lazyPanel` (`lazy-panes.ts`, fetched with the other sections once the page
is idle) that draws the same card as a team's (`explorer/space-tabs/UsageCard.tsx`); `panes-lazy-load.test.ts` keeps both out
of the Explorer's static imports. The tab bar decides whether to show it from the subscription the page already holds.

**The lens's chips, Offline's view and the Details layout leave the first load (2026-11-25).** Main failed its own
`/explorer` budget: 391,177 bytes against 391,168 (382.0 KiB), so any addition to the Explorer was over. Three things
only some screens draw were static imports of every first load: the lens's chip row and the filtered list's empty
card (`packages/explorer/src/explorer/Lens.tsx`), Offline's own view (now `ThisBrowserPane.tsx`, with its folder
cards and the lens matching for this browser's items) and the Details layout (`DetailsView.tsx`). Each now loads from
its own chunk (`lazy-lens.tsx`, `lazy-panes.ts`), fetched by the Explorer's idle preload with the other sections. The
search box (`SearchField.tsx`, since Work Tracker 1574 a launcher of the Search panel), the lens's parsing and the list's filtering stay in the first load, so a lens in the address
filters the list as it loads; the chip row's place is kept at its height until its code lands, a list that opens in
Details fetches that layout while its items load, and the live region (`LensAnnouncer.tsx`) stays in the page.
Measured with each build's own export: 391,192 to 384,884 bytes (382.0 to 375.9 KiB), the same 22 scripts; `/` is
unchanged. `panes-lazy-load.test.ts` keeps all three out of a static import anywhere in the package, and
`app/first-load-lazy.test.ts` keeps the chips' import dynamic. The budget stays at 382 KiB.

**A space's tab switch holds still (2026-12-11, Work Tracker 1719).** Measured in Chromium with a layout-shift
observer and per-frame positions of the head and tab row before the fix: a team's Files and Trash are drawn by
`ItemsPane` and its other tabs by `Pane`, so each switch between them drew the team's page anew and showed its loading
skeleton in place of its header and tabs while the team was read again; from a page scrolled down, a short tab (Files,
an Assets kind, the Audit Log while its code landed with no fallback) left the page shorter than the scroll position,
so the head jumped by as much as the page had been scrolled, and Next's `router.push` scrolled a page whose top was out
of view back to it; the scrollbar came and went with the page's height (11 px at 1280 px with classic scrollbars); the
Files count landing pushed the tabs after it 27 px; and the Dashboard's Most Used Images skeleton stood 178 px taller
than an empty Gallery's card, moving the cards under it on every return. The fixes: `team-details.ts` keeps each team's
last read for the page's life and draws it while reading again; `space-tabs/steady.ts` (`useSteadyTabSwitch`, in the
Explorer's first load, under 1 KiB) holds the pane at the height the scroll position needs from the frame the new tab
is drawn and puts the scroll back before paint, and the site pushes a move between one space's tabs with
`scroll: false` (`sameSpacePage`); `explorer.css` gives every Explorer page `scrollbar-gutter: stable`; `SpaceTabs`
keeps an unknown count's badge room (`data-count-room`); `useDashGallery` keeps its last read; the Audit Log's
`Suspense` has a skeleton. The open tab's panel is keyed by the tab and fades in (`animate-fade-in`, 150 ms,
`motion-safe:` only). After the fix the same walk over every tab of My Work and a team, at 1280 x 720 and a 390 px phone,
scrolled and not, light and dark, kept the head and row at the same pixel in every frame, with no layout shift outside
the Assets folder's own unfolding (which slides the tabs after it over 200 ms, as Work Tracker 1717 designed).

**A folder keeps its space's head (2026-12-15, Work Tracker 1836).** A folder was its own page, the space's header and
tabs gone, so a folder or two deep nothing on the page said which team it was in. `ItemsPane.tsx` now draws a folder
(a team's `{ kind: 'team', folderId }`, My Work's `{ kind: 'folder' }`) inside `space-tabs/SpacePage.tsx` on Files, and
`Explorer.tsx` draws Offline's folders inside Offline's page, each at the same place in the tree as the space's own
Files, so React keeps the team's page (`TeamPage`, its `useTeamDetails` read and `TeamView`) mounted going in and out
of folders: no redraw, no skeleton and no second read of the team. `space.ts` `inFolderView` tells the head it is in a
folder: `space-tabs/SpaceTitle.tsx` draws the name as a button ("Open <space>") and the badge as a mouse-only press
target (`OpenSpaceMark`), both opening the space (`hooks.ts` `useOpenSpace`), and the lit Files tab opens the Files
root. Under the tabs stay Back and the folder's name, with no breadcrumb (owner, 2026-12-15).

**A space's tabs replace its Library rows (2026-12-02).** Every space's page carries Files, Assets and Trash tabs
(`packages/explorer/src/explorer/space-tabs/`), and the sidebar's Library rows (`sidebar/SpaceLibraryRows.tsx`,
`useDragHoverOpen.ts`) are gone. The page's head and tab bar, with the Trash tab's drop target, are their own chunk
(`space-tabs/lazy.ts`, fetched once idle with the other panes): a block of their height stands in while they land, so
the open tab never moves; the team view's copy rides its own lazy chunk. Measured with the site's own export:
`/explorer` 381.7 KiB gzipped in 23 scripts (main 380.8 KiB in CI the same day), inside its 382 KiB budget. Drawn up
front, the tab bar took it to 382.6 KiB. `panes-lazy-load.test.ts` keeps the head, the bar and their hooks out of every
first-load module.

**Each space's Library holds its Trash (2026-12-01, Work Tracker 1551).** The one Trash, grouped by space, became
one Trash per space: My Work's at `/explorer/trash`, a team's at `?team=<id>`, Offline's at `?space=offline`, each a
row of its space's Library in the sidebar (`sidebar/SpaceLibraryRows.tsx`) and a tab of the Library behind the
space pane's Library button in the editor panel (both gone since the panel became a dashboard, Work Tracker 1858). The index's
`GET /trash?team=` already scoped a Trash, so nothing changed below the package. Offline's Trash is its own lazy
chunk (`OfflineTrashPane` in `lazy-panes.ts`). Measured with the site's own export: `/explorer` 380.1 KiB gzipped
in 24 scripts, against 380.0 KiB recorded below, inside its 382 KiB budget.

**The Trash's view and Archived's band leave the first load (2026-11-27, Work Tracker 1492).** The redrawn Trash
(`packages/explorer/src/explorer/TrashPane.tsx`: its band, group headers and days-left meters) and Archived's band
(`ShelfIntro.tsx`) came in as static imports of every list and took `/explorer` to 382.4 KiB gzipped, over its 382 KiB
budget. Both now load from their own chunks (`lazy-panes.ts`), fetched by the idle preload with the other sections;
the Trash's skeleton rows stand in while its code lands. Its plain helpers (`trash-days.ts`) stay shared with the
editor panel's Trash, and the Trash's Offline group moved into `TrashPane.tsx`, so Offline's rows no longer pull the
Trash in. Measured with each build's own export: 382.4 to 380.0 KiB, main's figure, 23 scripts. `panes-lazy-load.test.ts`
keeps both out of a static import anywhere in the package.

**Opening an item ahead loads with the first intent (2026-11-25, Work Tracker 1437).** The intent prefetch first
came in whole: the prefetcher (`packages/explorer/src/explorer/intent-prefetch.ts`) and the site's warm with its
`parseInert` took `/explorer` from 391,177 bytes (382.0 KiB) to 383.3 KiB gzipped (22 scripts), over its 382 KiB budget.
Now the Explorer's first load holds only the listeners (`use-intent-prefetch.ts`) and the host's route check and
once-per-app record (`lib/explorer/item-prefetch.ts`); the prefetcher arrives with the first link pointed at or
focused, and the warm (`lib/explorer/item-warm.ts`) with the first editor actually warmed, so on liveworkspace.app,
where every item is another site's, the warm never loads. Its +~0.7 KiB lands on top of the lens change above:
measured with each build's own export, 384,884 to 385,600 bytes (375.9 to 376.6 KiB, +716 bytes), the same 22
scripts, under the 382 KiB budget.

**The blog's pages (2026-12-29, Work Tracker 2035).** The blog adds no first-load code of its own beyond On This
Page's scroll marker and the closing banner's account check: measured with the site's own export, `blog.html` 208.1
KiB gzipped in 12 scripts and `blog/sprint-retrospective.html` 208.8 KiB in 13, against `/` at 210.1 KiB. Both are
now in `FIRST_LOAD_BUDGETS`, at 212 and 213 KiB. Only the lead guide's picture loads eagerly; every other picture is
730x384 WebP, sized and lazy.

**The blog's search raises its pages to 218 and 219 KiB (2026-12-31, Work Tracker 2124).** Measured before and after with
each build's own export, `/blog` went from 210.3 to 216.2 KiB and a guide from 211.0 to 217.3 KiB, nearly all of it the
shared field (`SearchInput`) and the hover card on its clear button, which the box is drawn with from the first paint.
The rest waits for the first search: the ranking, the results' cards and the index are `components/blog/search/engine.ts`,
a chunk of its own. The index is 91.3 KB for 41 guides, 27.0 KB compressed, and capped by
`lib/blog/search-index.test.ts`; a visitor who never searches downloads neither, and an app fetches the index only once
two characters are typed in its Search panel.

**Menus and accounts' calls leave `/explorer` (2027-01-01, Work Tracker 2084).** Deleting and leaving any space put
`/explorer` at 390.9 KiB (27 scripts), over its budget, in small pieces: the default space on accounts' list,
New's place on a person's own page, the view of somebody with no space of their own, and the index client's question of where
a file goes. Its dialogs, their words and the list of spaces to choose from were already in lazy chunks. Two things in the
first load were not needed for it. `packages/explorer/src/data/teams.ts` held every change to a team, an organisation or a
brand kit and how each answer is read: all but the list, one team's members and how a call is sent is now `data/team-calls.ts`,
fetched on idle or with the first call. A folder's menu, My Work's and Offline's three are now chunks of their own
(`explorer/lazy-row-menus.ts`), as a team's already was, fetched on idle too. Measured the same way: 397,605 bytes (388.3 KiB), 27 scripts.
The budget stays at 390 KiB. `dialogs-lazy-load.test.ts` keeps both out of a static import.

**The apps' items leave every page (2027-01-01, Work Tracker 2221).** livemanage, the eighth app (#3092), added a row to
each table of the apps, and three tables are in the first load of every page with a header: a guide went from 217.8 KiB
in 14 scripts to 219.0 KiB in 15. Both builds hold the same modules. Three grew, by 1,301 bytes before compression:
`packages/sites/src/index.ts` (+698: the app's site and its `APP_ITEMS` row), `packages/brand/src/apps.ts` (+570: its
logo's colours and its ramp) and `packages/settings/src/device.ts` (+33: its settings keys). That took a shared chunk of
51.7 KB past the size Turbopack cuts one at, and the two it became compress less well.

No such page read `APP_ITEMS` or the settings keys for any app. They are now apart from what every page does read, by
moving code alone, so nothing loads later than it did:

- `APP_ITEMS` (each app's words for its items, and where they open) is `packages/sites/src/app-items.ts`. `index.ts`
  hands it on and never reads it: the apps' names come from `APP_SITES`, and the package is marked `sideEffects: false`.
  A row holds the app's words and its differences, and the rest is filled in from its name (4.3 KB to 1.8 KB).
- The settings keys reach the first-touch boot script through `lib/consent-keys.ts`, which the layout alone imports.
- `ask-app-guest.ts`, on every page that asks for a session, read one function of `lib/explorer/host.ts` and so brought
  the Explorer's whole host. It reads `arrival.ts` ("The Explorer's host", above).
- `SIGN_IN_PAGE_ROUTES` is marked pure, so a page that reads another address from `workspace-proxy.ts` drops it.
- An editor's old `/offline` page is handed its item path by the server (`packages/explorer/src/offline-redirect.tsx`), and
  livemanage's offline store names its own database, so neither loads the table for one field.

The logo's colours stay one table, each app's ramp with them: every page draws the logo, and moving the ramps out made
the logo's module small enough that Turbopack copied it into two chunks of livemanage's editor (+7 KiB on its sign-in).

Every page of the site, measured with each build's own export (KiB gzipped, script files):

| Page                                       | Before livemanage | Main      | Now       |
| ------------------------------------------ | ----------------- | --------- | --------- |
| A guide (`/blog/<slug>`, 41 pages)         | 217.8, 14         | 219.0, 15 | 217.1, 14 |
| `/blog` and each app's (`/blog/app/<app>`) | 216.0, 14         | 217.2, 15 | 216.0, 14 |
| `/`                                        | 212.0, 14         | 212.3, 14 | 211.2, 14 |
| `/explorer` and its views (29 pages)       | 389.1, 27         | 387.4, 26 | 387.3, 26 |
| `/pricing`, `/subscription/…`              | 170.2, 7          | 170.2, 7  | 170.2, 7  |
| `/account`, its settings and tokens        | 179.3, 11         | 179.4, 11 | 178.3, 11 |
| `/privacy`, `/terms`                       | 209.1, 13         | 209.4, 13 | 208.3, 13 |
| `/sign-in`, `/sign-up`                     | 221.4, 15         | 221.7, 15 | 220.6, 15 |
| `/ai`                                      | 213.0, 14         | 213.3, 14 | 212.2, 14 |
| `/cli`                                     | 209.7, 13         | 209.9, 13 | 208.9, 13 |
| `/compare`                                 | 209.0, 13         | 209.3, 13 | 208.2, 13 |
| `/consent`                                 | 210.5, 14         | 210.8, 14 | 209.7, 14 |
| `/extension`                               | 209.7, 13         | 210.0, 13 | 208.9, 13 |
| `/goodbye`                                 | 209.0, 13         | 209.2, 13 | 208.2, 13 |
| `/licences`                                | 209.5, 13         | 209.8, 13 | 208.7, 13 |
| `/organisations`                           | 210.6, 14         | 210.8, 14 | 209.8, 14 |
| `/status`                                  | 230.0, 15         | 230.5, 15 | 229.5, 15 |
| `/telemetry`                               | 240.4, 17         | 241.5, 17 | 239.7, 17 |
| `/walkthrough`                             | 212.6, 14         | 213.0, 14 | 212.0, 14 |
| `/welcome`                                 | 311.2, 21         | 312.0, 21 | 308.9, 20 |
| `/kits`                                    | 286.5, 20         | 287.4, 20 | 285.4, 20 |
| `/join`                                    | 235.7, 16         | 236.3, 16 | 235.4, 16 |
| `/join/decline`                            | 236.3, 16         | 236.9, 16 | 236.0, 16 |
| `/community`                               | 261.0, 16         | 261.6, 16 | 260.3, 16 |
| `/community/post`                          | 257.8, 16         | 258.4, 16 | 257.1, 16 |
| `/community/forum`                         | 266.7, 17         | 267.4, 17 | 264.0, 17 |
| `/community/forum/topic`                   | 275.6, 18         | 276.2, 18 | 272.9, 18 |
| `/drive/connect`                           | 251.4, 17         | 252.1, 17 | 249.4, 17 |
| `/drive/connected`                         | 251.6, 17         | 252.3, 17 | 249.6, 17 |
| `/drive/open`                              | 250.6, 17         | 251.3, 17 | 248.6, 17 |
| `/oauth/consent`                           | 230.6, 15         | 231.0, 15 | 230.3, 16 |
| `/oauth/device`                            | 229.6, 15         | 229.9, 15 | 229.4, 15 |
| `/workbench/pair`                          | 237.3, 16         | 237.9, 16 | 237.5, 16 |
| The not-found page                         | 176.3, 10         | 176.3, 10 | 176.3, 10 |

`/oauth/consent` is 0.7 KiB smaller in one more file: where Turbopack cuts its chunks moved.

`app/first-load-lazy.test.ts` holds the imports, and `KEPT_OUT` in `lib/first-load/budget.ts` fails the build when a script
of `/`, `/blog` or a guide holds either table again, however much room the budget has. The budgets stay as they are.

## Presentation and UX

The pages, their layout and their states are in [site.md](../site.md); the shared components come from
`@liveworkspace/explorer`, `@liveworkspace/settings-ui` and `@liveworkspace/account-menu`.

## Pages

| Address                     | File                                                            | Role                                                                                                                                                                        |
| --------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/.well-known/security.txt` | `liveworkspace/apps/site/app/.well-known/security.txt/route.ts` | The RFC 9116 file, `securityTxt` from `@liveworkspace/sites/security` with `SECURITY_POLICY_URL` as its Policy, built at build time                                         |
| `/account`                  | `liveworkspace/apps/site/app/account/page.tsx`                  |                                                                                                                                                                             |
| `/account/settings`         | `liveworkspace/apps/site/app/account/settings/page.tsx`         |                                                                                                                                                                             |
| `/account/tokens`           | `liveworkspace/apps/site/app/account/tokens/page.tsx`           |                                                                                                                                                                             |
| `/ai`                       | `liveworkspace/apps/site/app/ai/page.tsx`                       | Build with AI: the shared BuildWithAi bound to the one MCP (lib/ai.ts), with its cross-app art and app cards (components/ai/).                                              |
| `/blog`                     | `liveworkspace/apps/site/app/blog/page.tsx`                     | The blog's front page (Option 1, Front Page): hero, app chips, the lead guide, Latest Guides and the closing banner (components/blog/BlogList.tsx).                         |
| `/blog/[slug]`              | `liveworkspace/apps/site/app/blog/[slug]/page.tsx`              | A guide: the breadcrumb bar, BlogPosting JSON-LD, On This Page, the body, the side card and Read Next (components/blog/ArticlePage.tsx).                                    |
| `/blog/app/[app]`           | `liveworkspace/apps/site/app/blog/app/[app]/page.tsx`           | One app's guides; an app with none shows the empty card and is noindex, kept out of the sitemap.                                                                            |
| `/blog/topic/[topic]`       | `liveworkspace/apps/site/app/blog/topic/[topic]/page.tsx`       | One topic's guides (lib/blog BLOG_TOPICS).                                                                                                                                  |
| `/blog/rss.xml`             | `liveworkspace/apps/site/app/blog/rss.xml/route.ts`             | The RSS 2.0 feed of every guide, built at build time (lib/blog/rss.ts).                                                                                                     |
| `/blog/search-index.json`   | `liveworkspace/apps/site/app/blog/search-index.json/route.ts`   | What the blog's search and every app's Search panel read, built at build time (lib/blog/search-index.ts); any origin may read it (public/_headers).                         |
| `/blog/og/[card]`           | `liveworkspace/apps/site/app/blog/og/[card]/route.tsx`          | Each blog page's 1200x630 share picture, built at build time (lib/blog/card.ts).                                                                                            |
| `/cli`                      | `liveworkspace/apps/site/app/cli/page.tsx`                      | Build with CLI: the CLI's install, steps and features, in the shared tool-page shape (components/tool-page/).                                                               |
| `/community`                | `liveworkspace/apps/site/app/community/page.tsx`                | The Community, every app's posts; each app's router serves it at its own `/community`.                                                                                      |
| `/community/post`           | `liveworkspace/apps/site/app/community/post/page.tsx`           | A post's shell; its head is filled by the post's app's router.                                                                                                              |
| `/compare`                  | `liveworkspace/apps/site/app/compare/page.tsx`                  |                                                                                                                                                                             |
| `/consent`                  | `liveworkspace/apps/site/app/consent/page.tsx`                  |                                                                                                                                                                             |
| `/drive/connect`            | `liveworkspace/apps/site/app/drive/connect/page.tsx`            |                                                                                                                                                                             |
| `/drive/connected`          | `liveworkspace/apps/site/app/drive/connected/page.tsx`          |                                                                                                                                                                             |
| `/drive/open`               | `liveworkspace/apps/site/app/drive/open/page.tsx`               |                                                                                                                                                                             |
| `/explorer/activity`        | `liveworkspace/apps/site/app/explorer/activity/page.tsx`        | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with the Inbox (lib/explorer/host.ts).              |
| `/explorer/all`             | `liveworkspace/apps/site/app/explorer/all/page.tsx`             |                                                                                                                                                                             |
| `/explorer/dynamic`         | `liveworkspace/apps/site/app/explorer/dynamic/page.tsx`         | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with My Work (lib/explorer/host.ts).                |
| `/explorer/favourites`      | `liveworkspace/apps/site/app/explorer/favourites/page.tsx`      | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with My Work (lib/explorer/host.ts).                |
| `/explorer/folder`          | `liveworkspace/apps/site/app/explorer/folder/page.tsx`          |                                                                                                                                                                             |
| `/explorer/generated`       | `liveworkspace/apps/site/app/explorer/generated/page.tsx`       | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with Search, filtered to what AI made (lib/explore… |
| `/explorer/home`            | `liveworkspace/apps/site/app/explorer/home/page.tsx`            |                                                                                                                                                                             |
| `/explorer/images`          | `liveworkspace/apps/site/app/explorer/images/page.tsx`          |                                                                                                                                                                             |
| `/explorer/inbox`           | `liveworkspace/apps/site/app/explorer/inbox/page.tsx`           |                                                                                                                                                                             |
| `/explorer/invites`         | `liveworkspace/apps/site/app/explorer/invites/page.tsx`         | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with the account's Teams page (lib/explorer/host.t… |
| `/explorer/offline`         | `liveworkspace/apps/site/app/explorer/offline/page.tsx`         | Offline's own view: ExplorerShell (the layout) renders it from the address, listing the pointers the apps send.                                                             |
| `/explorer`                 | `liveworkspace/apps/site/app/explorer/page.tsx`                 | The Explorer's Home: ExplorerShell (the layout) renders it from the address.                                                                                                |
| `/explorer/profile`         | `liveworkspace/apps/site/app/explorer/profile/page.tsx`         | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with Settings, on Notifications (lib/explorer/host… |
| `/explorer/recent`          | `liveworkspace/apps/site/app/explorer/recent/page.tsx`          |                                                                                                                                                                             |
| `/explorer/search`          | `liveworkspace/apps/site/app/explorer/search/page.tsx`          |                                                                                                                                                                             |
| `/explorer/shape-libraries` | `liveworkspace/apps/site/app/explorer/shape-libraries/page.tsx` |                                                                                                                                                                             |
| `/explorer/shared`          | `liveworkspace/apps/site/app/explorer/shared/page.tsx`          |                                                                                                                                                                             |
| `/explorer/tags`            | `liveworkspace/apps/site/app/explorer/tags/page.tsx`            | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with Home (lib/explorer/host.ts).                   |
| `/explorer/team`            | `liveworkspace/apps/site/app/explorer/team/page.tsx`            |                                                                                                                                                                             |
| `/explorer/timeline`        | `liveworkspace/apps/site/app/explorer/timeline/page.tsx`        | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with Home (lib/explorer/host.ts).                   |
| `/explorer/trash`           | `liveworkspace/apps/site/app/explorer/trash/page.tsx`           |                                                                                                                                                                             |
| `/explorer/unsorted`        | `liveworkspace/apps/site/app/explorer/unsorted/page.tsx`        | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with My Work, whose root lists what is in no folde… |
| `/extension`                | `liveworkspace/apps/site/app/extension/page.tsx`                | Web Extension: the browser extension's install, steps and features, in the shared tool-page shape (components/tool-page/); sends the old `/tools#cli` on to `/cli`.         |
| `/join/decline`             | `liveworkspace/apps/site/app/join/decline/page.tsx`             |                                                                                                                                                                             |
| `/join`                     | `liveworkspace/apps/site/app/join/page.tsx`                     |                                                                                                                                                                             |
| `/kits`                     | `liveworkspace/apps/site/app/kits/page.tsx`                     | Start a Project: the kits, the setup and a run (components/kits/, [kits.md](../../004-index/kits.md)).                                                                      |
| `/licences`                 | `liveworkspace/apps/site/app/licences/page.tsx`                 |                                                                                                                                                                             |
| `/organisations`            | `liveworkspace/apps/site/app/organisations/page.tsx`            | Organisations: the page for a company, its capabilities and safeguards with real captures (components/organisations/); every claim linked to its help article.              |
| `/`                         | `liveworkspace/apps/site/app/page.tsx`                          |                                                                                                                                                                             |
| `/privacy`                  | `liveworkspace/apps/site/app/privacy/page.tsx`                  |                                                                                                                                                                             |
| `/robots`                   | `liveworkspace/apps/site/app/robots.ts`                         |                                                                                                                                                                             |
| `/sign-in`                  | `liveworkspace/apps/site/app/sign-in/page.tsx`                  |                                                                                                                                                                             |
| `/sign-up`                  | `liveworkspace/apps/site/app/sign-up/page.tsx`                  |                                                                                                                                                                             |
| `/sitemap`                  | `liveworkspace/apps/site/app/sitemap.ts`                        |                                                                                                                                                                             |
| `/status`                   | `liveworkspace/apps/site/app/status/page.tsx`                   |                                                                                                                                                                             |
| `/telemetry`                | `liveworkspace/apps/site/app/telemetry/page.tsx`                |                                                                                                                                                                             |
| `/terms`                    | `liveworkspace/apps/site/app/terms/page.tsx`                    |                                                                                                                                                                             |
| `/workbench/pair`           | `liveworkspace/apps/site/app/workbench/pair/page.tsx`           |                                                                                                                                                                             |

## Libraries

| File                                                             | Role                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `liveworkspace/apps/site/lib/account-api.ts`                     | The account pages' side of the account API (liveworkspace/apps/accounts src/account-api.ts), on this same origin under /api/account: the signed-in person's teams and API …                                                                                              |
| `liveworkspace/apps/site/lib/account-metadata.ts`                |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/account-redirect.ts`                | The old account pages (liveworkspace/docs/specs/010-site/site.md "Your account"): `/account`, `/account/settings…` and `/account/tokens` are no longer pages, but emails and bookmarks ca…                                                                               |
| `liveworkspace/apps/site/lib/account-security.ts`                |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/account-settings.ts`                | The account's own settings on this site (liveworkspace/docs/specs/010-site/site.md "Settings", accounts.md "Settings")                                                                                                                                                   |
| `liveworkspace/apps/site/lib/accounts.ts`                        | The sign-in pages' side of the accounts API (liveworkspace/apps/accounts), which answers on this same origin under /api/auth                                                                                                                                             |
| `liveworkspace/apps/site/lib/app-settings.ts`                    | The Settings panel's reach into the account's settings from this site (liveworkspace/docs/specs/010-site/site.md "Settings"): `/api/account/settings…` with the session on liveworkspace.…                                                                               |
| `liveworkspace/apps/site/lib/appearance/appearance-keys.ts`      | Whose Appearance setting a page reads (liveworkspace/docs/specs/010-site/site.md "Behaviour"): each app's key, the platform's, the key for a host and the pre-paint boot script                                                                                          |
| `liveworkspace/apps/site/lib/appearance/appearance-store.ts`     | The site's one Appearance store, under the page's address's key                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/appearance/appearance-hooks.tsx`    | `useSiteAppearance` and `SiteAppearanceToggle` on the site's store                                                                                                                                                                                                       |
| `liveworkspace/apps/site/lib/apps.ts`                            | The page's own words for each app (liveworkspace/docs/specs/010-site/site.md "The apps"): what the card says beyond the shared name and pitch in @liveworkspace/sites                                                                                                    |
| `liveworkspace/apps/site/lib/blog/index.ts`                      | The blog's guides, topics, addresses, Read Next, reading time and last-changed dates (site.md "The Blog").                                                                                                                                                               |
| `liveworkspace/apps/site/lib/blog/types.ts`                      | A guide's fields: its body as blocks, its picture, its try panel, owner and review-by date.                                                                                                                                                                              |
| `liveworkspace/apps/site/lib/blog/inline.ts`                     | A guide's inline text: `[words](href)` links and backtick code, read left to right in one pass.                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/blog/articles/*.ts`                 | The guides themselves, each claim linked to the help article behind it.                                                                                                                                                                                                  |
| `liveworkspace/apps/site/lib/blog/seo.ts`                        | The blog's metadata (title, canonical, RSS alternate, share picture) and its BlogPosting and Blog JSON-LD.                                                                                                                                                               |
| `liveworkspace/apps/site/lib/blog/crumbs.ts`                     | Every blog page's breadcrumb trail after Home, drawn by `components/blog/BlogBreadcrumb.tsx` on the shared `BreadcrumbBar` (`@liveworkspace/ui`), which emits its BreadcrumbList.                                                                                        |
| `liveworkspace/apps/site/lib/blog/rss.ts`                        | The feed's XML.                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/blog/card.ts`                       | The blog's share cards, from `@liveworkspace/ui/social-card`.                                                                                                                                                                                                            |
| `liveworkspace/apps/site/lib/drive/client.ts`                    | The Drive service as this site's pages call it (liveworkspace/docs/specs/005-drive/drive.md "The service"): `/api/drive` on this origin, liveworkspace.app or an app's router, with the pe…                                                                              |
| `liveworkspace/apps/site/lib/drive/pages.ts`                     | What liveworkspace's three Drive pages decide (liveworkspace/docs/specs/005-drive/drive.md "Connecting", "Open with"), pure so every outcome is tested: /drive/connect asks for a consent …                                                                              |
| `liveworkspace/apps/site/lib/explorer/app-session.ts`            | The app's own session, for the Explorer shown on that app's address (page-app.ts): its signed-in account from the app's API, its sign-in and sign-out, and its guest token                                                                                               |
| `liveworkspace/apps/site/lib/explorer/signed-out.ts`             | Where signing out from the Explorer goes (`SIGNED_OUT_HREF`, `/`), never the Explorer again (Work Tracker 1443)                                                                                                                                                          |
| `liveworkspace/apps/site/lib/explorer/daily-return.ts`           | The app's returning visitor (liveworkspace/docs/specs/008-telemetry/telemetry.md "The Explorer on liveworkspace.app"), counted by the Explorer on the app's own address the way the app's edit…                                                                          |
| `liveworkspace/apps/site/lib/explorer/arrival.ts`                | Which app the person came from, and the last one: on every page that asks for a session, so apart from host.ts                                                                                                                                                           |
| `liveworkspace/apps/site/lib/explorer/item-addresses.ts`         | An item's, a share link's and New's addresses, from `APP_ITEMS`; a kit's run reads them without the Explorer's host                                                                                                                                                      |
| `liveworkspace/apps/site/lib/explorer/keep-from.ts`              | `keepFrom`: `?from=` kept on every move inside the Explorer                                                                                                                                                                                                              |
| `liveworkspace/apps/site/lib/explorer/host.ts`                   | What liveworkspace.app hands the shared Explorer (@liveworkspace/explorer) to be its host (liveworkspace/docs/specs/010-site/site.md "The Explorer"): which app the person came from, and…                                                                               |
| `liveworkspace/apps/site/lib/explorer/imports.tsx`               | "Import from" on liveworkspace.app's Explorer: the shared Import From host (@liveworkspace/explorer/imports), over each app's own address                                                                                                                                |
| `liveworkspace/apps/site/lib/explorer/inbox.tsx`                 | The Inbox's extras (@liveworkspace/explorer `InboxHost`): a Plan card's type glyph, from the Plan glyph set liveplanner's own Inbox draws, and the help article on actions…                                                                                              |
| `liveworkspace/apps/site/lib/explorer/library.ts`                | The Library on liveworkspace.app's Explorer: each app's Image Gallery and Shape Libraries, read from the app's API by the workspace token (@liveworkspace/explorer's appLi…                                                                                              |
| `liveworkspace/apps/site/lib/explorer/new-team.ts`               | After a team is made, joined, renamed, left or deleted in the Explorer (its TeamsHost's onTeamsChanged; liveworkspace/docs/specs/004-index/one-explorer.md "Teams are run in the Explorer"…                                                                              |
| `liveworkspace/apps/site/lib/explorer/offline-pointers.ts`       | Offline on liveworkspace.app: the pointers each app sends (an item's id, title and last change, never content), read once the person is known and again as the tab comes back (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app")        |
| `liveworkspace/apps/site/lib/explorer/page-app.ts`               | Where the Explorer page is being shown (liveworkspace/docs/specs/010-site/site.md "The Explorer")                                                                                                                                                                        |
| `liveworkspace/apps/site/lib/explorer/item-prefetch.ts`          | Opening an item, ahead (liveworkspace/docs/specs/004-index/one-explorer.md "Cost and performance"): the Explorer's `prefetchItem`, warming the editor an item's address opens on this origin, once per app per page                                                      |
| `liveworkspace/apps/site/lib/explorer/item-warm.ts`              | Opening an item, ahead: the warm itself (the editor page's scripts, styles and fonts into the browser's cache), loaded by the first warm so its HTML parsing stays out of the Explorer's first load                                                                      |
| `liveworkspace/apps/site/lib/explorer/previews.tsx`              | Item previews in the Explorer (liveworkspace/docs/specs/006-media/previews.md): one address for every app's items, `/api/previews/items/<id>` on the page's own origin (liveworkspace.app'…                                                                              |
| `liveworkspace/apps/site/lib/explorer/search.ts`                 | The Search panel's own entries on the Explorer (liveworkspace/docs/specs/010-site/site.md "The Explorer", Search): the Explorer's help articles in the app's help centre (in no app, liveworkspace.app's own, `lib/help/platform-help.ts`), and, signed in,…             |
| `liveworkspace/apps/site/lib/explorer/settings.ts`               | The person's synced settings the Explorer on liveworkspace.app follows (liveworkspace/docs/specs/003-accounts/accounts.md "Settings"): whether Home's banner is hidden (`homeBanner`, a commo…                                                                           |
| `liveworkspace/apps/site/lib/explorer/share.ts`                  | The Share dialog's extras on liveworkspace.app (@liveworkspace/explorer `ShareHost`), for every app's items without any of the apps' code: each app says in the sites regi…                                                                                              |
| `liveworkspace/apps/site/lib/explorer/silent.ts`                 | Signing in without a click on an app's own address (liveworkspace/docs/specs/003-accounts/accounts.md "Signing in without a click"), for the Explorer served there (page-app.ts)                                                                                         |
| `liveworkspace/apps/site/lib/explorer/telemetry.ts`              | The Explorer's telemetry on liveworkspace.app (liveworkspace/docs/specs/008-telemetry/telemetry.md "The Explorer on liveworkspace.app"): the reports @liveworkspace/explorer hands its host, s…                                                                          |
| `liveworkspace/apps/site/lib/explorer/token.ts`                  | Who the Explorer asks the index as (liveworkspace/docs/specs/010-site/site.md "The Explorer"): the token accounts hands this site for its session's account, or for the browser's guest (…                                                                               |
| `liveworkspace/apps/site/lib/explorer/welcome.ts`                | Home's first run on liveworkspace.app: the starting points of the app the person came from, from that app's welcome manifest (`@<app>/templates/welcome.json`, generated f…                                                                                              |
| `liveworkspace/apps/site/lib/first-load/budget.ts`               | The first-load budget ("Performance and limits"): the scripts each watched page asks for, their gzipped total and its budget, checked by `scripts/first-load-budget.ts` at the end of the site's build                                                                   |
| `liveworkspace/apps/site/lib/help/platform-help.ts`              | The Explorer's platform help articles by name and address (no text, so the Explorer's bundle never carries it), the article each view's Help button opens: read by `lib/explorer/host.ts` `platformHelpHref`, `lib/explorer/search.ts` and the sitemap.                  |
| `liveworkspace/apps/site/lib/legal.ts`                           | What the legal pages share (liveworkspace/docs/specs/010-site/site.md "Privacy and terms").                                                                                                                                                                              |
| `liveworkspace/apps/site/lib/licences/apps.ts`                   |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/licences/embedded-works.ts`         |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/licences/generate.ts`               | Generates liveworkspace.app's /licences data (liveworkspace/docs/specs/010-site/site.md "Licences") with the monorepo's one generator and liveworkspace's own tables                                                                                                     |
| `liveworkspace/apps/site/lib/licences/overrides.ts`              |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/location-search.ts`                 |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/session.ts`                         |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/settings-telemetry.ts`              | Settings changed on liveworkspace.app, counted for the app they belong to (liveworkspace/docs/specs/008-telemetry/telemetry.md "The Explorer on liveworkspace.app"): each change once, where i…                                                                          |
| `liveworkspace/apps/site/lib/status/history.ts`                  | The status page's stored history (liveworkspace/docs/specs/010-site/site.md "Status", liveworkspace/docs/specs/009-status/status.md): one read of the status Worker's `/api/status/history`, and what the …                                                              |
| `liveworkspace/apps/site/lib/status/probe.ts`                    | Running the status page's checks (liveworkspace/docs/specs/010-site/site.md "Status") and reading them: each service's state, each group's, and the page's                                                                                                               |
| `liveworkspace/apps/site/lib/teams.ts`                           | What the join and decline landings need (liveworkspace/docs/specs/010-site/site.md "Joining and declining"): where a team and the invitations are in the Explorer, the token a join link …                                                                               |
| `packages/marketing-site/src/lib/together.ts`                    | How work moves between the apps (liveworkspace/docs/specs/010-site/site.md "How work moves between them"): the cross-app features, one card each, with the apps they join and a help link; `togetherFor`, `handoffSpans`, `routeFor` lay out the band                    |
| `liveworkspace/apps/site/lib/turnstile.ts`                       | Cloudflare Turnstile on the sign-in pages: the one script this site loads from another origin (the Trusted Types boot in app/layout.tsx allows it)                                                                                                                       |
| `packages/sites/src/app-items.ts`                                | `APP_ITEMS`: each app's words for its items and where they open, handed on by index.ts and read by nothing in it                                                                                                                                                         |
| `packages/sites/src/app-origins.ts`                              | Every address an app answers on, per environment (liveworkspace/docs/specs/003-accounts/accounts.md "Signing in on the app's own address")                                                                                                                               |
| `packages/sites/src/index.ts`                                    | liveworkspace's sites (liveworkspace/docs/specs/010-site/site-switcher.md): the platform first, then each app                                                                                                                                                            |
| `packages/sites/src/network.ts`                                  | Visitors' addresses, for the platform's per-network limits and counts: the address a request came from, as the app's router names it when it forwarded the request, and th…                                                                                              |
| `packages/sites/src/open-explorer.ts`                            | Automatically Open Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "Opening on the Explorer"): the homepage's redirect, the cookie sync, the static site's boot script                                                                                      |
| `packages/sites/src/picture.ts`                                  | A profile picture URL as it may be stored, sent to other people and drawn (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"): Google's own `picture` claim, an https URL …                                                                           |
| `packages/sites/src/workspace-proxy.ts`                          | liveworkspace pages served under an app's own address (liveworkspace/docs/specs/004-index/one-explorer.md "The Explorer on each app's address")                                                                                                                          |
| `packages/account-menu/src/AccountMenu.tsx`                      |                                                                                                                                                                                                                                                                          |
| `packages/account-menu/src/AppAccountMenu.tsx`                   |                                                                                                                                                                                                                                                                          |
| `packages/account-menu/src/app-account.ts`                       | Who is signed in on an app's own pages (liveworkspace/docs/specs/003-accounts/accounts.md "An app's signed-in cookies"), for the marketing header's account menu                                                                                                         |
| `packages/account-menu/src/face.tsx`                             | What the account control's trigger looks like, shared by the menu (AccountMenu) and the Guest stand-in a marketing page shows before the menu's code is wanted (DeferredAc…                                                                                              |
| `packages/account-menu/src/index.ts`                             | The account control, one for liveworkspace.app and every app, signed in or as Guest (liveworkspace/docs/specs/010-site/site.md "The header").                                                                                                                            |
| `packages/account-menu/src/initials.ts`                          |                                                                                                                                                                                                                                                                          |
| `packages/account-menu/src/palette.ts`                           | The account control's colours, light and dark, as custom properties its root sets: no later stylesheet can repaint it (liveworkspace/docs/specs/010-site/site.md "The header")                                                                                           |
| `packages/account-menu/src/placeholder.tsx`                      | The account control's light entry (`/placeholder`): what a header can show without loading the menu.                                                                                                                                                                     |
| `packages/account-menu/src/site-account.tsx`                     |                                                                                                                                                                                                                                                                          |
| `packages/account-menu/src/test/setup.ts`                        |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/AccordionSection.tsx`                  | A single-open accordion section: an uppercase header with the shared disclosure ChevronIcon, and a body that eases open on a grid-rows transition (which animates from not…                                                                                              |
| `packages/settings-ui/src/CatalogueSettingsView.tsx`             | The Settings panel's view over what it reads from the accounts API (liveworkspace/docs/specs/010-site/site.md "Settings"): one app's settings from its plain-data catalogue (liveworkspac…                                                                               |
| `packages/settings-ui/src/catalogue-panel-model.tsx`             | The Settings panel's model: one app's categories or All's, with the rail's headings (`panelModel`, `ACCOUNT_GROUP`, `APPS_GROUP`)                                                                                                                                        |
| `packages/settings-ui/src/SettingsCategoryList.tsx`              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/app-marks.tsx`                         | The apps a setting applies to, as their logos left of its name, drawn under All only: one app's mark, several side by side, liveworkspace's for every app; tooltip and aria label                                                                                        |
| `packages/settings-ui/src/SettingsCategoryPane.tsx`              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/SettingsGroup.tsx`                     |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/SettingsPanel.tsx`                     |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/SettingsRowShell.tsx`                  |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/SettingsView.tsx`                      |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/account-model.tsx`                     | The Settings panel's Account section (liveworkspace/docs/specs/010-site/site.md "Settings"): what belongs to the person in every app rather than to one, built once here and shown in the…                                                                               |
| `packages/settings-ui/src/account-panels/account-ui.tsx`         | The account panels' buttons, field, card and error note, as liveworkspace.app's join, decline, Drive and pairing pages use them too                                                                                                                                      |
| `packages/settings-ui/src/account-panels/data-export/`           | Settings › Your Data, in every app's Settings and liveworkspace.app's: `DataExportPanel`, `ExportRow`, `data-export-copy`                                                                                                                                                |
| `packages/settings-ui/src/account-panels/extension/`             | Settings › Browser Extension, in every app's Settings and liveworkspace.app's: `ExtensionPanel`, `extension-detect` (`hello`), `extension-links`                                                                                                                         |
| `packages/settings-ui/src/account-panels/errors.ts`              | The accounts API's refusals in words, as every account panel and liveworkspace.app's own account pages say them                                                                                                                                                          |
| `packages/settings-ui/src/account-panels/host.tsx`               | What the account panels reach their services with (AccountPanelsHost): the account API's request and the index client                                                                                                                                                    |
| `packages/settings-ui/src/account-panels/lazy.tsx`               | accountPanels: API Tokens and Your Data drawn in place, each panel its own chunk fetched when its category first shows                                                                                                                                                   |
| `packages/settings-ui/src/account-panels/tokens-in-place.ts`     | Whether the Account section draws the API tokens, so an editor's own API Tokens row leaves out its link to liveworkspace.app                                                                                                                                             |
| `packages/settings-ui/src/account-panels/tokens/TokensPanel.tsx` | Settings › API Tokens, in every app's Settings and liveworkspace.app's: making one, its secret shown once, revoking one                                                                                                                                                  |
| `packages/settings-ui/src/connections/`                          | an item's Connections list and dialog (`@liveworkspace/settings-ui/connections`; `packages/settings-ui/src/webhooks/` keeps the old names as aliases), reached from inside Automations (liveworkspace/docs/specs/004-index/blueprints/webhooks.md)                       |
| `packages/settings-ui/src/bind.ts`                               |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/catalogue-model.tsx`                   | One app's settings as plain data (its derived catalogue, @liveworkspace/settings/catalogues/<app>, and its stored scopes) as the Settings view's model, so the Settings pa…                                                                                              |
| `packages/settings-ui/src/common-model.ts`                       | The panel's common settings (liveworkspace/docs/specs/010-site/site.md "Settings"): every editor setting two or more apps have, once, each row naming the apps that have it                                                                                              |
| `packages/settings-ui/src/device-store.ts`                       | A guest's settings for the Settings panel (liveworkspace/docs/specs/010-site/site.md "Settings", "A guest"): the copy the app's editor keeps in this browser on the app's own address, re…                                                                               |
| `packages/settings-ui/src/fold-account.ts`                       | The account's categories show once: an app's own account rows join them, each section once, marked with the app's logo; one the account lacks becomes a top-level category with its tile                                                                                 |
| `packages/settings-ui/src/reset-settings/`                       | Reset All Settings: the row an editor draws above Delete Account (ask in place, Settings Reset, a refusal with Try Again), `resetAccountSettings` (one `DELETE /settings`, the page's kept scopes set to the answer) and the signal that has the panel draw itself again |
| `packages/settings-ui/src/frame.ts`                              | The Settings dialog's frame (every app's Settings and liveworkspace.app's): wide enough on desktop for the rail and a readable pane side by side (the Dialog's `3xl`, 60re…                                                                                              |
| `packages/settings-ui/src/glyphs.tsx`                            |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/groups.ts`                             | Filing one source's categories under a heading of the All view (the Account section, or an app): each category and row id is prefixed with the heading's, so two apps' "Ed…                                                                                              |
| `packages/settings-ui/src/index.ts`                              | The one Settings panel every liveworkspace app's Settings and liveworkspace.app open (SettingsPanel: this app's settings or All, each app's docs/specs/007-editor/user-pre…                                                                                              |
| `packages/settings-ui/src/kit.tsx`                               |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/merge-categories.ts`                   | The panel's one set of categories: Common's and every app's merged by their place, each setting and section once, every row's apps, `only` for This App                                                                                                                  |
| `packages/settings-ui/src/section-order.ts`                      | `bySection`: rows from several apps laid out by section, each section once where it first appears                                                                                                                                                                        |
| `packages/settings-ui/src/model.ts`                              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/own-toggle.ts`                         | An editor's Account section writes its shared switches through the editor's own rows (each app's docs/specs/007-editor/user-preferences.md "This app or All")                                                                                                            |
| `packages/settings-ui/src/profile/ProfileEditor.tsx`             |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/profile/ProfileHeader.tsx`             |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/profile/bearer-security.ts`            | Sign-in Methods and Where You're Signed In over the account API's bearer door, for an editor and an app's Explorer                                                                                                                                                       |
| `packages/settings-ui/src/profile/session-door.ts`               | Where You're Signed In over the account API's `/sessions`, for liveworkspace.app's cookie and an app's bearer alike                                                                                                                                                      |
| `packages/settings-ui/src/profile/SecurityRows.tsx`              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/profile/TimeZonePicker.tsx`            | Settings › Profile › Time Zone: the zone the emails that can wait keep to, picked from a searchable list in place                                                                                                                                                        |
| `packages/settings-ui/src/profile/time-zones.ts`                 | The zones the Time Zone list offers, each with its city, region and offset, built once per page when first asked for                                                                                                                                                     |
| `packages/settings-ui/src/profile/profile-events.ts`             | A profile just saved in the Settings panel's Profile (liveworkspace/docs/specs/010-site/site.md "Settings", "Profile"), told to whatever on the page shows the person: an editor's own pr…                                                                               |
| `packages/settings-ui/src/profile/profile-host.ts`               | How the Settings panel's Profile reaches the person's profile (liveworkspace/docs/specs/003-accounts/accounts.md "Profiles"): the host loads it and saves a patch, over whatever door it has                                                                             |
| `packages/settings-ui/src/profile/profile-rows.tsx`              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/request.ts`                            | How the Settings panel reaches the accounts API (liveworkspace/docs/specs/003-accounts/accounts.md "Who calls what")                                                                                                                                                     |
| `packages/settings-ui/src/rows/ChoiceRow.tsx`                    |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/rows/SimpleRows.tsx`                   |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/rows/SliderRow.tsx`                    |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/rows/ToggleGroupRow.tsx`               |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/rows/ToggleRow.tsx`                    |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/saver.ts`                              | Saving what the Settings panel changes over the accounts API (liveworkspace/docs/specs/010-site/site.md "Settings")                                                                                                                                                      |
| `packages/settings-ui/src/scope.tsx`                             |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/settings-scroll-anchor.ts`             |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/settings-search.ts`                    |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/settings-view-memory.ts`               | Where the Settings dialog was left: the category open and the scroll anchor in its pane (docs/specs/007-editor/user-preferences.md, "It reopens where                                                                                                                    |
| `packages/settings-ui/src/store.ts`                              | Reading and writing the account's settings for the Settings panel (liveworkspace/docs/specs/003-accounts/accounts.md "Settings", "Who calls what"), over the accounts API wherever the panel …                                                                           |
| `packages/settings-ui/src/test/fixture.ts`                       |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/test/kit.tsx`                          |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/test/setup.ts`                         |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/useFollowingDraft.ts`                  |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/useSavedFlash.ts`                      |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/useSettingsViewMemory.ts`              |                                                                                                                                                                                                                                                                          |

## Components

`apps/site/components/`, by folder (file counts, tests left out):

| Folder          | Files |
| --------------- | ----- |
| `(top level)`   | 12    |
| `account`       | 4     |
| `drive`         | 5     |
| `explorer`      | 6     |
| `kits`          | 6     |
| `landing`       | 11    |
| `organisations` | 5     |
| `settings`      | 7     |
| `status`        | 5     |
| `teams`         | 3     |
| `workbench`     | 1     |

## Data and persistence

The site keeps nothing on a server. In the browser:

| Key                                 | Storage          | Written by                   | Holds                                                 |
| ----------------------------------- | ---------------- | ---------------------------- | ----------------------------------------------------- |
| `liveworkspace:explorer-app`        | `localStorage`   | `lib/explorer/arrival.ts`    | the last app the person came from                     |
| the device preferences key per host | `localStorage`   | `@liveworkspace/settings-ui` | device settings (read by `lib/explorer/telemetry.ts`) |
| `liveworkspace:handoff`             | `sessionStorage` | `lib/accounts.ts`            | the hand-off bind for this tab                        |
| `liveworkspace:google`              | `sessionStorage` | `sign-in-flow-model.ts`      | the Google return-trip mark                           |
| `liveworkspace:drive-consent`       | `sessionStorage` | `lib/drive/pages.ts`         | the Drive consent's state and return path             |

Every access is wrapped so a blocked storage reads as empty.

## Errors and edge cases

| Case                                       | What the page shows                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| An address that isn't one                  | "Please enter a valid email address."                                                   |
| Too many code requests (429)               | "Too many codes requested. Wait a minute and try again."                                |
| A send that fails otherwise                | "We could not send a code. Check the address and try again."                            |
| A wrong or expired code                    | "That code is wrong or has expired."; the boxes cleared                                 |
| Too many wrong codes (`TOO_MANY_ATTEMPTS`) | "Too many wrong codes. Request a new one."                                              |
| Too many attempts (429)                    | "Too many attempts. Wait a minute and try again."                                       |
| The name not saved                         | "We could not save your name. Please try again."                                        |
| An expired OAuth request                   | "That sign-in has expired. Go back to the app and try again."                           |
| A `return` that leaves the site            | ignored; the page goes home                                                             |
| A page that throws while rendering         | `app/error.tsx`: the `PageError` card (`ErrorCard`), Try Again calls `reset`            |
| The root layout throws                     | `app/global-error.tsx`: its own `<html lang="en-GB">`, the same card, Try Again reloads |
| The card's chunk can't load (offline)      | `LazyPageError` draws `PlainPageError`: the same title, words and actions               |
| An address with no page (404)              | `app/not-found.tsx`: `ErrorCard` drawn on the server, Go to the Home Page and Status    |
| No hand-off possible on an app's address   | straight to `next`; the app still signs in                                              |

## Constants and configuration: the Worker

`liveworkspace/apps/site/wrangler.toml`, account `851be7d244b76a6557bcbe6c4ded80f5`, main `worker/index.ts`, compatibility date `2026-05-29`.

The script ([Markdown for agents](../markdown-for-agents.md)) is `negotiatePage` from `@liveworkspace/agent-markdown/negotiate`
over the `ASSETS` binding. It runs first only on the Markdown pages; `agent-markdown.test.ts` pins `run_worker_first`
in both environments to the sitemap's pages but the build's `--skip` (`/community`, `/status`, `/telemetry`), plus
`/pricing`. The build writes the Markdown after `scripts/first-load-budget.ts`
(`packages/agent-markdown/scripts/agent-markdown.ts --out out --name liveworkspace --skip … --link 'Help Centre=/help/llms.txt'`).

**Production**

| Setting     | Value                                                                 |
| ----------- | --------------------------------------------------------------------- |
| Worker name | `liveworkspace-site`                                                  |
| Route       | `liveworkspace.app` (custom domain)                                   |
| Route       | `www.liveworkspace.app` (custom domain)                               |
| Assets      | `./out`, binding `ASSETS`                                             |
| Runs first  | `/`, `/ai`, `/compare`, `/pricing`, `/privacy`, `/terms`, `/licences` |

**`env.staging`**

| Setting     | Value                                       |
| ----------- | ------------------------------------------- |
| Worker name | `liveworkspace-site-staging`                |
| Route       | `staging.liveworkspace.app` (custom domain) |
| Assets      | `./out`, binding `ASSETS`                   |
| Runs first  | the same six paths                          |

## Constants and configuration: named constants

| Constant                        | Value                                                           | File                        |
| ------------------------------- | --------------------------------------------------------------- | --------------------------- |
| `ACCOUNT_API`                   | `'/api/account'`                                                | `account-api.ts`            |
| `ACCOUNT_PAGE_METADATA`         | `(object or list, see file)`                                    | `account-metadata.ts`       |
| `SETTINGS_CONTENTS`             | `(object or list, see file)`                                    | `account-settings.ts`       |
| `ACCOUNTS_API`                  | `'/api/auth'`                                                   | `accounts.ts`               |
| `EMAIL_PATTERN`                 | `/^[^@\s]+@[^@\s]+\.[^@\s]+$/`                                  | `accounts.ts`               |
| `RETURN_PARAM`                  | `'return'`                                                      | `accounts.ts`               |
| `HANDOFF_PARAM`                 | `'handoff'`                                                     | `accounts.ts`               |
| `APP_COPY`                      | `(object or list, see file)`                                    | `apps.ts`                   |
| `TOGETHER`                      | `(object or list, see file)`                                    | `together.ts`               |
| `SIGNED_IN_HINTS`               | `(object or list, see file)`                                    | `app-session.ts`            |
| `LAST_APP_KEY`                  | `'liveworkspace:explorer-app'`                                  | `host.ts`                   |
| `SETTINGS_PARAM`                | `'settings'`                                                    | `host.ts`                   |
| `SECTION_PARAM`                 | `'section'`                                                     | `host.ts`                   |
| `NOTIFICATIONS_SETTINGS`        | `/explorer?${SETTINGS_PARAM}=notifications`                     | `host.ts`                   |
| `ENDED_PARAM`                   | `'ended'`                                                       | `host.ts`                   |
| `RETIRED_TARGETS`               | `(object or list, see file)`                                    | `host.ts`                   |
| `PREVIEW_CACHE_MAX`             | `200`                                                           | `previews.tsx`              |
| `PREVIEW_CACHE_CEILING`         | `1000`                                                          | `previews.tsx`              |
| `PREVIEW_CONCURRENCY`           | `4`                                                             | `previews.tsx`              |
| `WARM_ASSETS_MAX`               | `80`                                                            | `item-warm.ts`              |
| `WARM_TIMEOUT_MS`               | `8000`                                                          | `item-prefetch.ts`          |
| `WORKSPACE_TOKEN_URL`           | `'/api/auth/workspace-token'`                                   | `token.ts`                  |
| `LEGAL_UPDATED`                 | `'2 January 2027'`                                              | `legal.ts`                  |
| `CONTACT_URL`                   | `'https://www.liveplanner.app/form/90Bgj5sY9eTpVrjhx9tTZj'`     | `legal.ts`                  |
| `LICENCE_APPS`                  | `(object or list, see file)`                                    | `apps.ts`                   |
| `EMBEDDED_WORKS`                | `(object or list, see file)`                                    | `embedded-works.ts`         |
| `OVERRIDES`                     | `(object or list, see file)`                                    | `overrides.ts`              |
| `HISTORY_REFRESH_MS`            | `5 * 60_000`                                                    | `history.ts`                |
| `OVERALL_COPY`                  | `(object or list, see file)`                                    | `probe.ts`                  |
| `INVITES_PATH`                  | `'/explorer/invites'`                                           | `teams.ts`                  |
| `AVATAR_TONES`                  | `(object or list, see file)`                                    | `teams.ts`                  |
| `TURNSTILE_ORIGIN`              | `'https://challenges.cloudflare.com'`                           | `turnstile.ts`              |
| `LOCAL_PORTS`                   | `(object or list, see file)`                                    | `index.ts`                  |
| `PLATFORM_SITE`                 | `(object or list, see file)`                                    | `index.ts`                  |
| `APP_SITES`                     | `(object or list, see file)`                                    | `index.ts`                  |
| `SITES`                         | `[PLATFORM_SITE, ...APP_SITES]`                                 | `index.ts`                  |
| `APP_ITEMS`                     | `(object or list, see file)`                                    | `app-items.ts`              |
| `APP_NAMES`                     | `APP_SITES.map((site) => site.name as AppName)`                 | `index.ts`                  |
| `EXPLORER_PATH`                 | `'/explorer'`                                                   | `index.ts`                  |
| `EXPLORER_FROM_PARAM`           | `'from'`                                                        | `index.ts`                  |
| `TERMS_LABEL`                   | `'Terms of Use'`                                                | `index.ts`                  |
| `PROFILE_PICTURE_HOST`          | `'lh3.googleusercontent.com'`                                   | `picture.ts`                |
| `PROFILE_PICTURE_ORIGIN`        | `https://${PROFILE_PICTURE_HOST}`                               | `picture.ts`                |
| `MAX_PICTURE_URL_LEN`           | `512`                                                           | `picture.ts`                |
| `DEFAULT_PICTURE_PX`            | `96`                                                            | `picture.ts`                |
| `PRODUCTION_WORKSPACE_ORIGIN`   | `'https://www.liveworkspace.app'`                               | `workspace-proxy.ts`        |
| `WORKSPACE_PROXY_HEADER`        | `'X-Liveworkspace-Proxy'`                                       | `workspace-proxy.ts`        |
| `WORKSPACE_CLIENT_IP_HEADER`    | `'X-Liveworkspace-Client-IP'`                                   | `workspace-proxy.ts`        |
| `WORKSPACE_PROXY_SECRET_HEADER` | `'X-Liveworkspace-Proxy-Secret'`                                | `workspace-proxy.ts`        |
| `STATUS_PATH`                   | `'/status'`                                                     | `workspace-proxy.ts`        |
| `EXPLORER_ROUTE`                | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `ACCOUNT_ROUTE`                 | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `SIGN_IN_PAGE_ROUTES`           | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `ACCOUNTS_ON_APP_PATH`          | `'/api/workspace/auth'`                                         | `workspace-proxy.ts`        |
| `ACCOUNTS_ROUTE`                | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `FLOW_COOKIE_MAX_AGE_SECONDS`   | `900`                                                           | `workspace-proxy.ts`        |
| `FLOW_COOKIE_PREFIX`            | `'lw_flow.'`                                                    | `workspace-proxy.ts`        |
| `SITE_ASSET_PREFIX`             | `'/_liveworkspace'`                                             | `workspace-proxy.ts`        |
| `SITE_ASSETS_ROUTE`             | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `WORKBENCH_ROUTE`               | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `PRODUCTION_INDEX_ORIGIN`       | `'https://www.liveworkspace.app'`                               | `workspace-proxy.ts`        |
| `PRODUCTION_DRIVE_ORIGIN`       | `'https://www.liveworkspace.app'`                               | `workspace-proxy.ts`        |
| `DRIVE_PATH`                    | `'/api/drive'`                                                  | `workspace-proxy.ts`        |
| `PRODUCTION_PREVIEWS_ORIGIN`    | `'https://www.liveworkspace.app'`                               | `workspace-proxy.ts`        |
| `PREVIEWS_PATH`                 | `'/api/previews'`                                               | `workspace-proxy.ts`        |
| `SETTINGS_HREF`                 | `'/explorer?settings=all'`                                      | `AccountMenu.tsx`           |
| `ACCOUNT_TRIGGER_CLASS`         | `'relative touch-target-y inline-flex max-w-56 cursor-pointer…` | `face.tsx`                  |
| `GUEST_LABEL`                   | `'Guest'`                                                       | `face.tsx`                  |
| `ACCOUNT_GROUP`                 | `'account'`                                                     | `catalogue-panel-model.tsx` |
| `APPS_GROUP`                    | `'apps'`                                                        | `catalogue-panel-model.tsx` |
| `SETTINGS_CARD`                 | `'rounded-xl border border-slate-200 bg-white dark:border-sla…` | `SettingsGroup.tsx`         |
| `SETTINGS_CARD_SLOT`            | `'border-t border-slate-100 first:rounded-t-xl first:border-t…` | `SettingsGroup.tsx`         |
| `SETTINGS_ROW_BUTTON`           | `'shrink-0 cursor-pointer rounded-lg border border-slate-200 …` | `SettingsRowShell.tsx`      |
| `COMMON_GROUP`                  | `'common'`                                                      | `common-model.ts`           |
| `SETTINGS_DIALOG_SIZE`          | `'3xl' as const`                                                | `frame.ts`                  |
| `SETTINGS_DIALOG_CLASS`         | `'max-h-[calc(100%-2rem)] sm:h-[min(44rem,calc(100%-6rem))] s…` | `frame.ts`                  |
| `NAME_SAVE_DELAY_MS`            | `800`                                                           | `ProfileEditor.tsx`         |
| `SETTINGS_INPUT`                | `'w-full rounded-xl border border-slate-300 bg-white px-3 py-…` | `ProfileEditor.tsx`         |
| `PROFILE_SECTIONS`              | `(object or list, see file)`                                    | `profile-rows.tsx`          |
| `SETTINGS_ROW_ATTRIBUTE`        | `'data-settings-row'`                                           | `settings-scroll-anchor.ts` |
| `SETTINGS_APP_IDS`              | `APP_SITES`' ids that have a catalogue (livehuddle's included)  | `store.ts`                  |
| `TEST_KIT`                      | `(object or list, see file)`                                    | `kit.tsx`                   |

## Observability

The site sends its own telemetry through `@liveworkspace/telemetry-client` (`lib/explorer/telemetry.ts`,
`lib/settings-telemetry.ts`), honouring the device's opt-out. Its Worker serves assets only and logs nothing of its own.

## Testing

| Area                                                                                                                                                                                                                                          | Files    | Pins                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `app/telemetry/**`                                                                                                                                                                                                                            | 51       | the telemetry dashboard: each app's emitters, series, funnels, rankings, retired events, shared views                                  |
| `lib/explorer/**`                                                                                                                                                                                                                             | 15       | the Explorer's host: arrival, addresses, app sessions, telemetry                                                                       |
| `lib/*.test.ts`                                                                                                                                                                                                                               | 10       | sign-in helpers, session, redirects, settings, teams, apps                                                                             |
| `lib/appearance/**`                                                                                                                                                                                                                           | 2        | the site's Appearance: each app's key on its address, the boot script, the store                                                       |
| `lib/status`, `components/status`                                                                                                                                                                                                             | 4        | the status page                                                                                                                        |
| `lib/drive`, `components/drive`                                                                                                                                                                                                               | 2        | Drive connect pages and switch dialog                                                                                                  |
| `components/kits`                                                                                                                                                                                                                             | 2        | Start a Project: its words, and the page in every state                                                                                |
| root guards (`appearance-guard`, `dark-pair-guard`, `hover-tie-guard`, `package-reach-guard`, `optical-guard`, `touch-target-guard`, `trusted-types-guard`, `motion-budget`, `asset-prefix`, `cache-headers`) and `e2e/trusted-types.spec.ts` | 10       | site-wide rules: themes, dark pairs across stylesheets, optics, touch targets, Trusted Types, motion, the asset prefix and its caching |
| `packages/sites`, `packages/account-menu`, `packages/settings-ui`                                                                                                                                                                             | the rest | the shared pieces the site renders                                                                                                     |

Every render is unmounted after its test: `vitest.config.ts` loads `@liveworkspace/vitest-config/react-cleanup`, the
setup file every other workspace that renders loads, which calls Testing Library's `cleanup` in an `afterEach` (the
repo runs with `globals: false`, so Testing Library does not register it itself). Without it a page test that renders
the Header left its React root mounted, and the lazy `SiteRail` chunk (`components/LazySiteRail.tsx`) could arrive
after Vitest had torn jsdom down, so React's scheduler retried the render with no `window` and the run failed with
every test green. `vitest.setup.test.tsx` is the deterministic guard on that wiring.

133 test files:

- `liveworkspace/apps/site/app/error.test.tsx`
- `liveworkspace/apps/site/app/first-load-lazy.test.ts`
- `liveworkspace/apps/site/app/global-error.test.tsx`
- `liveworkspace/apps/site/app/not-found.test.ts`
- `liveworkspace/apps/site/app/seo-pages.test.ts`
- `liveworkspace/apps/site/app/telemetry/AllApps.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_all/apps-compared.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/CardColumns.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/LeaderTag.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/MetricBreadcrumb.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/MetricCloud.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/MetricPicker.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_shared/StickyWindowBar.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_shared/TimingsView.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_shared/appearance-colours.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/colour-maths.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/dashboard-maths.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/display-logic.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/event-vocab.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/stack-colours.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/tabs.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_shared/timing-stats.test.ts`
- `liveworkspace/apps/site/app/telemetry/apps.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/computed-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/computed-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/computed-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/computed-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/page.test.tsx`
- `liveworkspace/apps/site/app/telemetry/platform-emitters.test.ts`
- `liveworkspace/apps/site/appearance-guard.test.ts`
- `liveworkspace/apps/site/asset-prefix.test.ts`
- `liveworkspace/apps/site/cache-headers.test.ts`
- `liveworkspace/apps/site/dark-pair-guard.test.ts`
- `liveworkspace/apps/site/hover-tie-guard.test.ts`
- `liveworkspace/apps/site/package-reach-guard.test.ts`
- `liveworkspace/apps/site/lib/stylesheet-scan.ts`
- `liveworkspace/apps/site/components/LazyPageError.test.tsx`
- `liveworkspace/apps/site/components/kits/kit-words.test.ts`
- `liveworkspace/apps/site/components/kits/kits-page.test.tsx`
- `liveworkspace/apps/site/components/settings/site-settings-dialog.test.tsx`
- `liveworkspace/apps/site/components/status/StatusBoard.test.tsx`
- `liveworkspace/apps/site/components/teams/teams-ui.test.tsx`
- `liveworkspace/apps/site/components/workbench/PairWorkbench.test.tsx`
- `liveworkspace/apps/site/e2e/trusted-types.spec.ts`
- `liveworkspace/apps/site/lib/account-redirect.test.ts`
- `liveworkspace/apps/site/lib/account-settings.test.ts`
- `liveworkspace/apps/site/lib/accounts.test.ts`
- `liveworkspace/apps/site/lib/app-settings.test.ts`
- `liveworkspace/apps/site/lib/appearance/appearance-keys.test.ts`
- `liveworkspace/apps/site/lib/appearance/appearance-store.test.ts`
- `liveworkspace/apps/site/lib/apps.test.ts`
- `liveworkspace/apps/site/lib/comparison-redirects.test.ts`
- `liveworkspace/apps/site/lib/drive/pages.test.ts`
- `liveworkspace/apps/site/lib/explorer/daily-return.test.ts`
- `liveworkspace/apps/site/lib/first-load/budget.test.ts`
- `liveworkspace/apps/site/lib/explorer/guest-consent.test.ts`
- `liveworkspace/apps/site/lib/explorer/host.test.ts`
- `liveworkspace/apps/site/lib/explorer/imports.test.tsx`
- `liveworkspace/apps/site/lib/explorer/inbox-local.test.ts`
- `liveworkspace/apps/site/lib/explorer/inbox.test.tsx`
- `liveworkspace/apps/site/lib/explorer/library.test.ts`
- `liveworkspace/apps/site/lib/explorer/new-team-app.test.ts`
- `liveworkspace/apps/site/lib/explorer/offline-pointers.test.ts`
- `liveworkspace/apps/site/lib/explorer/page-app.test.ts`
- `liveworkspace/apps/site/lib/explorer/platform-welcome.test.ts`
- `liveworkspace/apps/site/lib/explorer/previews.test.tsx`
- `liveworkspace/apps/site/lib/explorer/search.test.ts`
- `liveworkspace/apps/site/lib/explorer/share.test.ts`
- `liveworkspace/apps/site/lib/explorer/telemetry.test.ts`
- `liveworkspace/apps/site/lib/explorer/welcome.test.ts`
- `liveworkspace/apps/site/lib/licences/licences.test.ts`
- `liveworkspace/apps/site/lib/session.test.tsx`
- `liveworkspace/apps/site/lib/settings-telemetry.test.ts`
- `liveworkspace/apps/site/lib/status/history.test.ts`
- `liveworkspace/apps/site/lib/status/no-app-status.test.ts`
- `liveworkspace/apps/site/lib/status/probe.test.ts`
- `liveworkspace/apps/site/lib/teams-redirects.test.ts`
- `liveworkspace/apps/site/lib/teams.test.ts`
- `liveworkspace/apps/site/lib/tools-redirect.test.ts`
- `liveworkspace/apps/site/motion-budget.test.ts`
- `liveworkspace/apps/site/optical-guard.test.ts`
- `liveworkspace/apps/site/touch-target-guard.test.ts`
- `liveworkspace/apps/site/trusted-types-guard.test.ts`
- `liveworkspace/apps/site/vitest.setup.test.tsx`
- `packages/sites/src/app-origins.test.ts`
- `packages/sites/src/explorer.test.ts`
- `packages/sites/src/app-items.test.ts`
- `packages/sites/src/index.test.ts`
- `packages/sites/src/network.test.ts`
- `packages/sites/src/open-explorer.test.ts`
- `packages/sites/src/picture-csp.test.ts`
- `packages/sites/src/picture.test.ts`
- `packages/sites/src/previews-proxy.test.ts`
- `packages/sites/src/status-redirect.test.ts`
- `packages/sites/src/workspace-proxy.test.ts`
- `packages/account-menu/src/AppAccountMenu.test.tsx`
- `packages/account-menu/src/initials.test.ts`
- `packages/settings-ui/src/SettingsCategoryList.test.tsx`
- `packages/settings-ui/src/SettingsPanel.test.tsx`
- `packages/settings-ui/src/SettingsView.test.tsx`
- `packages/settings-ui/src/store-open-explorer.test.ts`
- `packages/settings-ui/src/account-model.test.tsx`
- `packages/settings-ui/src/account-panels/account-panels.test.tsx`
- `packages/settings-ui/src/account-panels/data-export/data-export-panel.test.tsx`
- `packages/settings-ui/src/account-panels/extension/extension-panel.test.tsx`
- `packages/settings-ui/src/account-panels/tokens/tokens-panel.test.tsx`
- `packages/settings-ui/src/connections/connections.test.tsx`
- `packages/settings-ui/src/bind.test.ts`
- `packages/settings-ui/src/catalogue-model.test.tsx`
- `packages/settings-ui/src/device-store.test.ts`
- `packages/settings-ui/src/app-marks.test.tsx`
- `packages/settings-ui/src/merge-categories.test.tsx`
- `packages/settings-ui/src/no-duplicates.test.tsx`
- `packages/settings-ui/src/profile/bearer-security.test.ts`
- `packages/settings-ui/src/profile/profile.test.tsx`
- `packages/settings-ui/src/profile/security-rows.test.tsx`
- `packages/settings-ui/src/rows.test.tsx`
- `packages/settings-ui/src/saver.test.ts`
- `packages/settings-ui/src/settings-scroll-anchor.test.ts`
- `packages/settings-ui/src/settings-search.test.ts`
- `packages/settings-ui/src/settings-view-memory.test.ts`

## Defaults ledger

- `SITE1`: a sign-in's `return` path is honoured only when it is a path on this site; anything else goes home.
- `SITE2`: the site asks who is signed in once per page load.
- `SITE3`: the last app a browser came from picks what New makes, never what the lists show.
- `SITE4`: a click is a touch tap when the press that started it was a `touch` pointer, else when the click names a `touch` pointer, or on a coarse primary pointer when neither names one; a keyboard click never is.
