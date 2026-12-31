# New site route (`/new`)

Status: shipped

`/new` creates a site and opens it; the editor route, `/site/<id>`, only edits. `/new` asks nothing: there is
one editor mode, Pages, so it makes the site as it mounts (`apps/live/app/new/page.tsx`, the URL read by
`apps/live/lib/new-site-params.ts`) and hands it to the editor in place.

## Route map

| Route                | Purpose                       | State                                                                                                                   |
| -------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `/site/<id>`         | Editor for an existing site   | Static placeholder file fronts every id (see "Path scheme" below). Client reads the id from `window.location.pathname`. |
| `/site/<id>/preview` | The site's draft, previewed   | Same placeholder file; the editor page draws the Preview, not the editor (site-editor.md "Preview"). `/<route>` after.  |
| `/site/shared?s=<>`  | Visitor view of a shared site | Same placeholder file. Client reads the share code from the `s` query param.                                            |
| `/new`               | Create a site and open it     | Identity, the create, the in-place handoff to the editor.                                                               |
| `/site`              | The editor's own empty route  | Hands off to `/new`.                                                                                                    |

## Start first

livesites has no start-first picker. livedesign's `/new?category=<id>` shows its page picker before anything is made;
here that picker would offer blank device pages, not a site. So a `/new?category=<id>` link (a Site tile in "What you
can make" on Explorer Home's hero,
[one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md) "What you can make, on Home's hero")
makes the site at once, like a plain `/new`, and its first tab opens on Start a Site
([site-editor.md](../004-interface-design/site-editor.md)), which is the start. A link that says what to make
(`?template=`, `?blank=1`, `?start=blank`) is made as it says. `lib/explorer-work-kinds.test.ts` holds the tiles to
this.

## Path scheme

Editor URLs use a path segment rather than a query string. `output: 'export'` can't enumerate user-minted UUIDs
at build time, so:

1. Next.js builds a single placeholder at `out/site/placeholder/index.html` via
   `generateStaticParams = [{ id: 'placeholder' }]` on the dynamic-segment server page. The page wraps a client
   `EditorPage` component that owns the editor logic.
2. The live worker (`apps/live/src/worker.ts`) wraps the static-assets binding and rewrites any
   `/site/<anything>` request to `/site/placeholder/`. The browser URL stays `/site/<id>`.
3. Client code reads `window.location.pathname` to extract the real id (`siteIdFromPath` in
   `apps/live/lib/legacy-editor-path.ts`). The placeholder id and `shared` are treated as "no id". The editor also
   serves the `/diagram/<id>` path (the editor route of sites made in livediagram) and corrects the address bar
   to `/site/<id>`.
4. In `next dev`, Next.js resolves the dynamic segment natively so the same URL works without going through the
   worker.

The Preview's addresses (`/site/<id>/preview`, `/site/<id>/preview/<route>`, site-editor.md "Preview") need no rule
of their own in production: they are `/site/<anything>`, so the worker serves them the placeholder, whose editor page
draws the Preview in the editor's place when the address says so (`lib/preview-path.ts`). The dev server has no
worker, so `app/site/[id]/preview/[[...route]]/page.tsx` is the same editor page at those addresses.

### Not-found slot renders the editor

`output: 'export'` forces `dynamicParams=false`. The client-side router compares the current URL against the static
manifest on hydration and fires `notFound()` for any dynamic-segment value not enumerated in
`generateStaticParams`. `placeholder` is the only enumerated id, so every real site URL triggers `notFound()` the
instant the JS hydrates, and nothing can prevent it: the static export bakes the framework default 404 into the
`notFound` slot of the layout's flight payload.

So the editor **embraces the trigger**: `apps/live/app/not-found.tsx` renders `<EditorPage />`. When the client
router fires `notFound()` for an unrecognised id, the layout swaps from `children` to the `notFound` slot, which is
the editor. The editor mounts, reads the real id from `window.location.pathname` (never swapped), and loads the
design via the API. The address bar stays on `/site/<uuid>`. The slot loads the editor lazily (`next/dynamic`,
the `OpeningScreen` as its fallback), because Next ships the root not-found slot's code with every route.

### Unknown addresses

A genuinely unknown address (a mistyped page, `/explorer/mine`, a page an older build had) reaches the editor
through the same slot. It names no site and carries no share link, so the editor shows the in-app `<NotFound>`
card at once, titled **Page Not Found** ("There is no page at this address. Open a design from the Explorer or
start fresh.") with its **Open Explorer** and **New Site** buttons, and asks the API for nothing. A site that is
missing or not yours gets the same card titled **Design Not Found**, and a site whose share ended **No Longer
Shared With You**. The card stands alone under the app header, with no Explorer panel beside it: Open Explorer goes
to `/explorer`, New Site to `/new`. An embed shows the card with New Site only, opening the app in a new tab.
Only the editor's own empty route (`/site`, `/site/placeholder`) hands off to `/new`, so a mistyped page never
makes a site.

### An editor address opened without access

Its owner sometimes copies the editor's address (`/site/<id>`) from the browser's bar, meaning to send the share
link. Whoever opens it with no access of their own and no link they opened before sees the normal no-access screen,
the not-found card below, whatever share links the site has. The editor never opens the site through one of its
links on the strength of its address, and the index's refusal never names a link
([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Opened by its
editor address"): only the link itself, as its owner shared it, lets someone in. The card says nothing about whether
the site exists. Its owner, and a signed-in member of its team, open the address as an editor as always.

### Which not-found card

Every refusal the api answers 404 is the same card; what it says depends only on what the visitor brought and who
they are, never on whether the site exists, so a missing site and a private one always read alike. The first case that
fits wins (`notFoundReason`, `@liveworkspace/workbench/lib/not-found-reason`, the same in every editor):

- **Page Not Found**: the address names no site.
- **No Longer Shared With You**: the site was open a moment ago and access ended.
- **Link Not Valid** ("This link isn’t valid. It may have been turned off or copied incompletely. Ask whoever shared
  it for a new one."): the address carries a share code (`?s=`) the api refused, unknown, revoked or expired alike. A code the item's sign-in rule refused (`sign_in_required`, `domain_not_allowed`) is not dead: the restricted page shows instead (`013-workspace/share-password.md`).
  No "404" line.
- **Design Not Found** with **Sign In to Request Access** ("This site doesn’t exist, or you don’t have access to it.", then on its own line "Joining a colleague on this site? Sign in to request access, and whoever runs it is asked to share it with you."): a signed-out
  visitor. It signs in and comes back to the same address with the request's note open
  ([Request Access](../../../../liveworkspace/docs/specs/004-index/request-access.md#on-screen)).
- **Design Not Found** ("This site doesn’t exist or isn’t yours.", then on its own line "Joining a colleague on this site? Request access, and whoever runs it is asked to share it with you."): anyone else.

**Request Access** ([Request Access](../../../../liveworkspace/docs/specs/004-index/request-access.md#on-screen)) is on the Missing card alone, on this app's own address: a signed-in visitor asks whoever runs the site to share it with them, with an optional note, and the button then says **Requested** ("If its owner shares it with you, you'll get an email."). The answer is the same for every address, so it tells them nothing about whether the site exists. Never in an embed or a workbench frame, and never to someone signed out, who signs in first. Where it is not offered (an embed) the Missing card keeps "ask them to share a URL via the Share button."

In an embed a refused share code reads **No Longer Shared** ("This site is no longer shared at this link. Ask whoever
shared it for a new one.") with no buttons, and the embed's browser tab names the card ("No Longer Shared | livesites").
An embed never offers Sign In to Request Access.

### Archived

A site its owner moved to Archived ([one-explorer.md "Archived"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#archived))
never opens. The index refuses its grant as `archived` (to its owner; anyone else hears it is missing, and gets
**Design Not Found**), or this browser holds it archived ([offline-mode.md "Archived Offline"](../006-site/offline-mode.md#archived-offline)).
Either way the editor shows the same card in place of the site, titled **Design Archived** ("This site is in its
space's Archive, so it can't be opened or edited.") with a slate archive-box tile and no 404. Someone who may bring it
back has **Bring Back**, which opens it here again; anyone else reads who can. **Open Explorer** goes to `/explorer`.
An embed or a workbench frame shows the card with Open Explorer only (a step back, in a workspace frame), since nothing
inside a frame brings it back. The card, its words and its states are every app's, in [one-explorer.md "The editor's
archived card"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#the-editors-archived-card). The code is
`@liveworkspace/workbench/lib/archived` and the card's `archived` variant.

The owner opening an archived site's address directly gets this card, never the load-error screen: the api relays the index's refusal as `409 archived`, which the arrival (`openOwnAddress`, `@liveworkspace/workbench/lib/editor-arrival`) takes as the archived answer (`isArchivedLoadError`), not a failed load. Only that exact answer: any other failure keeps its error screen.

### The tab title

The browser tab names what the page shows. An open site names it and the page open in it ("<name> | <page> | livesites", the platform's "<item> | <tab> | <app>" of owner 2026-11-17, `editorTabTitle`, with the page in the tab's place since a site is one tab and its pages are its structure; "<name> | Preview | livesites" while previewing; "<name> | livesites" until a page is known), following renames and page switches: its own, a collaborator's, an agent's, and one made at the index (the Explorer page, a row in the Explorer panel, a copy renamed before it was opened), which the index tells the app so the room renames it and every open editor hears it (Work Tracker 1567), so the tab and the Explorer always read the same name, before and after a reload. Until the load names it, the tab reads "Loading | livesites" (owner 2026-11-30, `editorTabTitle`'s `loading`), never the Untitled name a new item wears, so an item still on its way never looks like one that lost its name; a warm open names it from its last seen copy at once, so a known name never gives way to Loading, and an item that really has no name still shows its Untitled one once loaded. A status screen in its place names the screen instead, in Title Case: **Design Not Found**, **Page Not Found**, **Link Not Valid**, **No Longer Shared With You**, **Design Archived**, **Design Deleted**, **Couldn’t Load Design**, **Password Required** ("Design Not Found | livesites"), so a missing site's tab never reads as an empty one (`useBrowserTabTitle`'s `status`, held by the editor page's status shell). A load that ends on a status screen pins no tab on the address: the `#t=<tab>` pin waits for a tab whose content has loaded (`useTabEntryEffects`), so the placeholder tab's id never lands on the address of an item that never opened.

### A failed load is not a missing site

NotFound means "this site doesn't exist, or isn't yours". A load that FAILS (network down, 5xx, share link
unresolvable) means nothing of the sort, so the two are kept apart: only a clean 404 reaches NotFound, and a thrown
request raises `loadError`, which renders `../packages/workbench/src/components/chrome/ApiErrorPage.tsx` instead.
That card leads with **Retry** (a reload). The same card serves the failed create on `/new`, with one exception: a
create refused for its **placement** (below) will not clear on a retry, so the card says why and offers **Choose
another place** instead. On `/new`, **Retry** re-runs the same create under the same site and tab ids it first
tried: a create that reached the server but whose answer was lost is then taken as the re-commit of an id the
caller already owns, never a second site. The same holds one step earlier: the index makes the item before the api
makes its content, so when the content's create is what failed, the Retry finds the
item already there (`409 item_exists`). `apiCreateSite` makes the item through
`createOrResumeItem` (`@liveworkspace/index-client`, [One Explorer: contracts](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "A create that
resumes"), which then asks for the item's grant and, when it is an edit grant (the caller's own item), carries
the create on with it, so the Retry opens the new site; any other answer fails as before (Work Tracker #397).

The distinction is made at every call site that can fail this way (the site load and the share-link resolve in
`useIdentityBootstrap`, and the create in `/new`) rather than in one place, so it is worth knowing about when
adding another.

## Navigation flows

- **Owner creates a site:** New Site (the Explorer, the NotFound card, a public page's CTA) navigates to
  `/new`, which shows the opening screen at its "Creating your site" stage, makes the site where new sites
  go by default, and hands it to the editor in place. The empty tab opens on its start, where the Pages templates
  are ([Template start](start-diagramming.md)).
- **Owner opens a site:** an Explorer row opens `/site/<id>`; the create never loads.
- **Visitor follows a share link:** `/site/shared?s=<code>` hydrates the editor's share branch; the visitor's
  name card (`IdentityPrompt`) is the editor's, opening from the name tray's **Change Name** only: a visitor's name is defaulted, not asked, and the tray (`NameTray`, while `identityTrayOpen`) says which name they show under, with Change Name and Keep It ([From new to first edit](../../../../liveworkspace/docs/specs/011-workbench/first-edit.md) "A visitor's name"). It is the editor's since it is about the visitor's
  session, not about creating a site. It says others will see the name on the visitor's cursor and comments; a
  Viewer, who never comments, is told only its cursor. Its name field takes at most `MAX_PARTICIPANT_NAME_LEN` (120)
  characters, the participant route's own cap, so a typed name is always one the route saves.
- The name card is a modal over the canvas and nothing more: the layout stays as it is while it shows and after
  Join or Cancel, so the header's Share or Make a Copy, the tab bar and the canvas's floating chrome stay up (Work
  Tracker 1522). Its state (`anyWelcomeOpen`) only holds the tours while it is open.
- **A tab with no site:** an Editor, a share link's visitor with Edit included, is offered Start a Site first, over
  the name tray, and puts it away (Cancel) before anything else on the tab.
- **Empty tab:** an Editor sees the template start in the middle of the canvas
  ([Template start](start-diagramming.md)); a Participant or Viewer sees the empty-canvas card instead, since the start is
  never offered to a read-only session (`templateStartMode`; `useEmptyCardShown`, [From new to first edit](../../../../liveworkspace/docs/specs/011-workbench/first-edit.md) "The empty-canvas card"): a Viewer reads that the owner can build it out, a Participant that they can add a sticky, text or an image from the Palette.

## `/new` state

The route owns:

- The participant-identity bootstrap (the guest token under `livesites:v2:guest-token`, `apiLoadSelf` /
  `apiSaveSelf`) and the "name confirmed" flag (`livesites:v2:name-confirmed`).
- The create: mint the site and tab ids, write the site with its tab(s), and hand off to the editor.

A back/forward-cache restore of `/new` never re-creates: `/new` creates as it mounts, so a restore backs out to the
page that opened it (`history.back()` when the browser came from another page of this site, else the home page),
logging `[new] restored, back out <target>` (`../packages/workbench/src/hooks/ui/useBackOutOnRestore.ts`).

## What `/new` makes

- **Which site:** a site template's id in `?template=<id>` (`newSiteSiteTemplate`, [Site templates](../030-site/section-library.md#site-templates)) makes one tab already holding that site, built by `buildSiteFromTemplate` as Start a Site's From a Template builds it, the site named after the site ("Harbour & Hearth"), so it opens on the site with no Start a Site; a template kind of the fork's in `?template=<kind>` makes the site it
  maps to the same way, or the Blank Site for a blank kind ([The fork's template kinds](../030-site/section-library.md#the-forks-template-kinds)),
  so no `/new` link makes a wireframe tab; the Blank Site for `?blank=1` (Start
  Blank below). A tab made holding a site is named after it, as the kits' template door names its tab
  (`siteStartName`, `apps/api/src/routes/internal-template.ts`): the template's site's name ("Harbour & Hearth"), or
  the Blank Site's, which is the site's name, never "Tab 1"; else one tab with an empty wireframe page and no site yet, which an Editor opens on **Start a Site**
  ([Site editor](../004-interface-design/site-editor.md) "The chrome"); its Cancel makes the Blank Site there, so the
  wireframe page is never left on screen (`newSiteContent`). An unknown template kind is ignored rather than guessed, so a stale link makes a
  design, not a 404; a retired kind opens its replacement (`templateKindOf`). `blank` wins when both are present.
- **Stored** where [Save Locations → The default depends on who is creating](../006-site/save-locations.md#the-default-depends-on-who-is-creating)
  says: Offline for a guest, livesites for a signed-in person. Decided at commit by `resolveSaveLocation`
  (`app/new/useNewSiteLocation.ts`): a guest never waits, a browser that looks signed in waits for identity, so a
  signed-in person is never handed a site kept Offline. A guest's Offline site is created without
  waiting for identity at all (`offlineCreateSite`, [Offline Mode → Instant
  open](../006-site/offline-mode.md#instant-open)). A placement param (`folder` / `team`) names a server place, so
  it makes the create a cloud one whoever is creating.
- **Filed** in the `/new?folder=` / `?team=` context when there is one (an explicit placement); otherwise the create
  carries no placement and liveworkspace's index files it in the person's
  [default folder](../013-workspace/default-folders.md) for its intent, else the root of their
  [own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md).
- **`/new?offline=<folderId>`** (`root` for Offline's root; the Explorer's New in Offline,
  liveworkspace/docs/specs/004-index/one-explorer.md "New in Offline") keeps the new site **Offline** whoever is
  creating, and once it is made files it in that local folder of Offline (`moveThisBrowserItem`; a folder gone by then
  leaves it at Offline's root). Read by `readThisBrowserNew` (@liveworkspace/explorer/this-browser); `?folder=` and
  `?team=` are ignored beside it.
- **Named** after its template (`untitledNameForTemplate`); it is renamed in the editor.
- **Themed** Default (`NEW_SITE_THEME_ID`, `brand`): the Tab Style dialog changes it later. `/new` shows no themes.
- People change where sites go in **Settings › Explorer › Default Folders**, and move a site between livesites
  and this browser afterwards ([Offline Mode](../006-site/offline-mode.md)).

Every answer a creation step could ask (name, store, folder, theme) has a later, better home, so `/new` asks none.

## Start Blank

**Start Blank** is the name of the `?blank=1` link (Explorer Home's first-run blanks) and of the public sites'
`/new?start=blank` ([Marketing site](../019-marketing/marketing-site.md#start-blank)). Both make a site whose first tab
already holds the Blank Site, the one Start a Site's **Blank Site** makes (one empty Home page, a header and a footer,
in the default theme; `newSiteContent`'s `blankSite`), with its start closed (`newSiteStartsBlank`,
`closeStartForBlank`), so whoever asked for a blank opens on an empty site and is not shown templates or Start a Site
([Site editor](../004-interface-design/site-editor.md)).

- The placement context params compose with it (`/new?blank=1&folder=<id>`, `/new?blank=1&team=<id>`), so a caller
  can Start Blank straight into a folder or team.
- No tour is queued on this path or any other.

### The other parameters

- **`/new?template=<id>`** with a site template's id (`bakery`, `event`) makes that site: the URL the marketing
  site's Use this template, hero and feature pages link to ([Marketing site](../019-marketing/marketing-site.md)). It
  fires `UI / Used / TemplateLink` and `Template / Used / SiteTemplate`, as Start a Site's From a Template does.
  `?blank=1` and `?start=blank` still win over it.
- **`/new?template=<kind>`** with one of the fork's template kinds (`wireframe-website`, `blank-wireframe-browser`)
  makes the site template it maps to, named after that site, or the Blank Site with its start closed for a blank kind
  ([The fork's template kinds](../030-site/section-library.md#the-forks-template-kinds)). The workspace frame's New
  design in place reads it the same way (`createInPlaceOf`).
- **`/new?q=<words>`** (trimmed, at most 60 characters, `SEARCH_PRESET_MAX`) is handed to the new site's start as
  its search ([Template start](start-diagramming.md) "Search handed over"). An empty `q` is ignored.
- **`/new?via=<Surface>.<Slot>`**: the landing funnel's source ([Landing funnel](../019-marketing/landing-funnel.md)),
  added by a public page's CTA and combinable with every param above. `useCtaAttribution` reads it once, sends
  `Cta / Opened / <source>`, and strips it from the address bar with `history.replaceState` (keeping the other
  params), so a reload or Back can't count the arrival twice. The create then sends `Cta / Created / <source>`,
  once. An unknown source is stripped and ignored.
- **`?mode=`** is not read: there is one mode.

### In-place handoff to the editor

Every create from `/new` opens the editor **without a page load**. Once the site is persisted and placed, the page
rewrites the address bar to `/site/<id>` with `history.replaceState` and renders the editor component
(`EditorPage`, the same component `/site/<id>` and the not-found slot render) in its own place. The editor reads
the id from `window.location.pathname` on mount, so it cannot tell the difference from a direct visit.

- **Why:** a hard navigation would pay for a second full page load (the editor's design, a second sign-in settle, a
  second identity round trip, a second loading screen). The in-place swap keeps one signed-in session, one site
  and one continuous opening screen.
- **The editor code is fetched ahead.** `/new` starts loading the editor's chunk as soon as it mounts, so the chunk
  downloads in parallel with identity and the create request. If it is not ready at handoff, the opening screen
  holds at the "Opening your site" stage until it is.
- **The opening screen is the editor's outermost Suspense fallback, so no lazy piece inside the editor may suspend
  up to it.** Every `next/dynamic` import in the live app passes `ssr: false` (or a `loading` component), which gives
  it a boundary of its own; `lib/dynamic-has-boundary.test.ts` guards it.
- **`replaceState`, not `pushState`:** `/new` is a one-shot creator, so the editor URL takes its history entry.
  Reload and Back behave exactly as they do after a direct `/site/<id>` visit.
- **Nothing crosses the handoff but the URL and `sessionStorage`** (the start's handed search, `handStartQuery`, and
  the template-pick note, `handTemplatePick`).
- A failed create never hands off: the error card shows instead.

### The opening screen

One screen covers the whole wait from the click to the editor: `/new`'s creating stage and the editor's own load
(`SiteLoading`) render the same full-screen component, so the handoff never visibly changes screens. Its label
moves from **"Creating your site"** (detail line "Setting up a fresh canvas") to **"Opening your site"**
("Getting everything in place"); everything else stays put.

- **Surface:** headerless and full height, on the canvas colour (`slate-50` / `slate-950`) with the editor's dot grid
  faded out towards the edges and two slowly drifting, blurred brand-tinted glows behind the centre. Dark-aware like
  every screen ([Live app](live-app.md)).
- **Centrepiece:** the shared `SiteBuildAnimation` (`@livesites/ui`): on an artboard the collaborator cursor
  labelled "You" draws a mark with the pen, its anchors and handles showing; the path closes and fills, a cut-out
  lands, the cursor scales it by a corner with smart guides and picks a new colour from the swatches, then a sparkle
  and the loop restarts.
- **Continuity:** the loop's phase is measured from the first time the animation mounts in the page, so a remount
  (the creating stage giving way to the editor's load) continues the drawing where it was.
- **Progress:** the label sits under the animation with a slim indeterminate bar (the shared `LoadingSweep`) below
  it. After 10 seconds in the editor's load the screen adds "This is taking longer than usual." with a Refresh
  button. Past that, the load's watchdog takes over: one self-healing reload, then the load-error screen with its
  recovery card ([Load recovery](load-recovery.md)).
- **Reduced motion:** the drawing sits finished; the cursor, pulses, glows and bar are still.
- `SiteBuildAnimation` is a bare illustration (no surface of its own), so a card can compose it inside its own.

### Placement rides the create

The URL's placement context travels in the create body as `{ teamId?, folderId? }`, with the new site's creation
`intent` (`creationIntentOf`), and the index files the site in the same write
([Folders → Placement on create](../013-workspace/folders.md#placement-on-create)). There is no follow-up placement
request, so a site asked for in a team can never be left personal by a request that failed quietly. With no place
chosen, the index files it in the person's [default folder](../013-workspace/default-folders.md) for its intent. A
blank is filed by its intent; the template picked later on its start may then move it to that template's default
([Default folders](../013-workspace/default-folders.md) "A template picked after creation").

- **A refused placement** shows the error card (`app/new/create-failure.ts`) with copy for the reason, eyebrow
  "Placement refused", title "Couldn't file the site there", and one action, **Choose another place**, which reopens
  `/new` without the placement params (`choosePlacementAgainUrl`), so the next create goes where new sites go by
  default:
  - `team_forbidden`: "You're not a member of that team, so the site can't be filed in its library."
  - `folder_not_found`: "That folder no longer exists, or isn't yours."
  - `folder_scope_mismatch`: "That folder belongs to a different space from the one you chose."
  - `placement_invalid`: "That isn't a place a site can be filed."
- **Any other failure** keeps the connection copy and **Try again**.

### Telemetry

A successful create sends `Document / Created / Cloud|Offline`, `Theme / Changed / <theme>`, `Template / Used /
<kind>` when a template was named, `Cta / Created / <source>` after a CTA arrival, and `Team / Added / Design` once a
create into a team has succeeded, never on a refused one ([Telemetry](../017-telemetry/telemetry.md)).

## Tests

- `/new` → the opening screen, then the editor on `/site/<id>`, on its start.
- `/site/<id>` (existing) → the editor hydrates.
- `/site/shared?s=<code>` (visitor) → the editor and the name prompt.
- An unknown address → Page Not Found, no API call; a missing site → Design Not Found.
- `/new` → created at once, Offline for a guest, filed in the signed-in person's default folder for it.
- `/new?blank=1` → a site on the Blank Site, its start closed; `/new?blank=1&folder=<id>` files it into that folder.
- `/new?template=not-a-kind` → a site that opens on its start.
- `/new?template=bakery` → a site named Harbour & Hearth holding the bakery site, Start a Site not shown.
- `/new?template=wireframe-website` → a site named Shiftwell holding the saas site; `/new?template=blank-wireframe-phone`
  → the Blank Site, its start closed. Neither shows a wireframe page.
- `/new?q=logo` → the new site's start opens with its search reading "logo".
- A refused placement → the Placement refused card; Choose another place → `/new` without the placement.
