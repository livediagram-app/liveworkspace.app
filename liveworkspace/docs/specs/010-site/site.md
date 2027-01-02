# liveworkspace.app

liveworkspace.app is one static website. Every page is in it: the front door that says what
liveworkspace is and sends people on to the app that fits their work, the public telemetry
dashboard, and the sign-in, registration and consent pages every app sends people to. The apps
(livediagram.app, liveplanner.app, livedocuments.app, livedesign.app, livehuddle.app, liveknowledge.app, livesites.app) each keep their own marketing site for the
detail.

```
apps/site          the website (a Next static export, Cloudflare static assets)
apps/accounts      the accounts API, /api/auth/* and /api/account/* (accounts.md)
apps/index         the index, /api/index/* (the Explorer's lists)
apps/media         media, /api/media/* and /api/previews/* (previews.md)
apps/telemetry     the telemetry API, /api/telemetry/* (telemetry.md)
apps/community     the Community API, /api/community/* (community.md)
apps/status        the hourly status checks and their history, /api/status* (status.md)
apps/drive         Google Drive sync for every app, /api/drive* (drive.md)
apps/export        Download Your Data, behind accounts only: no route of its own (003-accounts/data-export.md)
apps/redirect      the bare liveworkspace.app's page loads, one 301 to www. ("Hosting")
```

The APIs are Workers on more specific routes of the same origin, so the pages call them as
`/api/auth/…`, `/api/index/…` and so on, with no cross-site requests.

## Who it's for

- Someone who heard of "liveworkspace" and wants to know what it is.
- Someone on one app who wants to know what the others are (every app's logo links here,
  [site-switcher.md](site-switcher.md)).
- Someone signing in to an app, or reading the telemetry dashboard, who wants the bigger picture.

## The pages

### The header

Every page has the same header: the liveworkspace wordmark, with the site switcher on hover
(the current site highlighted), two menus and the account control (owner, 2026-11-22: the bar had grown cluttered).

- **Product**: Our Apps (`/#apps`), Organisations (`/organisations`, "Every team, run in one place"), Pricing (with
  Pro on), Comparison (`/compare`), Community (`/community`, every app's posts) and Blog (`/blog`, "Guides you can use
  today", [The Blog](#the-blog-blog)).
- **Support**: Help (`/help`, the help centre's All Apps view), Build with AI (`/ai`), Build with CLI (`/cli`),
  Web Extension (`/extension`), Status (`/status`), Telemetry (`/telemetry`) and GitHub Repository (the public
  repository, "Our open source code"; owner, 2026-12-06). The three ways to reach every app from outside its tab sit
  together, in this order (owner, 2026-12-07).
- **Sign In, or the account menu**, stays on the bar, never inside a menu.

Until the visitor has chosen, the header draws the **cookie choice** (Work Tracker 1946): a small card floating in the
bottom-left corner, out of the page's flow, with Accept and Decline the same size side by side, asking before the first-touch cookie
and the last-active-day stamp are kept ([telemetry.md "Consent first"](../008-telemetry/telemetry.md#where-sign-ups-come-from)).
Its visibility is set before the first paint, and it moves nothing on the page. For someone signed in it waits for the
account's events setting: off, it is never shown and nothing is kept. Pages without this header (the Explorer, the
workbench) never show it and keep nothing until the choice is made. Settings › Privacy carries the choice too
(Cookie Choice, Accept or Decline in place).

Each menu opens on click, Enter, Space or Down Arrow (the shared menu button), its rows an icon, a name and a
one-line hint, as the account menu's are; a row for the page you are on is marked as current. Only the two buttons
load with the page: the open menu's code is fetched as a pointer or focus reaches a button. Both menus show at every width (owner, 2026-12-06), closer together on a phone, and under 340px each is its name
alone, without its chevron, so the bar's row keeps its 16px edge (Work Tracker 1786). On a phone an open menu spans the
screen under the bar so it never runs off the edge; wider, a menu hangs from its button's right edge, as both stand at
the bar's right. The Explorer's header carries the same two menus when it is
liveworkspace's own, in no app ([The Explorer](#the-explorer-explorer), The header). The
Appearance toggle is never in the header: it is on the rail. The sign-in pages served under an app's own
address wear that app's logo in place of the wordmark, linking to the app's home, with that app highlighted in the
switcher (`HeaderLogo`), so the person stays in the app they came from; the page's first render, before it knows its
address, is liveworkspace's.

### The rail

As on the apps' sites, a rail is pinned to the page's right edge (`components/SiteRail.tsx`). On the
home page it starts with a **Share** card: X, LinkedIn, Facebook, WhatsApp and Email, as plain
share-intent links with no SDKs or tracking, and Copy link, all for `https://www.liveworkspace.app`.
Under it, on every page, is the **Appearance** card (Light, Dark, System, as on the apps' sites; the
boot script applies the choice before paint, the address's app's choice on an app's address, see [Behaviour](#behaviour)). The content runs `max-w-7xl` (1280px), so the rail
shows from 1400px, where there is a gutter for it. Below that it is left out: the address is
shareable as it is, and the device's own setting applies through System.

- **Signed out**: the same control, as **Guest**: a neutral disc with a person glyph (not a presence colour, so it
  never passes for someone), the word "Guest" (hidden on a phone) and the chevron, opening "Guest" over "Not signed
  in", then **Sign in**, the menu's primary, which opens `/sign-in` with the page to come back to
  (`?return=/telemetry`, say), and **Create Account** (`/sign-up`, with the same `?return=`). Once signed in, the
  page goes back there. Only a path on this site is followed, so the link can't send anyone elsewhere. A guest has
  no settings on liveworkspace.app (see the Explorer's bottom bar), so the menu here offers none.
- **Signed in**: an avatar of the account's Google picture where it has one ([accounts.md](../003-accounts/accounts.md#profile-pictures): `user.image` from `/get-session`, an app's `<prefix>account_picture` cookie), over its initials, which show whenever there is no picture or it fails to load (always two letters: the first
  letters of the first and last names (the full name, where the account has one), else a single name's first two, on a disc of the account's presence colour, set in Settings › Profile:
  a palette colour in its deep shade, a custom one as it is when white reads on it at AA and otherwise
  mixed with black until it does (`color-mix(in oklab, <colour> 55%, black)`, which always does). With
  none (Automatic), the deep shade of a presence colour picked from the name, so the same person has the
  same colour in every app. The colour comes with the session (`user.color` from `/get-session`; an
  app's `<prefix>account_colour` cookie, [accounts.md](../003-accounts/accounts.md#an-apps-signed-in-cookies)), and a
  new pick in Settings › Profile repaints this header at once) and its first
  name (or full name, or email; the name hides on a phone), opening a menu
  (`components/AccountControl.tsx`): the name again over "Your account", **Explorer** (this site's own
  `/explorer`, every app's work at once, [The Explorer](#the-explorer-explorer)), **Settings**, which opens the
  Settings panel ([below](#settings)) in place over whatever page this is, without leaving it, and **Sign Out**
  (its hint under it: "Every app in this browser"), which ends the liveworkspace session here and with it every
  app's session in this browser ([accounts.md](../003-accounts/accounts.md#signing-out)). API tokens are a category
  of the panel, not a menu item.

The site is static, so the control asks the accounts API (`GET /api/auth/get-session`, on this
origin, with the session cookie) once the page is up. Until it hears, the control's place holds its skeleton
([The account control while it loads](#the-account-control-while-it-loads)), so the bar doesn't jump. The sign-in pages leave it out: they are the sign-in.
No answer (offline, or the accounts service failing) is not a "no": it asks again after 1 and 4 seconds, still
waiting, before it shows Sign in, and once more when the connection or the reader comes back to the page.

The menu is one component, `AccountMenu` in `@liveworkspace/account-menu` (`packages/account-menu`), signed in or
as Guest (its `guest` prop: where Sign in and Create account go, and Settings where a guest has some), and
every place that shows the account control uses it: this header, the Explorer on an app's address
(`components/explorer/AppAccountControl.tsx`), and each app's marketing header (its `SiteHeader`, through the
package's `AppAccountMenu`). Each passes in its own UI package's menu hooks (`useMenuButton`, `useMenu`,
`useClickOutside`), so the keyboard and focus behaviour is the one every app's menus have, and says what
Settings and Sign out do. **Settings never leaves the address the person is on**: signed in or as a guest, it is a
button (`onOpenSettings`, with `onPrepareSettings` fetching the panel's code when the pointer or focus reaches it)
wherever the surface has the panel: this site's header (its own lazily loaded panel), and the Explorer, here and on
an app's address (the Explorer's panel). A surface with no panel of its own, an app's marketing page, links instead
to that app's own Explorer on the same address with the panel open (`/explorer?settings=all`, `settingsHref`). Signed in, the
menu's first item is **Explorer** everywhere (Work Tracker 1877): this header, the Explorer, every app's marketing
pages and, in the editors' own account menu (`AuthControls` in `@liveworkspace/workbench`), every editor, with the
same label and four-tile icon (`ExplorerIcon`). It goes to the one Explorer on liveworkspace.app
(`explorerHrefHere()`: `/explorer` on liveworkspace.app itself, else `explorerUrl(<app>)` from
`@liveworkspace/sites` on the matching liveworkspace origin, so it opens with that app's logo), never through the
app's own `/explorer` redirect; `explorerHref` overrides it. **A guest's menu has the same Explorer item** (Work Tracker 2199, owner, 2027-01-01: "Guests should see the Explorer in
the account dropdowns"): the same label, hint, icon and address on each surface, since a guest has a space of their own
and the Explorer opens it without asking them to sign in, on its empty state when they have made nothing. Sign In stays
first and filled, then Create Account, then a hairline, then Explorer and, where the surface has it, Settings. It is a
plain link: opening the menu asks nothing and makes no guest; the Explorer itself does, as it loads. In the editors
**Sign In** stays a link of its own, one press away, and a small chevron beside it (named "Account menu") opens the
guest's menu: Sign In, Create Account, a hairline, Explorer. On a phone the editors' Apps drawer already has an Explorer
tile for everyone and its Sign In row. The control keeps its own colours, light and dark: custom properties its root sets
(`palette.ts`), read only by its classes, with no `dark:` class of its own. The dark variant weighs no more than a
plain class, so a page's own stylesheet loaded after the site's (the telemetry dashboard's, the Explorer's, the
Community's) could otherwise repaint it with a light class it emits again; this way the menu looks the same whatever
loads after it. In dark mode a hovered or keyboard-focused item is slate-700 at 60% on the slate-800 menu, under a
white name and a slate-400 hint; in light mode slate-100 on white, its hints darkened from slate-500 to slate-600 (`--account-hint-hover`) so their 12 px text keeps AA on the hover (6.9:1, where slate-500 was 4.35:1). On an app's own pages Sign out is the app's, and it signs out of every app in the browser just the same, through the accounts site's hop. A marketing page learns who is signed in from the app's readable cookies,
`<prefix>signed_in` and `<prefix>account` (the name), and makes no request for it
([accounts.md](../003-accounts/accounts.md#an-apps-signed-in-cookies)). There a guest's Sign in is the app's own
(`/api/auth/sign-in?return_to=<the page>`) and Create account the same with `&screen=sign-up`, and the Guest button
is a stand-in from the package's light entry (`DeferredAccountMenu` in `@liveworkspace/account-menu/placeholder`):
the menu's code is fetched only when the pointer or focus reaches it, and a press made before it arrives opens the
menu once it has, so a visitor who never touches it costs no request. A press always opens it, however the code's
arrival falls: a click, tap or Enter before it, and a press whose pointer went down before it landed and comes up
after (the stand-in stays until the press ends, so the press lands on one button). The menu opens on arriving only
once, however often its arrival is run (React's development checks run it twice). Until hydration the static HTML holds the
control's skeleton (`AccountMenuPlaceholder`, below), so neither the Guest button nor a signed-in name moves the bar
when it arrives.

#### The account control while it loads

Work Tracker 1957 (owner, 2026-12-18: "atm its jarring, nothing there and suddenly it adjusts the layout when it
loads"). Every account control in a top-right corner keeps one size whoever is here, and shows a skeleton of that
size until it knows:

- **One width, signed in, as a guest or signed out.** The control's box always keeps room for a name of a fixed
  width: 4rem in `AccountMenu` (14px type, between the 28px avatar and the chevron). An unseen copy of the trigger with
  that room (`AccountReserve`, its sizer) shares one grid cell with the real control, so the box is the sizer's width
  in every state. The control sits at the box's right edge and is as wide as its name, up to that room (a longer
  name is cut with an ellipsis): the name sits right against its chevron or glyph, and the spare room of a short one
  ("Guest", "Sign In") falls outside the control, on its left, never as a gap inside it. Where the name hides (below
  `sm`, a host header's narrow screen, a phone's or a compact corner card), it hides from the room too, in every
  state. The full name is the menu's first line.
- **Except in the editors, where it hugs its name** (Work Tracker 1990, Thomas 2026-12-19: "why is there a big empty
  gap between share and sign in?"). The editors' `AuthControls` keeps no sizer: loaded, Sign In or the account is as
  wide as its name (up to 3rem, 12px type in the corner card and 10px in the bar over a loading page, cut past it), so it stands at the corner card's own gap from Share in every
  state. A guest's menu chevron tucks into Sign In's own right padding, adding 20px (36px on a touch screen, where it is
  as wide as the card's other buttons). Only its skeleton holds the full room while the session loads, so the corner
  never starts empty and settles by a few pixels with a mouse.
- **The skeleton** is the avatar's disc and a bar for the name (with the chevron on the sites, in the pending
  colour), at the same right edge: `AccountMenuPlaceholder`
  (`@liveworkspace/account-menu/placeholder`) on this site, the Explorer and every app's marketing header, and
  `AuthControls` itself in every editor while the session has not settled (`authLoaded` false), in the corner card and
  in the bar over a loading page. Slate-200 in light and slate-700 to 800 in dark, it pulses gently only where motion
  is allowed (`motion-safe:animate-pulse`); under reduced motion it holds still.
- **One busy state for a screen reader**: the skeleton is a `role="status"` named "Loading account" with
  `aria-busy`, never an empty or unnamed button; the real control replaces it.

### The front door (`/`)

The glue between the apps: what liveworkspace is, each app in its own colours, how a piece of work
moves between them, and the one account that joins them.

1. **Hero** (Thomas picked Option 1, "Quiet Orbit", of the hero's redesign review): "Everything your team makes,
   live in one workspace", then one sentence, never a paragraph naming the apps: "Every app on one free account,
   all real-time. Every link opens straight into the work, with your team and your AI agents already in it."
   (owner, 2026-12-29: it never counts the apps, so a new app needs no copy change). No badge above the headline. Two calls to action: **Create your free account** (`/sign-up`, back
   here after) and **Explore the apps**; signed in, the same two places show **Open Explorer** (primary, `/explorer`) and
   **Our Apps** (secondary, `#apps`) instead, in boxes of the same size and position (a fixed width from `sm`, full
   width on a phone), so nothing moves when the session resolves. Under them, one row: three ticked promises
   (Open source, No trackers or ads, No sign-up needed (Free to start, signed in); the last holds both wordings, each
   with its tick, in one grid cell, the other unseen, so it keeps the wider one's room in every state and the row never
   rewraps or slides when the session resolves; last, its spare room falls at the row's end, and its words sit against
   their tick, centred on a phone (`components/landing/HeroPromises.tsx`; the swap pulled the tour link up a line and
   the hero's text with it, a CLS of 0.066 signed in, Work Tracker 1964) and, on the same row, **the
   tour** ([tours](../006-media/tours.md)): a quiet link with a play disc, "See it in five minutes", that leads down
   to the **tour band**, the first thing after the hero (`components/landing/TourBand.tsx`, the shared
   `TourTrigger` and `TourPoster`): in the page's theme (Work Tracker 1688), switching with it: in light a slate-50
   band, the light poster (`public/tour-poster-light.webp`) on a hairline ring and a soft shadow, a dark play disc,
   and the chapters as white chips; in dark the slate-950 band and the dark poster (`public/tour-poster.webp`). The
   poster is large on the left, and beside it "See liveworkspace in five minutes", a line and the chapters in two
   columns, each opening the tour at its start; under them, across the band, the tour in words (the transcript,
   closed: [tours](../006-media/tours.md) "Transcripts and captions"). Beside the words (under them below `lg`), **the
   orbit** (`components/landing/HubArt.tsx`): the platform's prism in a disc at the centre, always doing what the
   header logo does under the pointer (Work Tracker 2050, Thomas: "always be doing the hover effect it does when I
   hover over the logo in the header, where it opens and spins"): open, turning at 60 degrees a second, by the same
   code (`BrandMark`'s `loop` in `@liveworkspace/brand`). It turns only while the orbit is on the screen and the tab
   is shown, settling home when either ends; reduced motion holds it at rest. Its frames rewrite only the prism's own
   paths, inside a disc that is its own layer with layout and paint contained, so nothing else on the page lays out or
   repaints for it. Round it
   are the apps of **one category at a time** (Work Tracker 2202, owner: "when we have lots and lots of sites, I think it
   just becomes really confusing"): Work, Knowledge or People, as
   [the one list](site-switcher.md#the-list) groups them, chosen by a pill of tabs under the orbit. Each app is a tile on
   the outer ring with its prism, its name under it ("live" in its colour), a glow of its colour behind it, a dashed line
   flowing from it to the centre, and what it makes ("Boards · sheets · forms") shown on hover or focus; each is a link
   to its site that lifts and rings in its accent on hover. They are spaced evenly round the ring, level from side to
   side: three stand upper left, upper right and at the bottom, four in the corners, five with two at the top and one at
   the bottom; two stand lower left and upper right, and one upper right (`ringPoint`). A line that would cross an app's name stops just under it (`lineLength`).
   **It moves on by itself** every 4.5 seconds and round again, until someone picks a tab, which stops it for the
   visit. It also waits while the pointer is over it, while focus is in it, while the tab is hidden and while it is off
   the screen, and never moves with reduced motion. A quiet pause button beside the tabs, there while it moves by
   itself, holds all of its movement (the tabs, the lines, the prism, the cursor), and starts it again. The tiles come in
   with a short fade and settle. The tabs are a tab list: Left, Right, Home and End move along it. **Every app's link is
   in the page's HTML** whichever tab shows, and with no script the first category shows; the unseen ones are `inert`, so
   nothing hidden takes focus. The orbit's box never changes size, so moving on shifts nothing. One person is at work
   in it as a cursor (Ada, near the top); no cards, no characters, nothing held. **Phones**
   (below `sm`): the hero is centred, the calls to action stacked at the full width, and the orbit stays, smaller,
   under the promises, its names smaller, with no cursor and no hover labels, the tabs under it; it is the phone's list of the apps.
   The orbit carries no tour. **Height** (Work Tracker 1669, Thomas: the quieter hero "doesn't need to be quite as
   tall", still spacious, with "at least part of the next section" on the screen): from `sm` it fills the first
   screen under the 64px header less a 9rem peek (`--hero-tall-peek`), so the tour band shows below it at 1280x720,
   1440x900 and 1920x1080; capped at 40rem (`--hero-tall-cap`; Work Tracker 1827, Thomas: "slightly less tall so it
   doesn't leave too much empty space", the shared 72rem cap left a desktop's hero mostly empty bands, 172px above
   and below the words at 1920x1080 and 312px at 2560x1440) and never shorter than its content, the words and the
   prism centred in it with at most a few rem over the padding on any screen
   (the products' shared `hero-tall` stylesheet from `@liveworkspace/marketing-site`, the header's height handed over
   as `--hero-tall-header`). From `lg` the orbit is 440px wide on a tall screen and shrinks with a short one (the
   screen's height less 21.5rem, never under 320px), which leaves the tabs their room, so a laptop's hero ends above the fold; the padding round the
   words is 2.5rem above and 3rem below there. A phone keeps its content's height, with a little less padding and a
   smaller gap between the words and the orbit. **Paint:** the
   soft glow of each app's colour behind the prism is a radial gradient that fades out on its own, never a CSS
   `filter` blur, and nothing over the art (the app tiles and the calls to action) uses `backdrop-filter`;
   the tiles are near-opaque instead. What moves is opacity and transform alone: each app's line is a strip of dashes slid
   along inside its own clipped box, never an animated stroke, which repaints the art on every frame. A large blur repainted in tiles, and backdrop layers sampling it, re-rasterise
   when iPad Safari repaints under a touch (a long press, a press-and-drag scroll, a link's lift), and the colours
   broke there. A gradient paints the same in every layer. The legal pages' title glows follow the same rule, and
   `hero-paint-guard.test.ts` holds both.
2. **The apps** (`#apps`): one section per app in `@liveworkspace/sites`, in that order, each with
   its own logo, a tagline, its summary, three things it does, **the app's tour**, and a button in its deep accent
   naming the work: **Start Diagramming**, **Start Planning**, **Start Writing**, **Start Designing**, **Start
   Huddling**, **Start a Knowledgebase**, **Start a Site**. The tour shows every app
   really working (Thomas: "I want the illustrations in the Our Apps bit on liveworkspace to show the videos
   instead of the illustrations"). It is the app's own tour ([tours](../006-media/tours.md) "On liveworkspace.app's
   apps", `components/landing/AppTour.tsx`): a muted preview of the cut that plays inline while its section is on
   screen and pauses off it (never with reduced motion, which keeps the poster), in a 16:9 box rounded and ringed as
   the tour band's poster, on the app's poster; a "Watch the tour" pill with a play disc and the length, laid over it
   as the shared `TourTrigger`, opens the shared player with sound and chapters; a small Pause button stops the
   preview. Under it the tour in words (the shared `TourTranscript`, closed) and its `VideoObject`, so each app's
   section names its tour, its length, its chapters and its words in the page's HTML and in its Markdown for agents.
   To assistive tech and AI tools the preview is a figure whose caption is a line on what the tour shows (the
   `label` in `Apps.tsx`). From `lg` the tour takes the wider column, alternating sides from app to app; below `lg`
   it sits between the summary and the three things it does, its box reserved so nothing shifts.
   An app with no tour yet (livesites and livemanage, until their own are cut) shows its scene in the same place, a figure drawn as the
   front door's browser windows are (`components/landing/SiteScene.tsx`, through `SCENES` in `Apps.tsx`): its editor
   with one site's home page at Desktop 1280 and Phone 390 (Harbour & Hearth, the bakery the livesites marketing site
   builds too, down to its order band), a heading selected and a collaborator's cursor, every word
   drawn rather than written and the window named once for assistive tech. livemanage's is the Timeline its own landing
   page draws (`@livemanage/ui/scene/timeline`). Neither has a video, transcript or
   `VideoObject`, and `apps-tours.test.tsx` holds these two to being the only apps waiting for a tour.
   Every logo is the app's own UI package `Brand`, with its hover
   shimmer, "live" in the app's deep shade on light and its own 400 on dark, which reads at AA on a dark card where its 500
   accent does not (`components/landing/AppLogo.tsx`). The three things are each app's headline features as it stands (livediagram's workshops, liveplanner's
   automations, livedesign's clickable wireframes, livehuddle's real-3D Spaces), so an app that gains one
   changes its card in the same change. The copy is
   `lib/apps.ts`; tests require it for every app and that white text on each deep accent passes
   WCAG AA. On a dark page, text in an app's colour (a link, a name, a card's call to action, here and on every
   page of the site) is its light shade, `light` in `@liveworkspace/sites` (its brand-400), which passes AA on every
   dark surface; the accent itself does not for each app (liveplanner's violet-500 is 4.1:1 on slate-900).
3. **How work moves between them** (`#together`, `Together` and its copy in `@liveworkspace/marketing-site`
   (`components/together/Together.tsx`, `lib/together.ts`), shared with every product's landing page):
   the suite story, the features that hand work from one app to another, between the apps and the promises. Eyebrow
   "Better together", heading "Work moves between the apps.", then "Each app hands its work to the next, so nothing is
   typed twice and nothing goes stale." Two kinds of card. A **handoff** card (Send to Plan, Send to Diagram, Diagrams
   and Plans, Live Data From a Plan, Embed File, Start a Call Here) moves work from one app into another, and shows
   it: a small drawing of the handoff itself in the apps' colours, light and dark (a sticky becoming a plan card that
   shows its status, shapes becoming cards, a page's words becoming a flow, a Sheet becoming a chart, a diagram live
   inside a document, a board with people on a call; `components/together/TogetherArt.tsx`, decorative, its card's
   words carry the meaning). Under the drawing, the route: the apps it joins as chips with their names in their own
   colours (where it starts, an arrow, where it lands; a two-way arrow for Diagrams and Plans; more than three apps
   read "Any app", and one where every app takes part alike reads "Every app"), then its name, one or two sentences,
   and a link that names it ("How Send to Plan works"). Handoff cards sit three across from `lg`, two from `sm` and
   one on a phone; when their count does not fill whole rows of three, the first is drawn twice as wide, and a last
   card left short of a row widens to fill it, so the grid never has a hole. The **suite** cards (Ask AI, Automations
   Across Apps, Start a Project), which every app has rather than handing work on, sit in one dark band under the
   grid, "Built into every app", each with an icon, its name, its words and its link. Each card's link goes to its
   help article on its canonical address (`canonicalArticleUrl` from `@liveworkspace/help-registry`, resolved at
   build, so no catalogue reaches the browser), or for Start a Project, to `/kits`:
   **Send to Plan** (a sticky, comment, paragraph or meeting action becomes a liveplanner card that links back and
   shows its status); **Send to Diagram** (words on a knowledgebase page drawn by AI as a livediagram diagram, previewed
   first); **Diagrams and Plans** (Make Plan Cards and View As Diagram); **Live Data From a Plan** (charts and tables in
   a diagram, document or design that follow a Sheet range, board counts or a Dashboard metric); **Embed File** (one
   item shown live inside another); **Start a Call Here** (a livehuddle call from any item, its summary to a
   knowledgebase and its actions to a plan); **Automations Across Apps** (the five steps in other apps); **Ask AI**
   (every app's Tools, and a knowledgebase's Ask reading its connected items); **Start a Project** (a kit, every file
   connected). Only what is on main is named; the unlisted liveworkspace MCP is not (021-mcp). A test
   (`lib/together.test.ts` in the package) holds every card's apps to the listed apps, its help link to an article in
   the catalogue for one of the apps it names, and its words free of Pro or prices. A feature that joins apps changes
   this list in the same change.
   Each product's landing page shows the same band after its story beats, before Privacy: eyebrow "Better together",
   heading "Works with your other apps", the lede "<app> hands its work to the other liveworkspace apps and takes
   theirs in.", then at most five handoff cards, those the product takes part in, picked in a fixed order (Send to
   Plan, Diagrams and Plans, Send to Diagram, Live Data From a Plan, Start a Call Here, Embed File), the product's own
   name standing in its chips for the list of apps it belongs to, and the band of the suite cards it has, which closes
   on a link, "See how every app works together", to this section. On a product's site Start a Project's link is
   this site's `/kits`, absolute.
4. **What every app shares** (`#what-you-get`, `components/landing/Promises.tsx`): "Different apps,
   the same promises", thirteen tiles that fill every row (18 cells over three columns, 16 over two), each with a small piece of the product drawn
   in the apps' colours (`components/landing/PromiseArt.tsx`) above its words and no icon: one
   account (the large tile, the sign-in box beside each app signed in, with Create your account, or, signed in,
   Open your Explorer);
   live by default (people in the work as each app shows them: a cursor on a canvas, a ring on a held card, a
   character in a Space; the words promise real-time collaboration, never a cursor in every app); share by link (the share box); one Explorer for
   everything (full width: the words beside a folder holding a Canvas, a Plan, a Document, a
   Design, a Space and a Knowledgebase, two by two); connected across apps (any diagram, plan, document, design, Space or knowledgebase as a tab in another app's work; a plan's tab bar holding connected files from the other apps, one open as a preview; two columns wide on a tablet); one Inbox; teams across every app; one key for scripts and AI (a token in a
   terminal, checked against every app's API by a script, since there is no liveworkspace CLI); a copy in your Google Drive (the liveworkspace folder in Drive, a file from each app, each synced); on your phone, too (an installed app's notification on a home screen of the apps); open about data (a public chart, linking `/telemetry`); yours to keep (a sign-in code
   and one close for every app); completely free. With Pro on (owner, 2026-11-22) that tile is **Free for
   everyone**: every app free to use, with generous limits, and Pro, optional, raising them, linking `/pricing`; its
   art drops "every feature" and "no paywall". The terms page's highlight and the site's description say the same.
5. **Closing call to action**: "One account. Every app. Always live." Signed out, it says "Or start your work as a
   guest without signing in at all." over **Create your free account** (`/sign-up`, back here after) and **Pick an
   app** (`#apps`). Signed in, nothing on the page asks the person to sign up: it says "You're signed in to every
   app. Pick up where you left off." over **Open Explorer** (`/explorer`) and **Pick an app**. Until the page knows
   (`useSession`), it shows the signed-out words, right for most visitors; the two states have the same lines and
   buttons, and both lines share one grid cell, the other unseen, so the line keeps the taller one's room on any width
   and the swap moves nothing, even for someone already scrolled there (`components/landing/AccountActions.tsx`, Work
   Tracker 1964). The banner is a card with a surface
   of its own in both modes (slate-950 on the light page; slate-900 with a white hairline on the dark one, whose page
   is slate-950), and its two glows (sky toward the lower left, violet toward the upper right) are gradients that
   each reach transparent at their own box's nearest side within the card, so neither shows a cut edge. The
   headline balances its lines, so no word is left alone on the last one.
6. **Footer** (Platform split in two, owner 2026-12-12: **Platform** keeps Organisations, Pricing, Comparison, Community, Help, Status and Telemetry; **Developers** has Build with AI, Build with CLI and Web Extension): Our Apps (each app's logo, linking to its site), Platform (Comparison, which points at each app's
   comparisons, the Community, every app's posts together, the telemetry dashboard, Help, Build with AI, Build with CLI, Web Extension and Status)
   and Legal (the
   privacy policy, Terms of Use, Report a Vulnerability, Licences and **Cookie settings**, which opens the cookie
   choice again at the top of the page). Report a Vulnerability opens the repository's
   security policy on GitHub (`SECURITY_POLICY_URL`,
   [Vulnerability disclosure](../001-platform-scope/vulnerability-disclosure.md)). Every footer, here and in each app, labels the
   terms "Terms of Use" from one constant, `TERMS_LABEL` in `@liveworkspace/sites`.

The illustrations are drawn in the page (HTML and SVG with the apps' own logos), not images. Their
ambient motion (the current along the lines, drifting cursors and characters, a hearing ring's ripple, the cards settling) is in
`app/landing-motion.css`, paced as content, and stops for reduced motion.

### Build with CLI (`/cli`) and Web Extension (`/extension`)

The CLI and the browser extension ([extension.md](../024-extension/extension.md)), the two ways besides
[Build with AI](#build-with-ai-ai) to reach every app from outside its tab, each on a page of its own (owner,
2026-12-07: "I don't like Extension and CLI being the same page, split them into two"). Both are listed, after Build
with AI, in the header's Support menu (a row current on its own page), the footer and the sitemap, and answer
Markdown to an agent like the site's other static pages ([Markdown for agents](markdown-for-agents.md)). Each one's
metadata names the page and the site (`Build with CLI · liveworkspace`, `Web Extension · liveworkspace`), with its
own Open Graph block and canonical. The pages are public, outside any item, so Editor, Participant and Viewer do not
apply: what the CLI or the extension may do is the signed-in account's business.

The two pages share one shape (`components/tool-page/`): a hero (eyebrow, headline, lede, two buttons, what it
needs, and a drawing), how to start, what it does, what it may read, and **More Ways In**, two cards to the other
two pages of the three, so a reader who came to the wrong one is one click from the right one.

**Build with CLI (`/cli`)**

- **Hero:** "Build with CLI", "Every app, from your terminal", one npm package with a command for each app; Read the
  CLI Guide (`/help/developers/cli/`) and Get Started (to the steps); Node 22 or later, free; a drawing of a terminal.
- **Get started:** three steps (install, sign in once, read and change), each a copyable command.
- **What it does:** four features (coding agents, one sign-in, files, scripts).
- **Your account:** it asks you to approve it, can be read-only, and shows in Settings, Developers, API Tokens, where
  you can revoke it.
- **More Ways In:** Web Extension and Build with AI.

**Web Extension (`/extension`)**

- **Hero:** "Web Extension", "Every app, beside every tab", the lede; Add to Chrome (the Chrome Web Store listing,
  `EXTENSION_STORE_URL` in `@liveworkspace/sites/extension`) and Read the Guide; the browsers it works in, free; a
  drawing of the popup.
- **Get started:** three steps (add it, sign in to liveworkspace in that browser, press Alt L on any page).
- **What it does:** six features (search from any tab, Capture, the side panel, share with a right-click, live links,
  calls).
- **Your account:** it uses the browser's sign-in and never keeps it on disk; it reads a page only when you use it
  there, or every page only with Live Links on.
- **More Ways In:** Build with CLI and Build with AI.

The drawings are HTML and SVG in the page (`components/tool-page/PopupArt.tsx` and `TerminalArt.tsx`), still and
decorative.

**The old address.** Both used to be one page, Extension and CLI at `/tools` (2026-12-06). `/tools` and `/tools/`
redirect permanently to `/extension` (`public/_redirects`, pinned by `lib/tools-redirect.test.ts`), so links already
shared keep landing. A redirect never sees the address's `#section`, but the browser keeps it, so the old
`/tools#cli` arrives as `/extension#cli`, and the Web Extension page sends that one on to `/cli` as it loads
(`CliHashRedirect`, a `location.replace`, so Back skips it). Without script, `#cli` lands on the page's More Ways In
card for Build with CLI.

### Privacy and terms (`/privacy`, `/terms`)

One privacy policy and one set of terms for liveworkspace and every app in it, linked from the
footer. They were built from the apps' own policies, which said the same things app by app; a
feature only some apps have (livediagram's sticky-note reader, liveplanner's live sessions, livehuddle's calls,
the one MCP server, which reaches every app but livehuddle) says which; Google Drive sync and Offline Mode are every app's. The
privacy policy covers each platform feature that keeps or sends personal data: the account and its Google picture
([accounts.md "Profile pictures"](../003-accounts/accounts.md#profile-pictures)), signing in with Google or GitHub (what
each hands over: GitHub's public name, its verified primary address and its account id, never its picture), teams and their invitations' 28-day
expiry, phone notifications ([push.md](../003-accounts/push.md)), connections
([webhooks.md](../004-index/webhooks.md)), Download Your Data ([data-export.md](../003-accounts/data-export.md)), the
Community and its Forum, telemetry and Drive. It also says (Work Tracker 1399, audited against main on 2026-11-23) how
AI works: built-in AI on Cloudflare Workers AI, a space's own Anthropic or OpenAI key (sealed, never returned, deleted with whoever added it; [ai-keys.md](../003-accounts/ai-keys.md)), what Ask AI, Summarise with AI,
Describe a Rule, Describe a Plan and liveknowledge's AI send ([ask.md](../020-ask/ask.md)), the Forum's safety check,
and connected AI tools and the CLI; and how connected tabs, live embeds and Send to Plan link items across apps
([connected-tabs.md](../004-index/connected-tabs.md)). Work Tracker 1496 (audited against main on 2026-11-27) added what had changed since: the one MCP server's storage
([mcp.md "Tokens"](../021-mcp/mcp.md#tokens): the account token sealed in its store, a record per sign-in and per live
access token for as long as each lasts, an access token an hour and a refresh token 90 days, and a client's metadata
document fetched and kept 24 hours), the meetings an item keeps for calls started from it
([item-calls.md](../004-index/item-calls.md): when, who was in it by name, the summary page and the plan; an invite stays
in the Inbox a day) with Write With AI's notes under AI features. Every claim cites a spec the code keeps: never a promise of
deletion within a number of days the code does not keep, and never a claim about what an AI provider does with what it
is sent beyond "its own terms govern". Work Tracker 1927 (checked claim by claim against main on 2026-12-18) added what
UK GDPR asks a policy to say and the code had outgrown: every AI feature by name, the sessions' network address and
browser, time zones, version history and the other retention periods, backups, the cookies by kind, liveplanner's
GitHub, Email to Board and calendar feeds, Hugging Face and GitHub among the providers, Paying for Pro (Stripe as
merchant of record), Where Your Data Is Kept (no region is pinned, so transfers outside the UK and EEA), Why We Use
Your Data (the lawful bases) and Your Rights (how each is exercised, and the ICO). The terms gained Paid Plans, saying
only what the code and [subscription.md](../019-subscription/subscription.md) do (monthly, tax included, Stripe the
seller, cancel at the period's end, 7 days of grace, £6 for each member of the space with no least number, no trial, nothing deleted on a
downgrade but history older than the tier keeps). livesites's published sites (2026-12-20, from livesites/docs/specs/040-publishing: abuse.md and hosting.md) are in both:
the terms say a published site is its owner's public content, that publishing at a lasting address needs an account,
what a free address may not ask for, the Report page, holds and takedown; the privacy policy says a published site sets
no cookies, runs no analytics and loads no third-party fonts, that its forms are liveplanner forms, and what a report
keeps (90 days, a network hash, never the address). Work Tracker 2098 (checked claim by claim against main on 2027-01-01) brought both up to date with what had shipped since: the pages
say what the code does, and where a promise worth keeping is one the code breaks, the page is worded truthfully and the break is
listed for its own card, so neither page ever says what isn't so. It added livesites in full (what a site keeps, its address and
domain, its visitors, forms, reports, unpublishing, deletion and takedown, what becomes public, and who is responsible for
visitors' data: the site's owner for what the site says, asks for and embeds, the platform for the checks, counts and reports it
runs), livediagram's GitHub App, livehuddle's Attendance, liveknowledge's courses, reading and questions, Send Feedback, access
requests and approvals, the emails and browser storage left out, what expired sign-in data is kept for, and the AI features and
credits. A custom domain is written as a condition ("if you connect a domain"), true with `CUSTOM_DOMAINS` on or off. Both say what the
code now does with a published site (livesites/docs/specs/040-publishing): its owner is emailed about a hold, a takedown and the
outcome, a takedown disconnects its domain, its published versions go 30 days after it is unpublished, and old reports and visit
totals go each day. The operator's legal name, address, ICO registration and the governing law are left out until the owner adds them. They, and the vendor settings the policy relies on (AI Gateway logging,
the providers' transfer terms) are the owner's to confirm, never guessed here. Pro stays
out of both pages while it is off: the terms' availability sentence and Paid Plans, and the privacy policy's Stripe
line and Paying for Pro, read `proOn()`. The products' landing-page privacy promises are one shared builder,
`@liveworkspace/marketing-site/components/privacy/privacy-promises`, so a promise changes in every product together; each
product's `/privacy` and `/terms` are redirect stubs to these pages. livehuddle's part says what its calls do: microphone, camera and screen only on the
person's own press, relayed by Cloudflare Realtime and never recorded, who hears and sees whom, and that avatar
presence is never stored ([livehuddle proximity-audio.md](../../../../livehuddle/docs/specs/012-collaboration/proximity-audio.md)).
Walkthroughs ([006-media/walkthroughs.md](../006-media/walkthroughs.md)) are the one recording the apps keep, and the
policy says so apart from the calls, in a "Walkthroughs you record" item under What the apps store: a canvas app
records a person's voice, and their camera if they leave it on, only after they press Start Recording; the
recording, its camera path and pointer are stored with the document for the people who can open it; elements
hidden from it are left out; deleting it, purging its document or deleting the account deletes it. Its first
sentence is that calls are never recorded, and livehuddle's "Relayed, never recorded" stays as it is.
The terms have a Calls section saying the same in a sentence, and that calls may be limited to audio or paused (the
[calls kill switch](../../../../livehuddle/docs/specs/016-platform/calls-kill-switch.md)). Every app is MIT-licensed, and the terms say so app by app. Wherever
either page names all the apps (each page's description, the terms' opening and The software), it names every listed
app (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livemanage), and so do the site's own
description (`app/layout.tsx`, which the Open Graph and X cards reuse; it says the apps are shared with your team and your AI agents, in its first sentence so a search result's cut never drops that) and its install manifest; `app/app-lists.test.ts` fails when a listed app is missing from
any of them. Each listed app has its own part under App by app, if only to say it does nothing beyond the rest. livesites's
part, in both pages, says that a site its owner publishes (at `www.livesites.app/live/<name>`, or its own domain) is public web content its owner
is responsible for, that anyone can report one, and that one may be taken down
([livesites's platform registration](../../../../livesites/docs/specs/016-platform/platform-registration.md)). livemanage's
part in the policy, and the terms' **Records about people**, say what a file about someone holds, who can read it, and that
whoever keeps it answers for having a reason to ([privacy.md](../../../../livemanage/docs/specs/013-workspace/privacy.md)). A
sentence about a feature only some apps have (Image search: every app, but in liveplanner only its Forms builder) names just those. Both share
`components/LegalPage.tsx`, and their date and contact form are in `lib/legal.ts`. Change them when what an app stores or who it uses changes.

**Keeping them true.** A new app, store, table or outside company can't ship unreviewed: CI's **Privacy and terms are
reviewed** step (`.github/scripts/legal-review-guard.mjs`, docs/ci.md "Privacy and terms") reads the real lists from the
repository and fails, naming both pages, on anything `.github/scripts/legal-review.json` doesn't list under the section
that covers it. Every link within either page, and from one to the other, has its target (`app/legal-pages.test.tsx`).
The date at the top changes with the words. The terms promise that date and nothing more for a change, so nobody is emailed about one
unless it takes something away from them.

The privacy policy's Security section and the terms' Acceptable use send a vulnerability to the private advisory
form (`SECURITY_ADVISORY_URL`), never the contact form
([Vulnerability disclosure](../001-platform-scope/vulnerability-disclosure.md)).

Sign-up and every checkout link to both pages before anything is agreed (Work Tracker 1953): "By continuing you agree
to the Terms of Use and Privacy Policy." ([sign-in.md](../003-accounts/sign-in.md#the-sign-in-and-registration-pages),
[subscription.md "The terms before payment"](../019-subscription/subscription.md#what-people-see)).

The privacy policy's Cookies and local storage section names the cookie choice and carries the same **Cookie
settings** button as the footer (Work Tracker 1946). Its **Offline files** part (owner, 2026-12-28) says, in plain
words, what an app sends for an item kept Offline: its id, title, last change, app and kind, and whether it is archived, never its content
(one-explorer.md "Offline on liveworkspace.app"); why (so the Explorer on liveworkspace.app, another site, can list
it); where it is kept (Cloudflare, with the index, under the person's guest or account id and their browser); that
it expires 45 days after the last visit to that app; that deleting or syncing the item removes it; and that closing
the account deletes it at once.

### Security reporting (`/.well-known/security.txt`)

The site serves liveworkspace.app's [RFC 9116](https://www.rfc-editor.org/rfc/rfc9116) file from
`app/.well-known/security.txt/route.ts`, built at build time by `securityTxt` in `@liveworkspace/sites/security`, the
same builder every app's marketing site uses. Its `Policy` is the repository's security policy on GitHub
(`SECURITY_POLICY_URL`), since every app's policy agrees and this site has no help centre of its own. The fields and
why are in [Vulnerability disclosure](../001-platform-scope/vulnerability-disclosure.md#securitytxt-on-every-site).

### Help (`/help`)

`www.liveworkspace.app/help*` is the one help centre's ([Help centre](../017-help/help-centre.md)): All Apps' help,
built from `liveworkspace/apps/help` and served by its Worker, which takes the route before the site's own files (a
dev server forwards `/help*` to it on 3020, `next.config.ts`, a page's address with the trailing slash the help
centre's own pages take and a file's as it is, since the site drops a trailing slash and the two would otherwise
redirect each other for ever). The site has no help pages of its own: the platform's
features that are the same in every app (Google Drive sync, the Explorer in no app, teams, sharing across apps,
guest or account) are articles that apply to every app, read in each app's help and under All Apps. The old
addresses (`/help/google-drive`, `/help/explorer/teams`, `/help/explorer/moving`, `/help/explorer/sharing`,
`/help/explorer/signing-in`) redirect to them (`packages/help-registry/src/catalogue/redirects.ts`). In no app the
Explorer's view Help button opens the article for its view, and Search lists the Explorer articles under **liveworkspace Help**; their
names and addresses are in `lib/help/platform-help.ts`. On an app's address both keep that app's own help.

### Licences (`/licences`)

The third-party licences of this website, the one help centre (`apps/help`, analysed as its checked-in
livediagram scope's build) and the platform's services (accounts, Community, index, media, status,
telemetry), linked from the footer and listed in the sitemap. It is each product's page
([Third-party licences](../../../../livediagram/docs/specs/002-project-scope/third-party-licences.md)) on
liveworkspace's own tables: the same generator (`@liveworkspace/licences`) and page body
(`@liveworkspace/marketing-site`), with the site's apps, overrides and embedded works in
`apps/site/lib/licences/`. The site's build regenerates it before `next build` and checks the export
after; its intro links each app's own page. Each app's declared dependencies are tested to appear
(`apps/site/lib/licences/licences.test.ts`). A development server doesn't run the generator, so there, with no
`generated/licences.json`, the page says calmly that the list isn't generated locally and how to make it
(`pnpm licences`), rather than failing (`loadLicencesManifestForPage`, every product's page alike); a build without
the list still fails.

### Organisations (`/organisations`)

The page for a company deciding whether to bring its teams to liveworkspace (owner, 2026-12-13: "a landing page on
liveworkspace all about organisations, to encourage large companies to sign up and show the safeguards and controls
and capabilities"; Work Tracker 1792, design A, "The product, shown"). It is the second row of the header's
**Product** menu, "Organisations" with "Every team, run in one place" (a row current on its own page), in the footer's
Platform list first and in the sitemap, and it answers Markdown to an agent like the site's other static pages
([Markdown for agents](markdown-for-agents.md)). Its metadata names the page and the site (`Organisations ·
liveworkspace`), with its own description, Open Graph block and canonical. It is public, outside any item, so Editor,
Participant and Viewer do not apply.

Every claim on it is something built today, and links to the help article that says so (the Organisations article
and its sections, Importing People From a CSV, Audit Log, AI Keys, Download Your Data, What is Open Source?). Nothing
is promised that isn't built: it names no single sign-on, SCIM, data residency, uptime or support terms, and says
nothing either way about them (the owner chose design A, which stays silent). Prices are never written in its words:
Pro is priced on the Pricing page, which reads them from the subscription service.

It is drawn from the front door's own patterns (`app/organisations/page.tsx`, `components/organisations/`), in the
home page's look in both modes:

1. **Hero**, split: the eyebrow "Organisations", "Every team in your company, run from one place" ("one place" in the
   front door's sky-to-violet gradient), a lede (an organisation holds all of a company's teams, in every app; its
   admins see everyone in it, decide who can join, and pay for Pro only where it's needed), two buttons and three
   ticks (Free to start, Pro for the teams you choose (with Pro on), Open source). Beside it, the organisation's
   **People** tab captured from the real Explorer in a window frame, with no notes laid over it (Thomas, 2026-12-13).
   On a phone the capture stands under the words.
2. **What an organisation gives you**, "One place for every team": one card per capability, each its words beside a
   capture, alternating sides, each washed with its own tint from the side its words are on:
   - **Teams** (sky): the Teams tab; Enter any team as its organisation's admin; Add a Team, or approve one asking to
     come in; Merge two organisations into one; a square logo for the organisation and each team.
   - **People** (violet): everyone with their teams; Make Admin and Remove Admin, always at least one admin; find
     anyone by name; Import From CSV, checked and reported before anything is saved.
   - **Billing** (emerald, only with Pro on): All teams or Chosen teams; a seat once a person; a team already paying
     is never charged twice; priced per member a month as Pro, linking to Pricing.
   - **AI** (amber): AI in Teams turns AI off in every one of its teams' work at once; a team can turn it off, never
     back on where the organisation turned it off; every change in the Audit Log; a team's own Anthropic or OpenAI
     key.
     Each card ends with a link to its help section.
3. **Safeguards and controls**, "Your company's rules, held in every app", on the grey band: six cards, each an icon,
   a name, what it does and where it is set, the whole card a link to its help article: **Allowed domains**,
   **Restricted members**, **Join approval**, **Audit log**, **Data export** and **Open source** (MIT-licensed, public
   code, run it yourself). Under them, two captures side by side: Restrict Members with a domain added, and the
   organisation's Audit Log.
4. **The closing banner**, the front door's: "Bring your company's teams together.", a line, and the two buttons.

**The buttons.** Signed out: **Create Your Free Account** (`/sign-up`, back to the Explorer) and **Create an
Organisation** (`/sign-up`, back to `/organisations#create`). Signed in: **Create an Organisation** opens the
Explorer's own New Team dialog in place, with **Add to Organisation** already on, and a team made there goes to its
page in the Explorer; beside it, **Open Explorer**. While the switch is on, the dialog says what was pressed: it is
titled **New Organisation** ("Your company's teams in one place, starting with this one."), the team named is the
organisation's first, and its button is **Create Organisation** (Create and Ask to Join for a name already taken).
Turned off, it is New Team again, with Create Team. In dark mode it wears the dialog's dark surface throughout, the
Add to Organisation panel included (Work Tracker 1828). Arriving signed in at `/organisations#create` opens that dialog at
once. Until the page knows who is reading (`useSession`), it shows the signed-out pair, right for most visitors; both
states have two buttons, so the swap moves nothing. The closing banner's second button is **Read the Guide** (the
Organisations help article) in both states.

**The captures** are real screenshots of the Explorer from a local stack, of one seeded organisation of six teams and
twenty people (Harbour Studio, an allowed domain, a join request waiting, a month of audit rows), each in light and
dark (`public/captures/organisations/<name>-<theme>.webp`). Each appearance loads only its own mode's image, the
other hidden by the `dark` class. Only the hero's is fetched with the page; the rest are lazy, each with its width
and height so nothing moves as it lands. The page adds no script to any other page: the menu row is a link in the
menu's own chunk, and the dialog's code is fetched only when Create an Organisation is pressed.

### Comparison (`/compare`)

Each app compares itself with the tools it answers on its own site, at `/alternatives` and
`/alternatives/<slug>` ([@liveworkspace/comparisons](../../../../packages/comparisons/README.md)). This page
points at them, linked from the footer as **Comparison**, in the home page's look:

- **Hero**: the eyebrow, "Weighing up another tool?", a lede saying every comparison names where the other tool is
  the better pick, and a row of app chips (each app's prism and name) that jump to its section, with a count of the
  comparisons and apps.
- **One panel per app**, in the shared order, drawn like the home page's app sections (a rounded panel washed with the
  app's accent): its logo, "<app> vs <first two tools> and N more" (or every tool, when there are one or two), its
  summary, and **See Every Comparison** (its `/alternatives`, filled in its deep accent). Beside them, a tile per tool
  it is compared with, linking straight to that comparison: the tool's generic glyph in its own tone (`COMPETITOR_LOOK`,
  never its logo), "vs <tool>" and the job it is compared at. An app with one or two tools shows them as large
  "<app> vs <tool>" tiles instead.
- **How we compare**: three cards: every page says where the other tool is the better pick; each tool is compared at its
  own job; every page names the day it was last reviewed.

Which tools each app is compared with is `COMPARED_TOOLS` in the package, which each app's
`lib/alternatives.test.ts` holds to its own list (the same slugs and names, in order), so a comparison added in an
app fails its test until the directory follows, and this page then shows it with no change here.

The comparisons lived here for a while, so every old address redirects permanently from
`public/_redirects`: `/alternatives` to `/compare`, each `/alternatives/<slug>` to the same slug on the
app that speaks for it (`https://www.livediagram.app/alternatives/miro`, say), and any other
`/alternatives/*` to `/compare`. `lib/comparison-redirects.test.ts` pins every one.

### Build with AI (`/ai`)

The front door to liveworkspace's one MCP ([mcp.md](../021-mcp/mcp.md)), for every app at once: one address, one
approval, then a prompt that can start in one app and finish in another. Each product has its own Build with AI
page for its own work (livediagram's is [build-with-ai.md](../../../../livediagram/docs/specs/019-marketing/build-with-ai.md)); this one
is the same page, so the steps, the client list and the connector's name can never differ between them. It is
`BuildWithAi` from `@liveworkspace/marketing-site`, never a copy, wrapped in the site's header and footer
(`app/ai/page.tsx`) and handed liveworkspace's own parts:

- **The address**: `https://mcp.liveworkspace.app/mcp`, the connector named `liveworkspace` in every client, as on
  every product's page and in the help article (Connecting AI Tools). The build reads it as the products do, from
  `NEXT_PUBLIC_MCP_ORIGIN` or the hosted default (`ONE_MCP_ORIGIN`, `@liveworkspace/api-schema/mcp-origin`), so a
  staging build shows staging's one MCP (the deploy names it for every product with an MCP Worker, liveworkspace
  included).
- **Words for every app**: the hero asks for "a plan, a diagram, a deck or a page of your knowledgebase"; the
  approval step says to keep every app you want ticked rather than naming one; the Claude Code step carries no CLI
  note (there is no liveworkspace CLI).
- **The art**: a chat that asks for a launch across apps, three tool calls (liveplanner, livediagram,
  livedocuments), each wearing its app's prism and accent, and what each one made, landing in one account.
  Decorative, one accessible name; still, so it needs no motion budget.
- **Starter prompts that cross apps**: each starts in one app and finishes in another, and names both, the same
  five the help article's "Ask Across Apps" lists plus one that sets up a project across three. Each maps to the
  one MCP's core tools (`find_items`, `read_item`, `create_item`, `share_item`) and the apps' editing tools
  through `list_app_tools`.
- **What it can do**: the apps the one connection reaches (`MCP_APPS`, `lib/mcp-connect.ts`, so livehuddle, which
  has no MCP, is never listed), each a card in its accent with what the AI can make there, then what every app
  shares (find, share, tidy up, read-only).
- **Sign-up** is `/sign-up`; the guide links are the help centre's All Apps article,
  `/help/account-and-data/connect-ai-mcp/ai-clients/`.

Each product's Build with AI page points here for prompts that cross apps: a line under its own starter prompts,
**Prompts That Cross Apps**, to `https://www.liveworkspace.app/ai#prompts`. This page has no such line.

It is listed in the header's Support menu, the footer and the sitemap, and answers Markdown to an agent like the
site's other static pages ([Markdown for agents](markdown-for-agents.md)). Its metadata names the page and the
site (`Build with AI · liveworkspace`), with its own Open Graph block and a canonical `/ai`. The page is public, outside any item, so
Editor, Participant and Viewer do not apply; what a connected tool may do is its token's business.

### Telemetry (`/telemetry`)

The public dashboard for every app's anonymous events, all apps at once or one at a time
(`?app=livediagram.app`): [telemetry.md](../008-telemetry/telemetry.md). Each app's filter shows that app's logo
as its own header does, the prism and the wordmark in the app's accent. It reads its numbers from
`/api/telemetry/summary`. Its styles (and each sending app's shared UI, which its views render) are in
their own stylesheet, `app/telemetry/telemetry.css`, so the other pages don't carry them.

### Status (`/status`)

One status page for liveworkspace and every app, linked from this site's footer and from every app's footer
as **Status** (`@liveworkspace/ui` SiteFooter, `${PLATFORM_SITE.url}/status`, so a dev server links to the local
site). The apps had a page each at `/status`, a static list that said "Operational" whatever happened; those
pages are gone, and each app's router sends its old `/status` here permanently, to the app's own group
(`/status#livediagram`, `statusPageUrl` in `@liveworkspace/sites/workspace-proxy`).

The page shows two kinds of check side by side. **Live checks** run from the visitor's browser, so they show what
_this visitor_ sees, now. **Hourly checks** run on Cloudflare, from the status Worker ([status.md](../009-status/status.md)), and are
kept for 90 days, so the page can show the last one, a bar per day and recent incidents. Both check the same services,
from one list, `@liveworkspace/status`, so they never drift. Every check is an endpoint the service already answers,
chosen to be cheap (no database read where one can be avoided, or one the edge caches):

| Group         | Service            | Check                                              | Up when                      |
| ------------- | ------------------ | -------------------------------------------------- | ---------------------------- |
| liveworkspace | Website            | `HEAD /robots.txt`                                 | 200                          |
|               | Accounts & sign-in | `GET /.well-known/openid-configuration`            | 200, JSON                    |
|               | Explorer index     | `GET /api/index/jwks`                              | 200, JSON                    |
|               | Community          | `GET /api/community/facets?app=livediagram.app`    | 200, JSON (edge cached)      |
|               | Telemetry          | `OPTIONS /api/telemetry/events`                    | 204 (no database)            |
|               | Media & previews   | `GET /api/previews`                                | 404 JSON from the Worker     |
| each app      | API                | `GET <app>/api/capabilities` (no auth, CORS `*`)   | 200, JSON                    |
|               | Realtime rooms     | none of its own: the rooms are the API Worker's    | as the API                   |
|               | Router             | none of its own: every check below goes through it | any check through it answers |
|               | Editor             | `HEAD <app>/icon.svg`                              | the browser reaches it       |
|               | Marketing site     | `HEAD <app>/robots.txt`                            | the browser reaches it       |
|               | Help centre        | `HEAD <app>/help/robots.txt`                       | the browser reaches it       |
|               | Community pages    | `HEAD <app>/community/` (livediagram only)         | the browser reaches it       |
|               | MCP server         | `GET mcp.<app>/health` (CORS `*`), apps with one   | 200, JSON                    |

liveworkspace's own checks are on this origin, so the page reads their answers. Each app's API and its old MCP host (a custom
domain on liveworkspace's one MCP, which answers `/health` there) answer any origin (CORS `*`), so those are read too. An app's pages send no CORS headers, so the browser can only
learn that the site answered (an opaque `no-cors` request), not what it said: the page calls that **Reached**
and says so in the legend, rather than claiming more. The Media Worker answers only the apps' Workers, so its
check is that the Worker itself answers (its JSON 404, which the site's own 404 page never is). Realtime and the
router have no check of their own, and the page says which check stands for them. On staging the apps are their
`staging.` addresses and the MCP servers aren't checked; on a dev server, each app's router port and the one MCP's port (3013).

The hourly checks can read every answer, so the pages a browser can only call **Reached** get a true state there
(up on a 2xx or 3xx).

Each service shows its state as an icon and a word, never colour alone: **Operational** (answered as expected),
**Slow** (answered, after more than 1.5 s), **Down** (no answer in 10 s, a network error, or an answer it shouldn't
give), **Checking**, and **Reached** for the pages above. Beside it: how long the answer took, what it was
(`HTTP 200`, `Reached`, `Through the API`; where a bare code would mislead, what it means instead: Media's expected
404 reads "Answers; storage not checked", Telemetry's 204 "Answers; database not checked"). The browser checks once a visit, so there is no strip of past
checks: the hourly history below is the record.

Under that, each service shows its stored history, from one `GET /api/status/history` on load:

- **liveworkspace's last check**, by a cloud icon, under this visit's (by a person icon), in the same columns: how
  long it took, its answer and its state as an icon and a word.
- **90 days** as a bar per day, oldest on the left, with when the run was ("Checked by liveworkspace 23 min ago"; past a day, in days: "2 days ago")
  and the uptime over them (`99.98% over 90 days`) under it. A bar's colour and height
  both say its worst state (tall for up, middle for slow, short for down, a faint stub for a day without checks), and
  hovering, focusing or tapping the strip shows the day: its date, uptime, worst state as an icon and a word, and its
  incidents. To assistive tech the strip is one image with a summary in words ("99.98% up over 90 days; 2 days with
  incidents, the last on 12 October").

Below the groups, **Recent incidents** lists the last 90 days' outages (at most 50), newest first; a slow hour is no
incident, and shows only in its day's bar. Each: the service under its group's logo, **Down** as an icon and a word,
when it began, how long it lasted (or **Ongoing**), and the
first error. The latest 10 show, and **Show all** the rest. The realtime rooms take the API's check, so their
incidents would repeat the API's and are left out of the list (their bars still show them). With none, it says so.

The stored history is read again every 5 minutes while the tab is visible; it changes once an hour, so nothing reads
it faster. When the Worker can't be reached or has nothing yet (a dev server without it, the hour after a first
deploy), the page shows its live checks alone and says so quietly, once, above the groups.

On top, the overall state (all operational, some slow, or some down), how many services answered, the median
answer time, when the last round finished, and **Uptime**: every service on the page over the stored window
(`99.98%`, "last 90 days, every service" under it, its tooltip and name "99.98% Uptime, Last 90 Days"), from the
history's `uptime.all` ([status.md](../009-status/status.md#the-read-api)): the same pooled measure as the groups'.
It shows the tiles' empty placeholder while the history loads ("reading the history") and when there is none ("no data yet"). One round runs on load, and that is the page's only round: it never checks on its own and has no button
to check again (a reload makes the next). A change of overall state is announced politely to screen readers. A
legend explains every state.

**Uptime**, beside each group's summary, to its left ("99.95% Uptime", then "All 7 up"): the group's uptime over
the stored window, from the history's `uptime.groups`, the share of its services' hourly checks that answered (up or
slow), pooled over the group's services, so it agrees with their bars and their own `99.98% over 90 days`. Two
places at most (`99.5%`, `99.95%`), and `100%` only when every check answered. With no history, or no checks in the
window, the group shows no figure, never a default 100%. The figure and the page's are each focusable, named "99.95%
Uptime, Last 90 Days" (the window in days, from the history), and show those words in the shared tooltip on hover or
focus. On a phone the figure wraps with the summary under the group's logo.

**Performance**, beside each Uptime: whether the services have been answering at their usual speed, from the
history's `speed` ([status.md "Performance"](../009-status/status.md#performance)): **Performing Normally**,
**Performing Slowly** or **Performing Very Slowly**, each an icon and the words (green, amber, orange), never colour
alone, and **Not Enough Data** in grey when nothing could be judged (an answer stored before the field, or too few
checks), never a false Normal. A group's badge sits right after its Uptime chip ("99.95% Uptime", "Performing
Normally", "All 7 up"); the page's is a **Performance** tile right after the Uptime tile, its hint the typical
answer ("142 ms typical, last 3 days"). Each badge is a button: hovering, focusing or tapping it opens a card under
it (above it in the hero, whose bottom would cut it off) with the level, the figure and its windows: when Normal, the
typical (median) answer over the last 3 days against the usual over the 28 days before; when slower, the service
furthest from its usual speed, by name, with its two figures, and how many services are slower than usual; when
neutral, what it takes to judge. A second tap, Escape, or the pointer or focus leaving closes it. The card's words
are also the badge's description to assistive tech. While the history is read, each header keeps the badge's room as
it does the Uptime chip's, and the tile reads "—", so nothing moves when it lands. On a phone the tile spans both
columns, and the badge wraps with the header's other chips. The legend says what the levels mean.

Groups: liveworkspace first (its wordmark), then each app in `@liveworkspace/sites` order under its own logo,
never a coloured dot, each with its own summary and an anchor (`#livediagram`). Under the summary, a jump link per
group carries the group's state as the rows do, an icon and words ("All up", "1 slow", "2 down"), never a dot. The page follows the site's
landing design: the tinted radial hero, rounded cards, light and dark, a 16px gutter on a phone. Its motion (the
live pulse, the cards rising) is in `app/status/status-motion.css`, paced as content, and
stops for reduced motion. The rise moves the cards by `transform` and fades them by `opacity` alone, never by a
layout property.

**The page holds still while the answers land** (layout shift under 0.05 at any width): the round's answers and the
history arrive after the first paint, and none of them moves what is already on screen. The overall title and its
line keep at least the room the checking words took (a title one line shorter on a phone moved every tile under it),
and each jump link's state keeps at least the width of **Checking** (the shorter "All up" let the links fit one row
where "Checking" took two, and lifted every card under them), both by an invisible copy of the checking words
stacked under the live ones (`HOLD` in `components/status/status-ui.tsx`, the copy a CSS `::after` that neither
assistive tech nor the page's text reads). While the history is read, each service keeps its place: the cloud line
reads "Checking" (holding the room of the answer it expects and of an Operational badge), the strip lies flat as a
day without checks, and its footer reads "Reading the history", all the height the real lines take, so the cards do
not grow under the reader when it arrives; each card's header keeps an invisible Uptime chip's room too (the chip
arriving later wrapped a phone's header onto a new line). The footer's "Checked by liveworkspace …" keeps the room of "59 min ago"
whatever it reads, and a browser line keeps the room of the label it showed while checking. Only a history that
can't be read takes those lines away (its quiet note above the groups says why).

**What it costs**: one round is 6 requests on liveworkspace.app and up to 6 per app (23 for four apps, with
livediagram's Community pages; 29 in all),
every one a `HEAD`, an `OPTIONS` or a small JSON `GET` with `cache: no-store`, and only while someone has the page
open and visible. The history is one more request on load and one every 5 minutes, cached for 2 minutes: 7.4 KB, under 1 KB
gzipped, for every service over 90 days ([status.md](../009-status/status.md#performance)). The strips and cards are memoised,
so the "last checked" line's one-second tick doesn't redraw 35 strips of 90 bars. The uptimes come worked out in the
history answer, so the page does no sums over the days for them. The catalogue is
`@liveworkspace/status`; the browser's checks `lib/status/probe.ts`, the stored history's reader
`lib/status/history.ts`.

### The Explorer (`/explorer/…`)

Every app's work, in one place: the shared Explorer (`@liveworkspace/explorer`, [one-explorer.md](../004-index/one-explorer.md)),
built once here and shown only here: an app's `/explorer/…` redirects here
([below](#on-an-apps-own-address)). A link from elsewhere comes here with `?from=<app>` (`explorerUrl` in
`@liveworkspace/sites`). Its parts are `components/explorer/` and `lib/explorer/`.

- **Pro, around the whole Explorer** (owner, 2026-11-22), with Pro on: one `SiteSubscription` holds the page, not only
  its account menu, so everything inside knows the person's tier: the Library's usage (the Image Gallery's storage, the
  Walkthroughs' count, each with what Pro keeps on Free), a tier's limit notices, and the menu's Upgrade to Pro. It asks
  nothing until the person is known, and nothing for a guest.

- **Who it reads as.** The index is asked with a short-lived token from `GET /api/auth/workspace-token`: the
  signed-in account's, or this browser's guest's ([accounts.md](../003-accounts/accounts.md)). **Signing out here
  leaves the Explorer** (Work Tracker 1443): the header menu's Sign Out, or Settings › Your Account's, goes to the
  signed-out home page (`/`, the address's own landing page on an app's address) and never asks for a token again
  first, so a sign-out makes no guest, and the page never shows the old account's teams or items as a guest who
  can't load them. Until the page is gone the Explorer drops what it showed for its skeleton.
  Until the answer comes (seconds on a slow session) the page shows the Explorer's own skeleton under the header
  (`ExplorerSkeleton`: the sidebar's rows and a pane of cards, pulsing, `aria-busy`), never a blank page. The wait
  is bounded: with no answer in 12 s (`IDENTITY_WAIT_MS`), or a failed one (the app's token answer is a 5xx, or none
  came in its own 10 s: [accounts.md](../003-accounts/accounts.md#when-the-accounts-site-doesnt-answer)), the page
  says so in place of the skeleton (`ExplorerUnreachable`: "Your Explorer Couldn't Load", **Try Again**, which asks
  again in place, and the status page) and counts `Home·Loaded·Stalled`. An answer that lands later still opens the
  Explorer. The index's reads are bounded too (15 s, `INDEX_READ_TIMEOUT_MS`): a stalled one fails, and its section
  shows Try again rather than its placeholders.
- **Which app.** The app the person came from: `?from=`, then the referrer. The page wears that app's colours (its
  brand ramp, light and dark), its logo in the header and its backdrop on Home's hero, and New makes its kind. The
  page opens on every app's items (`?from=` never filters), unless the address names the apps (`?apps=`); the
  header's **Which apps** switch, just before the account control, narrows every list to that app's items and back
  (Work Tracker 1671, one-explorer.md "Which apps"). The choice rides in the address, so it lasts while the person
  moves between the Explorer's pages, a reload and Back, and nothing else keeps it: a new visit opens on **All Apps**.
  An app's own pages (its landing page, help and dashboard) link here with `?apps=<app>`, so the Explorer opened from
  them starts on that app alone; an editor's links carry `?from=` alone and start on All Apps (Work Tracker 2051,
  one-explorer.md "Where Which apps starts"). The app itself is kept: every move between the Explorer's pages (a link, a
  folder, a tab, a search result) carries `?from=<app>` on, so a reload or a copied address of a later page opens in
  the same app, in its colours and with its switch (Work Tracker 1681). On an app's own address the address names
  the app, so nothing is added. Below `lg` each side of the switch is its logo alone, so it fits a phone's
  header ([one-explorer.md](../004-index/one-explorer.md#4-the-explorer-is-built-once-by-liveworkspaceapp-and-shown-at-every-apps-address)).
  Someone who came straight here (the account menu's **Explorer**, a bookmark, a page of this site) is in no app,
  in liveworkspace's own colours, with no Which apps switch (there is no app to narrow to). The last app used here (kept in this browser) only picks whose welcome Home shows.
- **The header.** The liveworkspace logo (with the site switcher), a slanted hairline with equal space either
  side, then the app's logo, which leads back to the app. The two logos share one centre line, the header's middle (owner, 2026-11-09: the second "lower than the first one visually"). On a phone, where there is less room, only the app's
  logo shows (the liveworkspace logo shows when no app is). The search box sits in the middle (on Home the hero holds it; under 640px wide (`sm`) it is its search glyph alone in a square, as a clipped "Sea" was all a 450px window had room for). Its slot takes only the room the rest of the row leaves, and the box is never wider than that slot: when the slot is narrower than the square, the square leaves the header to the bottom bar's Search, so it never sits over its neighbours whatever their width (Work Tracker 1786: at 375 to 429px it lay over Product) and the account control on the right, in one row that never wraps. Someone who came straight here sees no app logo, and in its place on the right, just before the account control, the
  site header's **Product** and **Support** menus ([The header](#the-header)): the same buttons, rows and keys, their
  open menu still its own chunk fetched as a pointer or focus reaches a button. The buttons themselves load in a chunk
  of their own too, asked for as the page loads on liveworkspace.app's own address, so the Explorer's first load
  grows by the lazy wrapper alone. They are liveworkspace's own, so the Explorer opened for an app (its logo in that
  place) or on an app's own address shows neither. Beside them the header has less room, so the search box is
  its glyph square up to `lg` (1024px), not only under `sm`: the 256px box ran under the menus from 640 to 1023px.
  Below 450px, where the row has the menus, the Which apps switch and the account control, each of those four on the right
  drops its chevron and draws its name or logo with 4px either side (the switch and the account control a round
  button around their logos), so the row fits a 320px phone without spilling past the screen's edge and the search
  square still finds room from about 330px up (Work Tracker 1786). Narrower than that the row is the site header's
  own: logo, the two menus as close together as there, the switch and the account control. With the menus the
  liveworkspace logo is its mark alone up to `md` (768px), not only under `sm`, and the account control is its avatar
  alone up to `lg`, as the switch is its logos, so a long name or several apps chosen never push the row past the
  window's edge at 640 to 1023px. On a phone the Explorer's sections bar sits right
  under it, full width, and the two stay stuck to the top together as the page scrolls; the bar names the view on
  screen and opens the sidebar full screen ([one-explorer.md "The sidebar"](../004-index/one-explorer.md#the-sidebar), On a phone).
  On the Explorer, the switcher's rows lead to each site's landing page, as on every other page
  ([site-switcher.md](site-switcher.md#on-an-explorer-page)).
- **The bottom bar.** As the apps' own Explorers had it: a bar stuck to the foot of the page
  (`components/explorer/ExplorerBottomBar.tsx`), its controls on the right: **Search**, **Google Drive's sync icon** (only for whoever runs a space with a sync; [drive.md](../005-drive/drive.md#the-explorers-sync-indicator)), **Settings**, **Notifications** (the bell) and
  **Appearance** (Light, Dark or the system's, the site's one switch, `SiteAppearanceToggle`; on an app's address it is that app's own setting, [Behaviour](#behaviour)), Search and
  Appearance named beside their icons on a wide screen (`md` up) and icons alone on a narrow one, Settings and the bell icons alone at every width (Settings named in its hover card, Work Tracker 1674), each 4px from the next from `sm` up so the space after
  Settings matches the rest (Work Tracker 1557). Their hover cards open upward, above the bar. Settings shows for a person signed in, and
  opens the Settings panel ([below](#settings)) in a dialog over the Explorer, without leaving the page: filtered to
  the app the person came from (All one click away), or on All from no app. The account menu's **Settings** opens the same
  panel the bar does. A guest sees no Settings: a guest's settings live in each app's own storage, which this
  origin can't read, and the platform keeps no device settings of its own beyond Appearance, already on the bar. Its code,
  and the app's catalogue, are fetched when the button is pointed at. The toasts stand above the bar.
- **Search.** The bar's Search, Cmd/Ctrl+K or Cmd/Ctrl+., the header's search box and Home's hero search box all
  open the one Search panel (`@liveworkspace/explorer/search-panel`, loaded only when first opened; Work Tracker
  1574). The two boxes are launchers drawn as they always were ("Search your work"): a click or tap opens the panel,
  and so do Enter or typing once Tab has reached one (Tab alone only focuses it). They search nothing inline. The
  panel's field takes the focus as it opens, on every device, with whatever was typed into the box carried over and the
  caret after it. On an iPhone or iPad the on-screen keyboard rises with the panel: Safari raises it only for a field
  focused inside the tap itself, so the tap focuses a field at once (the box itself, or for the bar's Search a hidden
  stand-in field) and the panel's field takes the focus from it when it mounts, the keyboard staying up
  (`holdSearchFocus` in `@liveworkspace/explorer`). Closing the panel on a touch screen leaves no field focused, so
  the keyboard goes with it. The panel: one field over the person's items (the index's `search` view, the words in the title or
  folder name, every app's or only the app's as the filter is set), their folders and teams, the Explorer's help
  articles in the app's help centre and, signed in, the sections of their account's settings. Items are asked for
  once the typing pauses (200 ms), the request before cancelled; folders are read once per opening. Each group shows
  at most 8. After them comes **Blog**, matching guides ([Searching the Blog](#searching-the-blog)). Picking an item opens it in its app, a folder or team opens it here, help and the blog open in a new tab. Under
  them, **More**: **All Results for “<words>”** (the Search results page, every match, its filter chips beside it)
  and, on a list that takes a filter (My Work, a folder, a team, Recent, Shared With Me, Offline, Search results),
  **Filter This List by “<words>”**, which narrows the list on screen as the header's field used to; filter tokens
  (`made-by:ai edited:7d`) typed there are read the same way. So nothing the inline search did is lost. The panel
  has the **Ask AI** mode every search panel has (Tab with words typed, the Ask AI row, a toggle on a touch screen;
  [ask.md](../020-ask/ask.md) "Ask from Search"), asking the page's app's Ask route, else livedocuments' (liveknowledge's Explorer too: it has no such route), with the
  workspace token, for a signed-in account.
- **Links.** Each item opens in its own app, at the address the sites registry (`APP_ITEMS`) gives: its base
  URL, item path and share path. **New** goes to the app's new-item route, with the folder or team it was made
  from. Help links go to the app's help centre.
- **First run.** An empty Home shows the app's welcome and starts, from that app's templates manifest
  (`@<app>/templates/welcome.json`, loaded only when Home is empty).
- **What you can make.** Home's hero pictures the kinds of work the filtered app makes (one per app under All
  Apps), drawn by the Explorer itself from `@liveworkspace/ui/work-art`, so nothing is loaded for them. Each opens
  its app's start on its category, before anything is made: the page hands the Explorer `startHref`
  (`lib/explorer/host.ts`), the app's own `/new?category=` ([one-explorer.md](../004-index/one-explorer.md) "What you
  can make, on Home's hero").
  Under All Apps a short bar runs the tiles' full width under them, **Start a Project**, to this site's `/kits`
  (below): one press makes a whole project across the apps.
- **Previews.** Every app's items have one, from liveworkspace's previews on the page's own origin
  (`/api/previews/items/<id>?v=<updatedAt>`, [previews.md](../006-media/previews.md)), asked with the person's workspace token
  and the item's share code. They are asked for only as a card nears the screen or a row is pointed at, at most
  4 at a time, once per item version, and kept as up to 200 blob URLs, least recently used out. The answer is
  cached by the browser for a day per version. An item the index says is empty shows its kind's icon, with no
  request.
- **Names.** Owners and who did what are named through `/api/account/people`, gathered into one request per
  beat (at most 100 ids) and kept in one bounded cache. A request that fails is asked again on its own, twice,
  after 2 and then 8 seconds, so a row that stays on screen still gets its name; after that the name waits for
  the next row that asks for it. A guest is named too: the route answers this
  browser's guest cookie, rate limited ([accounts.md](../003-accounts/accounts.md)).
- **Sharing.** The Share dialog makes and revokes passes through the index, and its extras come from the item's
  app's registry entry (`share` in `APP_ITEMS`): the tab picker (the item's tabs, read once per open from the
  app's `tabsPath` with the workspace token: the tabs alone, id, name and kind, where the app serves them, as
  liveplanner does), the embed code and the live image. Its help links go to the app's
  help on sharing.
- **Guests.** The Explorer shows a guest no sign-in banner and no sign-in toast (the owner, 2026-11-20: the sign-in
  toast is the editors' alone, each product's `docs/specs/014-identity/sign-in-encouragement.md`). Its sidebar's
  Teams nudge still asks a guest to sign in.
- **Opening on the Explorer.** With the person's Automatically Open Explorer switch on (`autoOpenExplorer`, common, in
  `all`), the homepage, here and on every app's address, opens the Explorer's Home instead
  ([one-explorer.md](../004-index/one-explorer.md#opening-on-the-explorer)). The Explorer's read of the settings keeps
  the address's `lw_open_explorer` cookie in step; here the root layout's head script reads it, on an app's address
  the app's router.
- **Home's banner.** Closing it is the person's `homeBanner` setting, a common one kept in `all`
  (`PATCH /api/account/settings`; read with the app's scopes, an app's old copy counting until `all` has one,
  [accounts.md](../003-accounts/accounts.md#common-settings)), so it stays closed in every app's Home and editor too, and the
  other way round.
  A guest's close is kept in this browser.
- **Telemetry.** What people use here counts for the app the page shows, or `liveworkspace.app` on All Apps,
  batched and only with the person's consent ([telemetry.md](../008-telemetry/telemetry.md#the-explorer-on-liveworkspaceapp)).
- **The sidebar.** As [one-explorer.md "The sidebar"](../004-index/one-explorer.md#the-sidebar) has it: Overview
  (Home, Inbox, Shared With Me), Spaces, and the Library holding Recent, the Library's pages, Archived and the Trash.
  From an app, the Library's pages are that app's. In no app they are every app's (owner, Work Tracker 1493: the
  Library was only the last app's, so someone last in liveplanner had no Image Gallery): the **Image Gallery** (one
  for every app, since the media service lists the person's images from every app; read through the last app's API
  where it keeps one, else the first app's that does), **Shape Libraries** through the app that keeps them, and
  **Walkthroughs** from every app's door in one list, newest first, each app's cards showing as it answers (a slow
  or failing app holds back no other; the empty state waits for every app), each played, shared and deleted through its own
  app (`everyAppLibraryHosts` in `@liveworkspace/explorer`, `lib/explorer/library.ts`). Offline stays the apps' own:
  liveworkspace.app can't read an app's browser storage.
  The current view's rows open themselves (its space and folders, or the Library), and a drag resting on the folded
  Library opens it.
- **Archived.** A row of the sidebar's Library, before the Trash, at `/explorer/archived`
  (`app/explorer/archived/page.tsx`): a person's archived documents from every app, kept out of every other list
  ([one-explorer.md](../004-index/one-explorer.md#archived)). `?move=<id>` there opens Change Folder on that
  document, the editors' way back from their archived card, and `?open=<id>` (a Search panel's result) its archived
  dialog; each is dropped from the address once read. This browser's archived items aren't listed here: this origin
  can't read an app's Offline store.
- **The Inbox.** Plan cards wear their type's glyph, and its empty state points at liveplanner's help on actions.
- **Teams.** Made, run and answered here ([one-explorer.md](../004-index/one-explorer.md#teams-are-run-in-the-explorer)): the
  page hands the Explorer `createTeamsHost({ fetch: accountFetch })` over this origin's `/api/account/teams…`, and
  after a team is made, joined, left or deleted it asks for a fresh workspace token, whose `teams` claim names
  them (`lib/explorer/new-team.ts` `renewIdentity`).
- **Offline.** What a browser keeps belongs to the app's origin, which this one can't read: each app sends the index
  a pointer to each item it keeps Offline (id, title and last change, never content, kept 45 days from the last
  send), and the Explorer here lists them (`GET /offline-pointers`) as Offline: the Space with its count, a flat
  `/explorer/offline`, and Home's Continue and Recent, each opening in its app. One from another of the person's
  browsers shows as **Offline on another browser** and can't be opened. The archived ones show in Offline's Archive tab and in Archived. Sync, Delete, Move, Archive and Bring Back go to the app's `/offline-action` page and come straight back (one-explorer.md "Offline on liveworkspace.app"). An app's
  `/explorer/*` redirects here; the app's editor panel lists its own Offline items itself.
- **Addresses handed over.** `?settings=<category>` (every notification email's unsubscribe link, the old
  `/account/settings` and `/account/tokens`, a Search result) opens the Settings panel here, in place, once the
  page knows who is here (`settingsOpening` in `lib/explorer/host.ts`): `notifications`, `profile` (or `account`),
  `tokens`, `data`, `privacy` and `accessibility` open All on that Account category (an old `webhooks` opens Profile), `all` opens All, an app's name
  (`liveplanner`) that app's side, `teams` goes to the Invites, and anything else (an editor's own category) the
  side of the app the person came from. It works on a move inside the Explorer too, not only on arrival. Signed
  out, it asks them to sign in and come back to the same address. `?settings=` is dropped from the address as the panel closes.
  `?ended=revoked` says, once, in a warning toast, that the link a plan was open through was revoked. `?ended=archived` says, once, that the item open there was archived, and where to find it for someone in its space (an editor whose item was archived elsewhere, one-explorer.md "Archived from elsewhere while open"). `?trashed=<id>&title=` offers Undo
  for an item just moved to the Trash, on whichever view the address names (an editor's delete names the folder the item was in; undo-not-confirm.md "Where the open item's delete lands"). Each is dropped from the address once read. `?item=<id>` (an editor's door
  from an open item) opens the place that holds the item, with it marked, and the address becomes that place's
  ([one-explorer.md](../004-index/one-explorer.md#opening-from-an-open-item) "Opening from an open item").
- **Retired addresses.** `/explorer/profile` goes to notification settings, `/explorer/activity` to the Inbox,
  `/explorer/generated` to a search for items made by AI, `/explorer/unsorted` and `/explorer/dynamic` to My Work (`/explorer/all`; there is no Unsorted view, since My Work's root already lists what is in no folder), `/explorer/tags` to Home, and `/explorer/offline` is Offline's own view (no longer
  retired: the pointers list it here).

#### On an app's own address

No longer served there (owner, 2026-12-28: "we should never show the explorer on the individual apps except
liveworkspace"). An app's router answers every `/explorer/…` with a `302` to the same page here, `?from=<app>` added
and the query kept, Offline's view included (`explorerRedirect` in `@liveworkspace/sites/workspace-proxy`,
[one-explorer.md](../004-index/one-explorer.md#one-explorer-on-liveworkspaceapp)), so the Explorer always reads as
liveworkspace.app's session or guest. What an app keeps Offline shows here from the pointers it sends
([one-explorer.md](../004-index/one-explorer.md#offline-on-liveworkspaceapp)); the Inbox's Offline rows stay in the
editor's own Inbox, their snapshot being on the app's origin. `lib/explorer/page-app.ts` still reads the app from a
page's host for the pages that are still served under an app's address (the Community, the signed sign-in pages).

- **Links to other apps follow the page's environment** (Work Tracker 1446). Every link the Explorer builds to an app
  (an item, New, a template, a share link, an Inbox row, a source) goes to `siteUrlHere(site)` (`@liveworkspace/sites`):
  the app's `staging.` origin from a staging page (`staging.liveworkspace.app` has no app of its own), its live
  address from production and from a local run. The environment is read from the page's host, never fixed in the
  code.

Its styles are in their own stylesheet, `app/explorer/explorer.css`, so the other pages don't carry them. The
pages are `noindex`. Cmd/Ctrl+K and Cmd/Ctrl+. open the Search panel (`useSearchShortcut` from
`@liveworkspace/explorer/search-shortcut`), the same two chords as the editors' command palette. They stand aside while
the person is typing (a text field, a text area, a select or editable text) and while a dialog is open (anything
marked `aria-modal`, the Search panel itself included), so a chord typed into a field or a dialog stays there.

### Start a Project (`/kits`)

One click starts a project across the apps: a [kit](../004-index/kits.md) makes an item from a template in each of
its apps, in a new folder, every one connected to every other both ways. The page is
`app/kits/page.tsx` and `components/kits/`, static like the rest, asking the index with the workspace token as the
Explorer does.

- **The header and frame** are the site's (the header, the footer), the page's words under the header: "Start a
  Project", then "Create a whole project in one go, choose a kit and liveworkspace will create a file in each relevant
  app, all connected together." (Thomas's words, 2026-12-29).
- **A wizard of two steps** (Thomas, 2026-12-29: "when I click one it doesnt smooth scroll to the next step so I just
  get stuck, make this a wizard where I choose a kit then I can configure it"): **Choose a Kit**, the gallery alone,
  then **Set It Up**, which takes the gallery's place rather than sitting under it. A bar over both steps holds
  **Back to Kits** (on Set It Up) and a two-step indicator ("1 Choose a Kit", "2 Set It Up", the current one filled,
  `aria-current="step"`). The step is in the address: `/kits` is Choose a Kit and `/kits?kit=<id>` Set It Up for that
  kit (pushed, so the browser's Back returns to the gallery, and a link to it opens straight on Set It Up; an id that
  is no kit offered here opens the gallery). Moving between them slides the new step in from its side and fades the
  old one (`motion-safe`; reduced motion swaps at once), and focus moves to the new step's heading (`tabindex="-1"`),
  so the page never just changes under someone. On a phone each step fills the screen, its own top at the top.
- **Choose a Kit.** Over the cards, a search field across the gallery's width (`@liveworkspace/ui` `SearchInput`,
  `lg`, its glyph and its clear button), "Search Kits", and under it the categories as a row of chips (All, Teams,
  Business, Events & Groups, Learning & Careers, each with its count, the chosen one washed in the brand colour; a
  row that scrolls sideways on a phone). Thomas, 2026-12-29: "Also add a search for the project kits above them, make
  it look great".
  - **What it matches**: every word typed, in any order, against a kit's title, its line, its category, its parts'
    names and their apps ("site" or "livesites" finds the kits with a Site; an app held here is never matched, as it
    is never shown). The category chips narrow the search; the counts follow it.
  - **As it types** the cards filter at once, those that stay sliding to their new places and those that go fading
    (`motion-safe`), and the words that matched are marked in each card's title and line (`<mark>`, the brand wash).
  - **None match**: "No kits match “<words>”." with **Clear Search** and **Start Blank** (the Explorer's Home, to
    make one file).
  - **Keys**: `/` or Cmd+K (Ctrl+K) anywhere on the page puts focus in the field; Down from it moves to the first
    card; Enter in it opens the first card's Set It Up; Escape in it clears it.
  - The words are in the address (`?q=`, replaced as they change, not pushed), so a search survives a reload and a
    shared link.
- **The kits** are poster cards, one per kit of the catalogue that the search and category leave, in its order. Each
  card opens with a picture of its files (`KitFileArt`, drawn from the parts the environment offers), then the kit's
  title, its line, and a foot of the parts' app logos (their Living Prisms) and how many files ("4 files"); the parts'
  names are read out with the card. Each card is a button that opens its Set It Up. Three across from `lg`, two from
  `sm`, one on a phone.
- **The kits' pictures** (Thomas, 2026-12-29: "improve the project kit illustrations, they aren't distinct enough
  from each other or related to the project they create"). Each is a small scene of what that kit makes, one static
  SVG drawn in the page (`KitFileArt.tsx`, its data in `kit-art.ts`), decorative (`aria-hidden`, the card names the
  kit), fetching nothing:
  - **The pieces**: every part drawn as what its template opens to, from the shared work-art miniatures
    (`@liveworkspace/ui/work-art`) and a few of the site's own in their style (a résumé, a SWOT, a roadmap, a business
    model canvas, a knowledgebase page; `kit-art-pieces.tsx`): Job Search shows its applications board, its résumé,
    its SWOT and its CV site. Each sits on a card in its own app's colours.
  - **The motif**: one thing that says what the project is, on a medallion over the pieces (`kit-art-motifs.tsx`):
    code brackets (Software Project), a rocket (Product Launch), a lit bulb (Team Workshop), a globe and cursor
    (Website Build), a shopfront (Business Launch), a calendar's day (Event), a pen drawing its curve (Freelance
    Portfolio), a briefcase (Job Search), a mortarboard (Course), a trophy (Club or Community), an open book (Study
    Project) and a person joining (Hiring).
  - **The hue and the layout**: each kit washes its picture in a hue of its own, which also draws its motif, and lays
    its pieces out one of six ways (fanned, cascading, pinned up, one in the spotlight, gathered beside a large
    medallion, in a row), its lead piece in front. No two kits share a hue or a motif, and no two kits beside or above
    each other in the gallery share a layout, so no two cards look alike at a phone's size.
  - **Every frame**: the picture is 144 pixels tall, cut evenly at its sides where the frame is narrower (two across,
    Set It Up's), so the medallion always sits whole in the middle. In dark the wash is the hue faint over slate, the
    paper dark and the inks a step lighter (`kit-art.css`, and the miniatures' own dark turn).
  - **Held to it by tests** (`kit-art.test.tsx`): a kit with no picture, a part whose template has no piece, two kits
    with the same hue, motif or picture, neighbours with the same layout, or a medallion outside the middle, fails.
- **Set It Up.** The picked kit leads, with its picture, title and line. Then **Project Name** (the kit's title as its
  placeholder, used when left empty, at most `KIT_NAME_MAX`) and **Role** as the three-way switch Connect File draws
  (Editor, Participant, Viewer; Editor chosen), as tall as Project Name beside it, with its words under it (under the
  switch, not the name, where the two stand side by side), the only line under a control on this page
  because it is the one choice that shares: "Anyone who can open one of these files can edit the others." (take part
  in, view). When the chosen role is one a chosen piece's app does not offer, a second line says what that piece gets
  instead ("livehuddle has no Viewer role, so Team Space opens to Participants."). Then the pieces, then **Create
  Project**, the step's primary action, with what it makes beside it ("4 files, 12 connections"; "Create 4 Files" on a
  phone).
- **The pieces** (Thomas, 2026-12-29: "I also want to be able to choose which pieces of the kit I want, like each one
  should be listed with an IOS style checkbox so I can choose not to use a specific app"). The kit's parts grouped by
  app, in the kit's order: each app a row with its logo, its name and its pieces' names, and the house switch
  (`@liveworkspace/ui` `SwitchRow`, the whole row one switch named by its words) for all of its pieces; an app with
  more than one piece lists each under it with a switch of its own. Each piece shows its name, its kind and a line
  saying what it is for. All on to start. Two across from `sm`, an odd last group spanning both, in one group read as
  "Pieces". A piece turned off fades back (its words and logo muted; reduced motion, at once) and is left out of
  Create, the files line and the connections. A part that shows another (a Site) names the pieces it shows that are
  on ("Shows Launch Keynote as a slideshow"), and turning one of those off drops that line, the Site keeping its
  template's own section, so nothing is ever made pointing at a file that is not there. With every piece off, Create
  is disabled with the reason beside it, "Turn on at least one piece.". The choice is kept only while the page is
  open, for this run (Retry makes the same pieces); another kit, or Start Another, starts all on. A part in an app
  held in this environment is not a piece at all ([kits.md](../004-index/kits.md) "Held apps"). The rows rise in, one
  after another, as the step opens (`motion-safe`), and every colour has its dark twin.
- **Signed out (or a guest).** Both steps show as they are, and Create Project is **Sign In to Create**,
  which signs in and comes back here (`signInHref`). Until the session is known, the button waits, disabled.
- **The run.** Create turns Set It Up into the run's card, in place: one tile per part (a column on a phone, two
  across from `sm` at every width, never four in a row; an odd last tile spans the row, so a kit of 1, 3 or 5 parts
  leaves no lone half tile beside a gap), its logo, its name and its kind and app ("Plan in liveplanner"), and its
  state (a spinner while making; a tick once made, fading in with **Open**; a cross when it could not be made, saying
  so). The tile names the part alone ("Architecture"): the project's name is in the card's heading while it is
  made and in each Open's label, so the part reads in full at every width and on touch. A long name wraps to two
  lines, then ends in an ellipsis with a tooltip of the whole (only when it is cut). The kind line wraps rather than
  cut off, and below `lg` Open and the tile's gaps are narrower so it fits on one line on a phone or tablet. Every tile is the same height from the first spinner, and Open's place is kept while a part is still
  being made, so nothing moves as parts arrive. Then a row for the connections ("Connecting 4 files…", then "12 connections, Editor"). The page cannot see each step
  of the index's one request, so every row spins until the answer comes. `aria-live="polite"` reads the outcome.
- **Done.** "Your project is ready." with **Open Folder** (the Explorer at the folder, `/explorer/folder?id=<id>`) and
  each part's Open (its app's item address), and **Start Another**, which brings back Choose a Kit (`/kits`).
- **Partly done.** A rose status disc leads "Some of your project couldn't be made." on the card, which stays white
  (no red wash), and a line under it counts what was made and what Retry does: "3 of 4 files made in "Checkout
  Revamp". Retry makes only what's missing." (a long name wraps at whole words in the line; the title never
  changes). Then **Retry** (the same kit, role and folder; only what is missing is made) and **Remove Files**.
- **Remove Files asks once, in place.** The actions row becomes a quiet confirm panel where it stood (sliding and
  growing in; reduced motion swaps at once): a bin mark, the heading "Delete the 3 files this made?" ("Delete the
  file this made?" for one), the files named in a line ("Launch Plan, Architecture and Design Doc go for good, with
  their 6 connections.") and as chips with their logos, then **This can't be undone.** in bold. **Cancel** and
  **Delete 3 Files** ("Delete File") sit on one row, right-aligned; on a phone they share the row in halves. Delete
  is the site's filled primary button (slate 900, white in dark), not red: a delete is never red (the Destructive
  Actions rule). Opening moves focus to the panel's heading (`tabindex="-1"`), so Enter presses nothing and Delete is
  never the default; Tab reaches Cancel, then Delete; Escape cancels and puts focus back on Remove Files.
  - **Deleting.** The heading reads "Deleting the 3 files…", Delete is busy (`aria-busy`, a spinner, "Deleting…",
    keeping focus) and Cancel disabled; the made tiles and the connections spin ("Deleting…"), and an indeterminate
    bar runs along the panel's foot (one request, so no count).
  - **Refused.** The reason, in words, as an alert inside the panel, and both buttons back.
  - **Deleted.** The setup comes back and the page's toast says what went: "Deleted the 3 files from "Checkout
    Revamp"."
- **Nothing made.** A run that made nothing at all ("Couldn't start your project.", with the same disc and "None of
  the 4 files could be made. Try Again starts afresh.") offers Try Again alone, and its empty folder is taken back at
  once, so Try Again is a new run ([kits.md](../004-index/kits.md) "When part of it fails").
- **A refused run** (the network, the index) leaves the setup as it was with the reason under Create, in words. Too
  many runs in a minute (the index's `429 rate_limited`) reads "You've started a lot of projects in the last minute.
  Wait a minute, then try again."
- **Telemetry.** Started, Retried, Completed and Removed, as liveworkspace.app's own events
  ([../004-index/kits.md](../004-index/kits.md) "Telemetry").

### The Community (`/community`, `/community/post`)

What people made with the apps, built once here and served at each app's own `/community` by its router, as the
Explorer is ([007-community](../007-community/community.md) "One page for every app" has the whole of it). Its parts
are `app/community/`, `components/community/` and `lib/community/`.

- **Which posts.** On an app's address, that app's posts, with **All Apps** a click away: the switch beside the
  search reads the app's own name and **All Apps**, each with its logo
  (`@liveworkspace/ui` `AppScopeToggle`). It starts on the app every time the page opens. On liveworkspace.app (the
  footer's **Community**) every app's posts, with no switch. My Shares is the app's, on its address only.
- **The header.** The Explorer's (`components/AppPageHeader.tsx`, shared): the liveworkspace logo with the site
  switcher, the slanted hairline and the app's logo, which leads back to the app; the account control on the right
  (the app's session on its address). No search in the middle: the gallery's own search box is the page's. The
  switcher leads each site to its Community ([site-switcher.md](site-switcher.md#on-a-community-page)).
- **Its footer's links.** The page is one static file for every address, so the server HTML cannot know the host. Its
  footer is therefore drawn with liveworkspace.app's origin in full in the served HTML (never a bare path such as
  `/compare`, which an app's address 404s), so search crawlers, visitors without JavaScript and an early click land on a
  page that answers. After hydration the origin is the page's own workspace (staging's on a staging address, a relative
  path on liveworkspace.app itself); both come from the same `workspaceOriginFor` rule.
- **Its look.** The page wears the colours of the app whose address it is on (`data-community-app`, the same ramps
  as the Explorer's, `app/app-colours.css`), liveworkspace's slate here; the hero's wash takes the app's colour too.
  The rail (Appearance) and this site's footer follow, the footer's links leading to liveworkspace.app in full on
  an app's address.
- **A post** opens on its own app's address; a link to one here moves there.
- **Gallery and Forum.** Two tabs under the hero, **Gallery** (`/community`) and **Forum** (`/community/forum`, a
  topic at `/community/forum/topic?id=`), links that keep the page's address. The Forum is one for every app, the same
  topics on each app's address and here ([007-community](../007-community/community.md#the-forum) "The Forum");
  asking, replying, reacting and marking an answer take the page's account (the app's session on its address, this
  site's here).
- **Search engines.** The gallery is indexable (`Community · liveworkspace`, canonical `/community`, in the
  sitemap). On an app's address the router makes its head the app's own, and fills each post's.

Its styles are in their own stylesheet, `app/community/community.css`, so the other pages don't carry them.

### The Blog (`/blog`)

Guides that answer the things teams search for, each built round one or more of the apps and handing over a board,
plan or page to open (Work Tracker 2035; Thomas picked Option 1, "Front Page", of the blog's designs). Fewer, better
guides beat volume: a thin one weakens the site. Its parts are `app/blog/`, `components/blog/` and `lib/blog/`. It is
pages of this site, with no Worker, route or domain of its own.

**Addresses.** Every one a static page of the export:

| Address                   | What it is                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `/blog`                   | The front page: every guide                                                                |
| `/blog/<slug>`            | A guide, its slug short and in the words people search for (`/blog/sprint-retrospective`)  |
| `/blog/app/<app>`         | An app's filter (`/blog/app/livediagram`): every app has one, so each chip leads somewhere |
| `/blog/topic/<topic>`     | A topic's filter (`/blog/topic/meetings`), where a guide's breadcrumb leads                |
| `/blog/rss.xml`           | The feed                                                                                   |
| `/blog/search-index.json` | What both searches read ([Searching the Blog](#searching-the-blog))                        |
| `/blog/og/<card>.png`     | Each page's share card (`blog`, `app-<app>`, `topic-<topic>`, `guide-<slug>`)              |

**A guide's fields** (`lib/blog/types.ts`), written in code, one file a guide under `lib/blog/articles/`, never fetched:
its slug and title (Title Case), the search it is written for (`searchTerm`), its description (the search result's
line, at most 160 characters), lede and card summary; its apps, the first the one it leans on most; its topic; the day
it was published and the day its words last changed (`published`, `updated`); its owner (the app team that keeps it
true) and the day its claims are checked against the apps again (`reviewBy`, three months on); its picture; the Short
Answer; its sections (paragraphs, lists, numbered steps with their minutes, tables, code, a before and after picture,
and where the call to open its board stands); its Common Questions; the call itself (`try`: its heading, line, button, the address it opens and the
app it opens in); and Read Next's picks. Links are written `[words](href)` in the words and read left to right
(`lib/blog/inline.ts`); every product claim links to the help article that says it (an article for two or more apps at
`/help/…` here, one app's at that app's own `/help`), and `lib/blog/blog-content.test.ts` fails when one no longer
exists. Read time is counted from the words at 220 a minute. The topics are Better Meetings, AI and Automation,
Planning, Remote Work and Team Knowledge.

**Front page** (`/blog`, Option 1): the hero (the eyebrow **Blog**, "Good ways of working, ready to use." with its last
words in the front door's sky to violet gradient, and the line "Practical guides for teams, each with a board, plan or
page you can open and make your own." beside it from `lg`, under it below), then a row of filters as chips, **All
Guides** then each app's logo, the current one filled (it scrolls sideways on a phone). Then the newest guide as the
**lead**, the page's width: its picture beside its apps, title, summary and "Updated <day> · <n> min read" from `lg`,
over them below. Then **Latest Guides**, two to a row (one on a phone), each its picture over its apps, title, summary
and date, with **RSS Feed** at the heading's end. Last, the front door's closing banner, "Try it on your own work.",
"Every app, on one free account." and **Create Your Free Account** (back to the page after), **Open Explorer** for
someone signed in, in the same box.

**Filters.** An app's page is the front page with its chip on and only its guides. The apps are the listed ones: an app
hidden there ([Hidden in some places](../002-architecture/integrating-an-app.md#hidden-in-some-places); none today) has no
chip, filter page, share card or sitemap row in staging and production (`blogAppsIn`), only in a local stack. One with
no guides yet keeps its hero and chips and says so in a card: the app's mark, "No <app> Guides Yet", "The first ones are
on their way. Until then, start from a template or see what others have made.", **Browse Templates** (the app's
`/templates`) and **See the Community**; it is `noindex` and left out of the sitemap until it has a guide. A topic's
page names the topic in the hero (the eyebrow **Blog**, a link back), its line under it, and no chip on.

**The breadcrumb** (Work Tracker 2044, Thomas: "needs to work like it does in help center and look the same"): every
blog page opens, under the header, on the help centre's own breadcrumb bar (`BreadcrumbBar`, `@liveworkspace/ui`, the
one component both draw): the quiet slate band that sticks under the header, a home icon, chevron separators, labels
that truncate, the page open last as plain text and every level before it a link to its page. It is rooted at the
site's **Home** (the help centre's at **Help**), so the front page reads Home › Blog, a filter Home › Blog ›
<topic> or <app> Guides, and a guide Home › Blog › <topic> › <its title>. It sticks under this site's 64px header
(`top-16`) and starts on its `sm:px-6` column, where the help centre's sticks under its 72px one on `md:px-8`; on a
phone it wraps and each link keeps a 44px tap area. It carries the page's BreadcrumbList.

**The guide page** (`/blog/<slug>`): the breadcrumb bar, then its apps, the title, the lede, "By the
liveworkspace Team · Updated <day> · <n> min read" and its picture beside them from `lg`. Then three columns from
`lg`: **On This Page** (every section, the one being read marked once the page runs; a closed disclosure above the
words below `lg`), the words (680px at most), and a card for its board, plan or page that stays in view (its name, a
line, the button and "Free. Opens in <app>."; below `lg` the call in the words is the one). The words open with **The
Short Answer** in a tinted box, the call to open the board stands where the guide puts it, steps are numbered in the
colour of the guide's first app, and **Common Questions** open in place, the first open. Then **Read Next**, three
guides (the guide's own picks first), and the closing banner.

**Pictures.** 16:9, sized in container units so they keep their shape on every width: the retrospective's board drawn
in the page (its notes, the voted one ringed, the card it became), or a still of the app at work (`public/blog/`,
730x384 WebP, about 30 KB) set into its app's tinted ground, with a prompt drawn over it on the guides about asking an AI.
A still shows the real app with a template or made-up data in it, never anyone's own work. Each is
a `role="img"` with words saying what it shows. Only the lead picture (a guide's own, and the front page's lead) loads
at once; every other is `loading="lazy"`, with its width and height set so nothing moves when it arrives.

**Before and after.** A guide can show two pictures of one thing as a pair, **Before** and **After** over them and one
caption under both: side by side from `sm`, one over the other on a phone, so each is wide enough to read. They are real
pictures of the product's own output with made-up data, lazy, light enough to load (40 KB at most each), each with its
own alt text, and a little dimmer in dark as the stills are.

**Code.** Commands and files stand in a block of their own, in a section or under a step, a file's name over it. Long
lines wrap rather than scroll out of sight on a phone, hanging in from their own start so none reads as a new command,
and what is copied is the text as written. Every command and file
was run as it stands before the guide was published. Code is left out of the read time and the search index.

**Static and readable.** Every blog page is static HTML from the build, the whole guide in it, so it reads with
JavaScript off; the only scripts a blog page adds are On This Page's marker and the search box, whose results and index
load with the first search. Each answers Markdown to an agent like the
site's other static pages ([Markdown for agents](markdown-for-agents.md)), without the breadcrumb, On This Page and the
side card (`data-agent-skip`).

**In search engines.** Each page has its own title (`<page> · liveworkspace`), description, canonical address and share card
(the platform's card with the page's own kicker, headline and line, `lib/blog/card.ts`), and links the feed in its
head. A guide is an Open Graph `article` with its published and modified times and its topic as its section, and
carries schema.org **BlogPosting** (headline, description, its card as image, both dates, the organisation as author
and publisher, read time, its topic and search terms); the front page carries **Blog**, listing every guide. Every
blog page carries a **BreadcrumbList** from its breadcrumb bar, the same trail it shows (Home, Blog, then the filter or
the guide's topic and the guide), each linked level absolute and the page open last without an address, as the help
centre's. The sitemap lists `/blog`, every
guide and each filter with a guide, each with the day its newest guide last changed. A guide's title is final only once
its search terms are checked with real volume data.

**The feed** (`/blog/rss.xml`): RSS 2.0, every guide newest first with its title, address, line, topic and published
day, and the blog's last change as `lastBuildDate`.

**In the header and footer.** **Blog** is the Product menu's last row, "Guides you can use today", with an open book
([The header](#the-header)), marked current on any blog page; and in the footer's Platform list after Community, here
and in the All Apps help centre's footer.

**Keeping it true.** Each guide names its owner and review day. The content loop checks a guide whose review day has
passed against the apps on main and its help articles, and moves the day on. The page is public, outside any item, so
Editor, Participant and Viewer do not apply.

#### Searching the Blog

Every blog page has a search box over every guide, whichever filter the page is (Work Tracker 2124).

- **Where it sits.** On the front page, an app's filter and a topic's, in the hero under the line beside the heading (on a
  phone, under the line and over the chips). On a guide it is a small field at the end of the breadcrumb band from `lg`,
  and below that a field of its own over the guide's apps, which scrolls away with them. It is the shared field
  (`SearchInput`, `@liveworkspace/ui`), left out of the page's Markdown.
- **Typing.** From two characters the results take the place of the lead guide and Latest Guides: "Guides for “<words>”",
  how many, then two to a row (one on a phone), each a guide's card without its picture (its apps, title, summary, date
  and read time), the matched words marked. A guide found by its words alone names them under its summary ("In the
  guide: burndown"). On a guide's page the first five drop under the field, over the page, with **See All <n> Guides**,
  which opens the front page on the same search, as Enter does.
- **The address.** On the list pages the words are kept in `?q=` as they change, so a search can be shared and survives a
  reload. Starting one adds a single step to the history: Back from a guide returns to the results, and Back from the
  results to the page before them. A guide's own address never changes.
- **Emptying it.** Escape or the clear button empties the box and brings the page back; focus stays in the box.
- **The other states.** While the index loads: "Searching…". No match: "No guides match “<words>”.", with **Clear Search**
  and **See All Guides** (`/blog`). When the index can't be read: "Search didn’t load.", or "You’re offline." when that is why,
  with **Try Again**, over the page's own guides, which stay; coming back online tries again by itself, also
  when the connection returns while the index is still loading and that load then fails. A polite live
  region says each of them, and how many guides were found.
- **What it finds.** A guide's title, summary, search term, topic, apps and every word in it. The ranking is the help
  centre's own (`rankArticles`, `@liveworkspace/help-registry/search`; [help-centre.md](../017-help/help-centre.md#search)):
  title, then summary, then term, topic and apps, then the guide's words, which match from the start of a word.
- **The index** (`/blog/search-index.json`, `lib/blog/search-index.ts`) is written by the build from the same list the pages,
  the feed and the sitemap are built from (`BLOG_ARTICLES`), so a guide is in both searches from the deploy that
  publishes it and one not on that list is in neither. A guide's words are held once each, sorted, so the file stays
  small; `lib/blog/search-index.test.ts` caps it. Nothing is downloaded until someone types a search or opens a `?q=` address.
- **In the apps.** The editors' Search panels and the Explorer's list matching guides in a **Blog** group, last of what
  they find: under the person's own work, Settings and Help. It shows three, then **All <n> Blog Articles** (the front page
  on the same search). Each has an open book and ends in the word Blog, and opens in a new tab as a help article does.
  The hook is `useBlogSearch` (`@liveworkspace/explorer/blog-search`). It reads the index from liveworkspace.app, staging's
  from a staging app (`workspaceOriginFor`), so the file is served with `Access-Control-Allow-Origin: *`
  (`public/_headers`); it is public and holds nothing about anyone. A page on this machine whose build names no local site (a production build
  run for tests) asks for nothing and has no Blog group, so no test or local run calls the live site (`blogOriginFor`,
  `@liveworkspace/help-registry/blog`). When it can't be read the group is left out and the rest of
  the panel works. The browser extension's search finds only the person's work, with no help articles, so no guides.

### Your account (`/account/…`)

There are no account pages any more: what belongs to the account rather than to an app (the profile, the emails,
privacy, accessibility and API tokens) is in the Settings panel ([below](#settings)), which opens in place from the
account menu on every surface and from the Explorer's bottom bar. The old addresses stay, because emails and
bookmarks carry them: each is a tiny page that sends the browser on to the Explorer with the panel open on the same
section (`lib/account-redirect.ts`, `replace`, so Back doesn't land on it):

| Old address                                                                             | Goes to                                  |
| --------------------------------------------------------------------------------------- | ---------------------------------------- |
| `/account`, `/account/settings`                                                         | `/explorer?settings=all`                 |
| `/account/settings#profile` (`#notifications`, `#privacy`, `#accessibility`, `#tokens`) | `/explorer?settings=profile` (and so on) |
| `/account/settings?app=<name>` (`?app=all`, `#apps`)                                    | `/explorer?settings=<name>` (`all`)      |
| `/account/tokens`                                                                       | `/explorer?settings=tokens`              |

The panel reads and writes `/api/account/*` on this origin with the session cookie (`lib/account-api.ts`).

Teams are not here: they are made and run in the Explorer, wherever it shows
([one-explorer.md](../004-index/one-explorer.md#teams-are-run-in-the-explorer)). The old addresses go there, permanently
(`public/_redirects`, pinned by `lib/teams-redirects.test.ts`), so every link already sent keeps landing:

| Old address                            | Goes to                  |
| -------------------------------------- | ------------------------ |
| `/account/teams` (and with a `/`)      | `/explorer/invites`      |
| `/account/teams/<id>` (and with a `/`) | `/explorer/team?id=<id>` |
| `/explorer?settings=teams`             | `/explorer/invites`      |

#### Settings

One Settings panel for every setting the account has: `SettingsPanel` in `@liveworkspace/settings-ui`, the same
one each app's editor opens as its Settings (each app's docs/specs/007-editor/user-preferences.md "This app or
All"). Here it is `components/settings/SiteSettingsDialog.tsx`, opened by the account menu's **Settings** on any
page of this site (`components/AccountControl.tsx`), and in the Explorer by its bottom bar, its account menu and
`?settings=` ([The Explorer](#the-explorer-explorer)). There is no settings page: `/account/settings` only sends
the browser on to the Explorer with the panel open ([Your account](#your-account-account)).

- **The header.** The panel wears the [dialog hero header](../004-index/dialog-hero-header.md), drawn here with
  liveworkspace.app's own art: one account, every app. A grid fades in from the title's side; in the bottom right the account rises with a cog on its
  shoulder; and where the header is wide enough, the account sits at the hub of four app tiles, a dashed line to
  each, its ring spreading twice. The title mark is the Settings cog. The title is **Settings**, and its line names
  the side shown: opened for an app, "How liveplanner works for you", and under **All** (or opened for no app) "Your
  account and every app, in one place". A pushed pane's name takes the title's place on a phone, and the pane opens
  under the shared back bar (`BackBar`, `@liveworkspace/ui`) to the screen that pushed it, the pane's name as its
  chip.
- **Opened on a section.** Opened on a section (`?settings=…&section=<id>`), the
  pane scrolls its heading to the top and moves focus to it, so a screen reader starts there. The
  heading is a focus target only (`tabIndex -1`, never reached by Tab), so it draws no focus ring, light or dark: a
  ring there read as a stray outline round the heading (owner's review of Work Tracker 1780, 2026-12-13).
- **The switch.** Opened for an app, the header has the Explorer's switch: the app's logo and name, and **All** with
  liveworkspace's logo. The two sides are one panel and one set of categories (below): **All** shows every row, and
  the app's side, signed in, shows only the rows that apply to that app (each row's apps, below), and only the
  categories left with any, so a category none of whose settings touch the app is gone from the rail. The Account
  section's rows apply to every app, so the app's side keeps them; another app's own rows (its email switches under
  Notifications, say) are left out. A setting that applies to this app and others shows on both sides as the same
  row, and a change writes to each app it covers, exactly as in All (since 8 November 2026;
  before, the app's side listed a **Common** group and a group under the app's name). Only All draws the apps'
  logos beside each row: on the app's side every row shown applies to that app, so it draws none and no column
  for them, and each name starts at the pane's left edge (since 8 November 2026). The app's own settings come
  from its plain-data catalogue (`@liveworkspace/settings/catalogues/<app>`,
  [accounts.md](../003-accounts/accounts.md#scopes)), or in an editor from its own Settings. It is drawn in the app's own Settings
  view: its rail with category tiles and nested sub-categories, panes, sections, collapsed sections, section notes,
  search, the phone's push layout and back bar. An editor's own rows draw at once and the rest join them when read. A read that fails leaves the editor's own rows in place,
  with a note and Try again for the rest.
  A guest's side is the app's settings alone. The footer only says where settings are saved: it has no link into the
  app's own Settings (a "More in <app> Settings" link was removed on 25 October 2026); what only makes sense inside
  the editor (appearance, shortcuts, the editors' shared chrome such as UI scale) is in the editor's own Settings.
  Opened for no app, the panel is All alone, with no switch. Opened from an app, the panel always starts on that
  app's side; nothing is remembered between opens, and a link that names a side wins.
  In an editor, the common settings its side shows are the ones its own Settings has too, drawn as its own rows, so
  a common setting the editor has is never left out of its side (before 2 November 2026 they were missed whenever
  the editor's own catalogue was not read, which in an editor it never is).
- **A held app.** An app registered before its launch
  ([integrating-an-app.md](../002-architecture/integrating-an-app.md#registered-before-launch); none today, livehuddle
  was until Work Tracker #189) has its own catalogue and scope like any other
  (`@liveworkspace/settings/catalogues/<app>`, its site id), so its editor's panel names it ("<app> Settings", its
  own heading in the rail) and reads and writes its own settings. It is held out of every other list: the panel's apps (`SETTINGS_APP_IDS`) are
  `APP_SITES`' alone, so it is in no other app's All and no `?app=` link here opens it. The panel opened for the held
  app adds it to its own All, first, beside the listed apps. Launch lists it with no change here.
- **All.** Every setting, in one set of categories (merged on 25 October 2026; before, All listed Common and then
  a group per app; app sub-headings inside a category went on 8 November 2026, for the logos beside each row). The
  rail, on desktop and on a phone, lists every category under three small label headings, the pane's section
  heading type (`SETTINGS_LABEL`, uppercase, muted): plain labels, always shown, never folded, and nothing happens on
  a click (until 8 November 2026 the account's categories sat under an **Account** heading that was a single-open
  accordion, with Notifications, API Tokens, Webhooks and Your Data nested under Profile, and the rest under a rule).
  On a phone each label sits over its own card of rows. In order:
  **Account**: **Profile**, **Notifications**, **Privacy**, **Accessibility**, **Calls**, **AI**, **Your Data** and
  **Browser Extension**;
  **Apps**: the merged categories (one **Editor**, **Presenting**, **Appearance**, **Keyboard**, **Panels**, one
  **Getting Started** and one **Explorer**, whichever apps have them, in the merge's order);
  **Developers**: **API Tokens** alone. A label none of whose categories are listed (on the app's side,
  say) is left out with them. Each account category is top-level with its own coloured tile
  (`SettingsCategoryTile`: Profile teal, Subscription the Pro badge's ink (slate, lifted in dark rather than turned white,
  so no tile is the one bright square in a dark rail), Notifications red, Privacy emerald, Accessibility indigo, Calls cyan, Your
  Data slate, AI fuchsia, API Tokens violet, Browser Extension blue with a puzzle piece; the line art is the shared bell, sparkle, key and tray). The account's categories hold what belongs to the person in every app, the
  `all` scope ([accounts.md](../003-accounts/accounts.md#settings)) and the profile: **Profile** (the display name and presence colour
  collaborators see, with a preview of their cursor and avatar, `ProfileEditor` in `@liveworkspace/settings-ui`; the apps' one palette
  `PRESENCE_COLOURS`, plus Automatic; leaving the name empty shows the name they signed up with;
  and **New Files**, their Default Space, [ending-a-space.md](../003-accounts/ending-a-space.md#the-default-space)),
  **Notifications** (the apps' in-editor notes, and each email that can be turned off: comments, mentions, actions
  assigned, invitation answers, tips and check-ins, milestones; an envelope beside every switch under Email and a phone
  beside every switch under Phone, so each says how it reaches you), **Privacy** (anonymous usage events, said in plain words with a **See Every Event** link that opens liveworkspace.app's public /telemetry list in a new tab, so people can look before choosing),
  **Accessibility** (Reduce Motion), **Calls** (**Calls Open In**: a new Meeting for each call, the default and listed
  first, a new livehuddle Space for each call, or one of the person's own or their teams' Spaces, each with its
  preview; then **Room Behind a New Meeting**; A New Space stores an empty choice, `''`, so it overwrites a Space an editor still holds, read from the index through the host's
  `callSpaces` door and listed only where the host has one, `account-panels/calls/`, its own chunk;
  [item-calls.md](../004-index/item-calls.md#your-calls-space)), **AI** (No AI for the person, and each space's Anthropic or OpenAI key, write-only, `account-panels/ai/`, its own chunk; [ai-keys.md](../003-accounts/ai-keys.md#settings)), **API Tokens** (making a token, seeing its
  secret once with room to copy it, and revoking one, the AI tools connected in an app among them, a token not used in
  the last 14 days flagged as worth a check ([accounts.md](../003-accounts/accounts.md#api-tokens)),
  `packages/settings-ui/src/account-panels/tokens/`, its own chunk fetched when the category is first shown),
  and **Your Data** (downloading everything the
  person owns, or a team they run owns, as one zip, `account-panels/data-export/`, its own chunk,
  [data-export.md](../003-accounts/data-export.md#settings)). **Browser Extension** signposts the extension for Chrome, Brave
  and Edge ([extension.md](../024-extension/extension.md)): a drawing of a browser with the extension's side panel
  and command bar, one line on what it does (the command bar on Alt L, capture to a card, the side panel, Live
  links and the new tab), then one of two states, by whether the extension is installed in this browser. The panel
  asks the extension itself (`hello`, [extension.md](../024-extension/extension.md#talking-to-the-sites)); with no
  extension that could answer (`chrome.runtime` absent: not installed, or not a Chromium browser) it knows at once,
  and otherwise waits at most 1.5 seconds, the space below the words empty meanwhile, before reading silence as not
  installed. Nothing asks the person anything or logs an error.
  - **Not installed:** **Add to Chrome**, the Chrome Web Store listing (`EXTENSION_STORE_URL` in
    `@liveworkspace/sites/extension`, the one address the site's Web Extension page and the help article use too)
    in a new tab, and **Learn More**, the help article (`/help/supported-devices/browser-extension/` on
    liveworkspace.app). A line under them suits the browser: free from the Chrome Web Store for Chrome, Brave and
    the other Chromium browsers; in Edge, allow extensions from other stores when it asks; in Firefox, Safari or on
    a phone, it runs in a Chromium browser on a computer. In a Chromium browser a muted line follows: "Installed it
    already? **Reload** this page.", Reload a button that reloads the page, since a browser lets a page ask an
    extension only if it was there (at a version that can answer) when the page loaded.
  - **Installed:** **Connected: the extension is installed in this browser.** in green, then **Find it in Chrome**:
    click the puzzle piece at the right of the toolbar, then the pin beside liveworkspace, drawn as the toolbar with
    its extensions menu open, the two places numbered (our own drawing, not Google's pixels), and **Learn More**.
    No install button.
    Below them, when the installed copy says it can (`features` includes `settings`), **Extension Settings**: the
    settings it lets a page change, one grouped card of the shared Settings rows built from the schema it sends
    (a switch for a toggle, a segmented choice for a choice), so nothing in the panel names them. Each change is
    shown at once, sent to the extension, and its answer kept; a refusal or no answer puts the old value back
    with a short error. The panel reads them each time it opens, so a change made in the extension shows then. A
    line under the card says Live links and the shortcuts stay in the extension's own Settings. An older
    extension, or a read that fails, shows no settings section and no error.
    It needs no door of the host's, so every signed-in panel lists it, in every app and on liveworkspace.app. The switches are plain data in
    `@liveworkspace/settings/account`, worded as the apps' own Settings word them; the shared keys that only mean
    something in an editor (UI scale, panel opacity and the rest) are left to that editor's own rows.
  - **How the categories merge** (`mergeAppCategories`, `packages/settings-ui/src/merge-categories.ts`). The
    sources are the common settings (every editor setting two or more apps have, `COMMON_SETTING_KEYS`,
    [accounts.md](../003-accounts/accounts.md#common-settings), built from the apps' catalogues by `commonCatalogue` in
    `@liveworkspace/settings/common`, worded as the apps word them), then each app's own settings, the app the
    panel was opened for first, then the rest in the apps' order. A category is merged with another of the same
    place: its name under its parent's ("Editor", "Panels › Layers"), so two apps' Editor are
    one, and a sub-category nests under the merged parent the same way. A category only one app has is listed
    once, under its own name. A category placed only by some apps goes after the one before it in that app's list.
    One left with no rows is left out, and a sub-category whose parent is left out stands at the top level by a
    short name. The apps keep no sub-categories today (since 8 November 2026): each panel's settings are a section
    of **Panels** (Layers, Quick Style, Map, Collaborate), each mode's a section of **Editor**, and each app's own
    work category (livediagram's Canvases, liveplanner's Plans, livedocuments' Documents, livedesign's Designs,
    livehuddle's Spaces) is the **Explorer**, holding Show Home Banner and its **Default Folders**. **Tours** is
    named **Getting Started** (its id stays `tours`).
  - **Inside a merged category** there are no app sub-headings: one list, each section once. Each setting is one
    row: each common setting once, which reads `all`, falling back to an app's old copy as `joinSettings` does, and
    writes `all`; and any row two or more apps keep in their own scopes under the same key, with the same control
    and the same wording, also once: it shows the first app's value, and a change is written to each of those apps'
    scopes, through each app's own row, exactly as the per-app rows would. The rows are laid out by section
    (`bySection`, `packages/settings-ui/src/section-order.ts`, below): each section once, holding every app's rows
    filed under that name in the order they came (two apps' **Offer Again** are one section); a section's note is
    the first source's that has one, and a section closed in any app stays closed. Rows that share a key but not their wording (livediagram's
    "Someone Joins My Canvas" and livedocuments' "Someone Joins My Document", `notifyDocumentJoin`) mean something
    different enough to want one and not the other, so each stays its own row with its own app's logo.
  - **Order inside a category** (since 8 November 2026). Every category reads the same in every app and in the
    merge, whichever app the panel was opened for and whichever source brought a section first: the broadest first,
    related settings together, a switch before the settings that depend on it, the rarely used last. The rows with
    no section lead (a category's own broadest settings: Theme, Panel Opacity, Show Home Banner). The sections a
    category holds follow one list, `SECTION_ORDER` in `@liveworkspace/settings/sections`, among the places they
    hold; a section it does not list (the Profile's) keeps the place its first row gave it. Each app's catalogue
    lists its sections in that order too (`sections.test.ts`). The order, category by category:
    - **Editor**: Canvas (Alignment Guides, Auto-Attach Arrows, Element Indicators), Mouse (Quick-Add on Hover,
      Middle-Mouse Pan), then each mode's own: Draw (Dock Position), Pages (Contents), Logo Pages (Logo Guides, then
      its strength and parts beneath it). Before, Common's Pages came before livediagram's Draw.
    - **Presenting**: Slides, Playback, While Presenting.
    - **Appearance**: Theme, then Interface (Button Labels, UI Scale with a slider per part beneath it).
    - **Keyboard**: Keyboard Shortcuts, then All Shortcuts.
    - **Panels**: Panel Opacity, then Layers, Quick Style (the editing panels), Map, then Collaborate (the people);
      each section opens with its panel's Enable switch, its other rows beneath it.
    - **Getting Started**: Offer Again (the mode tours), then Show Me (the element tours, closed).
    - **Explorer**: Show Home Banner, then Default Folders.
    - **Notifications**: In the Editor, Email, Phone. Under Email the emails about your work come first and the
      apps' own after them (Someone Joins My Canvas, Someone Fills In My Form); **Tips and Check-Ins** and
      **Milestones**, the emails from us, close the section (`closesSection`) however many apps add rows.
    - **Profile**: Name and Colour, Time Zone, Sign-in Methods, Your Account, Your Devices (Where You're
      Signed In), then an editor's Offline, and the Danger Zone last: Reset All Settings above Delete Account. Both apply to
      every app, so under All they carry liveworkspace's mark (Reset only where it resets the account's settings).
    - **API Tokens**, **Your Data**: an app's own introduction to the panel (what a token lets your
      scripts and AI tools do, the guide to connecting one) comes first, above the panel (`fold-account.ts`).
  - **No way out of a category** (since 8 November 2026). No row opens another category: a setting is shown in the
    one category it belongs to, never pointed at from another. Accessibility's **UI Scale** link to Appearance went,
    with the link row kind itself (`kind: 'link'`), so one can't come back; UI Scale is Appearance's.
  - **Which apps a setting applies to** (`SettingsRow.apps`, drawn by `packages/settings-ui/src/app-marks.tsx`).
    Every row carries the apps it applies to: a common setting the apps that have it (`commonCatalogue`'s `apps`,
    plus the editor the panel is in where its own Settings has the row, since an editor's own catalogue is never
    read); a merged row every app it writes to; an app's own row that app, or every app when it is over a setting
    every app shares (`allApps`); and every Account row, every app. Under **All** only (the app's side draws none,
    above), to the left of the row's name and description
    sit those apps' logos (each app's Living Prism, 14 px with 2 px between, never overlapping: four overlapping
    prisms read as one blur of colour; at most two across, so three sit two over one and four two by two,
    keeping the column two logos wide and the name its room), in the panel's app order, left-aligned (one logo, or a lone one on the second line, starts at the left) in one column per
    category as wide as its widest cluster, so every name in a category starts at the same place. A row that
    applies to every app the panel lists shows liveworkspace's mark alone, the mark the header's **All** carries,
    rather than five logos. The cluster is named for a screen reader and in the shared tooltip (just the apps'
    names, short so the tooltip stays narrow: "livediagram and liveplanner", "Every App"), and sits above a switch row's stretched click target so
    the tooltip answers the pointer. It is vertically centred on the row's name and description, as a row's own
    leading mark (an avatar, a provider's mark) is, and stays on the name's line when a control wraps below it on a
    phone. A nested row under a switch with the same apps keeps the column but leaves the logos to its switch. The
    words **All apps** under a description are left out wherever the logos are drawn, since the mark says it. Rows
    that are whole panels rather than a row (Profile's header, Name and Colour, Sign-in Methods, API Tokens,
    Your Data) draw no logos: they are the account's, in every app. The logos are the host's
    `renderLogo`, small inline marks drawn only for the rows shown; a row's cluster is memoised on its apps, which
    keep their identity while the row does. While an editor's side loads, its own rows already carry its logo, so
    the names do not shift when the rest arrives.
  - **Where only one app is in play** (the app's side of the switch, a guest's side, a self-hosted or workbench editor where All is not offered,
    liveworkspace.app's view of one app's catalogue alone) the panel draws no logos: each row is that app's, and a
    shared one still says **All apps**.
  - **Ids.** The account's category ids are prefixed with `account:` (`account:notifications`, Profile's
    `account:account`, which also answers to `profile`); the merged
    categories' with `apps:` and their place (`apps:editor`, `apps:panels/layers`); rows keep their source's
    (`common:alignmentGuides`, `livediagram.app:tourWelcome`), so two apps' rows never collide. Every category
    also answers to the ids it was built from, the old per-app layout's (`common:editor`,
    `livediagram.app:tours`) and its bare one (`editor`, `notifications`), and the ids of any category folded into
    it (`aliases` on an app's category: Editor carries `draw` in livediagram and `pages` in livedocuments and
    livedesign, since Draw's and Pages' rows became Editor's sections, and Panels `layers`, `quickStyle`, `map` and
    `collaborate`; these land bare, prefixed, from Common (`common:pages`) and as the merged sub-category they were,
    `apps:editor/draw`, `apps:panels/layers`). An alias written as a path (`/editor/presenting`, `/tours`,
    `/canvases`) is an old place in the merged rail and lands as `apps:editor/presenting`, `apps:tours` and
    `apps:canvases`: Presenting while it sat under Editor, Getting Started while it was Tours, the Explorer while
    each app's work had its own category. A category remembered from before the merge or a deep link that names an
    old id lands on the merged category. On the app's side a category id that another app's rows alone held is gone with them; a link to it
    opens the first category, as any id the panel does not know does. The merge is linear in rows and categories,
    rebuilt only when what it reads changes, the same build for both sides (the app's side passes `only`, which
    keeps a row after it is merged, so a merged row keeps every app's logo there too); its growth in categories and in
    rows a category, its budget on 20,000 rows and the five apps' catalogues are timed in `merge-categories.test.tsx`.
- **Webhooks** are not in Settings (since 8 November 2026), nor a tool anywhere (since 20 November 2026): what is
  left of one is a connection, set per item on the Connections tab inside its Automations, see
  [webhooks.md](../004-index/webhooks.md). The old id `webhooks` is an alias of Profile, so an old
  `?settings=webhooks` link opens Profile.
- **Your Data** is one card in the same frame ([data-export.md](../003-accounts/data-export.md#settings)):
  - **The top** says in a line what a download holds and names the apps it covers by their logos (each app's Living
    Prism and wordmark).
  - **Your Data** is a row with the export's state: **Download All My Data** with none; a progress bar and what it is
    doing ("Adding items: 12 of 48", "Adding images", "Finishing") while it is built, with the line that an email
    follows; ready, its size, when it was made and when the link lapses, with **Download** and **New Export**;
    failed, why in a red note with **Try Again**; capped, an amber note of how many items and images were left out.
  - **Your Teams**, for someone who runs a team: one row per team they are an admin of, the same states, with
    **Download Team Data**. A section only someone who runs a team sees.
  - It reads `GET /api/account/data-export` when first shown, and again every 3 seconds while an export is being
    built and the panel is open, never otherwise. A refused emailed link lands here with an amber note saying why
    (the link lapsed, it is for another account, or there is no file any more). Loading shows the card's skeleton;
    a failed read says why with **Try Again**.
  - **Signed in only, as API Tokens are.** On liveworkspace.app over the session; on an app's address and in an
    editor the same card in place, over the app's token; a guest finds the editor's stand-in row, "Sign in to
    download your data." with **Sign In**. The emailed link still downloads from liveworkspace.app.
- **The Account section shows once.** Each editor's own Settings has Account, Notifications, API Tokens, Privacy
  and Accessibility categories of its own, and each app's catalogue an Account › Notifications. In All they are
  folded into the account's categories rather than listed again for the app: the app's rows the account's categories
  doesn't already have (its Reset All Settings and Delete Account; its own email switches, such as "Someone Joins My
  Canvas"; its own accessibility rows) join the account's category of the same name, each section once
  (`bySection`), each row with its app's logo beside the Account section's own, which carry liveworkspace's, and
  the editor's identity row gives way to the Profile's header. Every category id is unique in the panel,
  and no category name the account's categories use appears twice (pinned by
  `packages/settings-ui/src/no-duplicates.test.tsx`, for every app's catalogue and an editor's own shape).
- **Profile** (the rail's first category, `packages/settings-ui/src/profile/`), laid out as the old
  livediagram Profile page was, richer: grouped cards under headings, in the app's brand colour, light and dark.
  - **The header card**: a banner in the brand's tint with a drawing of the app's own work where the person's cursor
    and name tag sit in their presence colour (`ProfileBannerScene`, picked by the panel's app): livediagram a small
    flowchart, liveplanner a board of columns with a card being carried, livedocuments a slide, an article page and a
    chart, livedesign an artboard with a pen path and its handles, livehuddle a room seen from above with a table,
    chairs and people, liveknowledge a page tree beside a page, and liveworkspace.app (no app) a desk of the apps'
    items side by side. Each keeps its left end quiet where the avatar overlaps it, and slices from the middle so any
    width fills. Before, every app showed the flowchart (QA 2026-12-11). Then their avatar (their Google picture where they have one, else initials on their colour,
    Automatic as the name's own colour, as the account menu paints it), their display name, email (no "liveworkspace account" chip: every account is one) and when they
    joined. Every host passes what it knows (`AccountHost.identity`): the site its session, the Explorer on an
    app's address the app's session, an editor its signed-in user. Where the panel edits the profile, the card's
    display name and colour come from the profile itself (the same read as Name and Colour, one request for both)
    and follow each save at once, so a colour picked below shows in the header straight away.
  - **Changes on 2026-12-12 (owner), over what follows:** Name and Colour and Time Zone are one section, **Your
    Profile**, with no hairline between them. The display name's label sits to its left on one row, with "Leave empty
    to use the name you signed up with." under it. There is no How Others See You preview: the profile card above shows
    the name, colour and picture. The time zone row is **Time Zone**, "Emails that can wait arrive during your daytime
    hours.", and opening its list scrolls the panel so the list shows whole. Sign-in Methods is left out, heading and all,
    while the emailed code is the only way in (Google and GitHub both off). **Your Account** holds **Onboarding Screen** ("Go through
    the welcome again, from your profile to your first piece of work."), **Sign Out** and **Delete Account**, each a
    whole-row press with a chevron on its right, no button; there is no Danger Zone. Your Account is one group, its
    three rows together under one heading (Work Tracker 1772), and no section heading shows twice in a category. **Your Devices** (was Where You're
    Signed In) comes last, below Your Account. Google Drive has no setting here: a space's sync is on its People tab
    ([drive.md](../005-drive/drive.md#the-spaces-card)). The profile card's dots run under the whole card, and the Joined chip
    sits to the right of the name. Brand Kit is no longer a Settings category: it is My Work's **Brand**, in its Assets
    folder ([one-explorer.md](../004-index/one-explorer.md#a-spaces-tabs)). Subscription's Your Teams is left out for
    someone in no team.
  - **Name and Colour**: the display name and presence colour with the preview of their cursor and avatar, edited
    in place wherever the panel opens, never a link away: one editor (`ProfileEditor`,
    `packages/settings-ui/src/profile/ProfileEditor.tsx`) fed by the host's `AccountHost.profile`, which loads the
    profile and saves a patch (`{ name }` or `{ color }`, null clearing either). liveworkspace.app's host goes over
    its session (`/api/account/profile`); the Explorer on an app's address and each editor's over the app's token
    through the app's router (`/api/workspace/account/profile`, the bearer door, [accounts.md](../003-accounts/accounts.md#profiles)).
    There is no link-out for it: `AccountHost` has no profile address to link to. A saved colour repaints the host's
    own avatar at once (the header's, or in an editor its cursor, name tag and presence avatar in the room, with the
    name), with no reload.
  - **Time Zone**, its own section after Name and Colour, for an account (`TimeZoneSection`,
    `packages/settings-ui/src/profile/TimeZonePicker.tsx`): the zone the emails that can wait keep to ("Emails that
    can wait arrive in your daytime, weekdays 09:00 to 21:00 here", [accounts.md "The send
    window"](../003-accounts/accounts.md#the-send-window)). One button names the zone in force as its city and
    offset (**Tokyo (GMT+9)**, or **Automatic: London (GMT+0)**); pressed, it opens a searchable list in place under the row: a search field (city,
    region, IANA name or offset, `GMT+5:30`), **Automatic** first with the zone this browser is in, then every zone
    the browser knows (`Intl.supportedValuesOf('timeZone')`, plus the zone kept and the browser's own when the list
    leaves them out; one that is another name for a listed place, such as `Asia/Calcutta` beside `Asia/Kolkata`,
    takes that place's entry under its own name, the zone kept before the browser's, so no place shows twice),
    by offset and then city, each with its region and offset, the one in force checked.
    Arrow keys move, Enter picks, Escape closes and gives focus back to the button; focus moving on to another
    control (Tab) closes it, as a press outside does, so no list is left open behind the field that owned it. A pick is saved at once
    (`PATCH { timeZone }`, or `{ timeZone: null }` for Automatic) through the same `AccountHost.profile`, so on
    every host and door; a refused write puts back what the server last took and says why, as the colour does.
    The list is built the first time it is asked for and kept for the page (one `Intl.DateTimeFormat` per zone,
    about 420, once), and the row's own label needs only the zone in force. The profile reads carry the browser's
    zone, so Automatic follows the browser wherever Settings opens.
  - **Sign-in Methods** and **Where You’re Signed In**, two sections (`AccountHost.security`): the methods (an emailed code to
    the account's address, always; Google, **Connected** or **Connect**, when the deployment has Google, its line
    saying it needs the Google account with the account's own address and that Google Drive can use any; GitHub under
    it, its mark in the same tile, **Connected** or **Connect**, when the deployment has GitHub, its line saying it
    needs the GitHub account whose verified primary email is the account's own address; a provider the deployment
    doesn't offer and the account hasn't connected has no row; a refusal that comes back, another address above all,
    is said under its own provider's row in place, and a read that failed once, under the first), and
    **Where You're Signed In** (each session's browser and system, when it was last active, **This device** for the
    current one, **Sign Out** of any other and **Sign Out Everywhere Else**). On liveworkspace.app the methods come
    from Better Auth's own `/list-accounts` and `/link-social` on this origin, and the sessions from the account API's
    `/sessions` with the session cookie, by id, however long ago the person signed in
    ([accounts.md](../003-accounts/accounts.md#every-account-setting-in-every-app)).
    Signing another device out signs its apps out too ([accounts.md](../003-accounts/accounts.md#signing-out)).
    Either section that can't be read says so with **Try again**.
    On an app's address and in an editor, the same two sections in place, over the app's token; Google's and GitHub's
    **Connect** go to the provider and come back to the app with Settings open.
  - **Your Account**: **Sign Out** where the host can sign out (`AccountHost.onSignOut`), and, in an editor's All, the
    editor's Trash, Reset All Settings and Delete Account, folded in as above. Under it, a **Danger Zone** with
    **Delete Account** (Work Tracker 1758), as every app's Settings has: "Permanently deletes your liveworkspace account
    and everything that is only yours. A space with other people in it carries on without you.", whose **Delete Account** button (`AccountHost.deleteAccount`)
    opens the dialog every editor opens (`DeleteAccountDialog` in `@liveworkspace/workbench`), its confirmation
    unchanged: the typed email, then the 6-digit code emailed to the account. On liveworkspace.app it asks over the
    person's own session, `POST /api/account/deletion-code` and `POST /api/account/close { code }` on the account API
    ([accounts.md](../003-accounts/accounts.md#closing-an-account)), which runs the same close an app's server asks
    for; the dialog names no app ("everything that is only yours in every liveworkspace app", with no "not just" and no Offline
    line: liveworkspace.app keeps nothing Offline). Deleted, the site's session ends (its `signOut`, clearing the
    cookie of a session the close already ended) and the page goes to the Sorry to See You Go page (`/goodbye`).
    On an app's own address (the Explorer at `www.livediagram.app/explorer`, signed in with that app's token), Your
    Account has the app's own Sign Out and its Danger Zone the app's Delete Account (Work Tracker 1228): **Sign Out**, which signs out of the app as its editor's
    Sign Out does (`appSignOut`: every liveworkspace app in this browser, through the accounts site's hop), landing on
    the app's landing page (`/`) as a visitor, never back in the Explorer, whose reload would start a guest (Work
    Tracker 1443). It is the editors' sign-out, not a lighter one (Work Tracker 1283): the page posts to the app's
    own `POST /api/auth/sign-out` on this address (the app's router sends `/api/auth/*` to the app's API, never to
    liveworkspace.app), whose shared handler (`createAppAuth`) ends the liveworkspace session its refresh token came
    from, with every app's tokens from that session, and answers the hop through the accounts site that clears its
    cookie there; so the row's "Sign out of every liveworkspace app in this browser." holds. Only when the accounts
    site doesn't answer (or there is no refresh token) is it this app alone, remembered by its signed-out mark, as in
    the editors ([accounts.md](../003-accounts/accounts.md#signing-out)), and then the page it lands on says so
    under its account control: "Signed out of livediagram only" (the app's name), with what that means and a Dismiss
    button (`SignedOutHereNotice`, accounts.md "Signed out of this app only"), so the row's promise is never broken
    in silence. The header's account menu on this address does the same. And **Delete Account**, "Permanently deletes your liveworkspace account and everything that is only yours. A space with
    other people in it carries on without you.", whose **Delete Account** button (`AccountHost.deleteAccount`) opens that app's own
    Delete Account dialog, the one its editor opens (`DeleteAccountDialog` in `@liveworkspace/workbench`, with the
    app's name and its Offline items), its confirmation unchanged: the typed email, then the code emailed to the
    account, sent to the app's own `POST /api/account/deletion-code` and `DELETE /api/account` on this address with the
    app's token, which deletes the app's data and closes the account. Deleted, the page goes to liveworkspace.app's Sorry to See You Go
    page (`/goodbye`). Signed out (a guest's settings for the app), neither row shows, as no account rows do.
  - **Reset All Settings**, an editor's row directly above Delete Account (`ResetSettingsRow`,
    `packages/settings-ui/src/reset-settings/`): **Reset** asks first in place (**Reset Now** and **Keep**, as Revoke
    does), then, for an account, sends one `DELETE /api/account/settings` over the app's token
    ([accounts.md "Resetting every setting"](../003-accounts/accounts.md#resetting-every-setting)): every scope of every
    app back to its defaults, the usage-events choice kept. On success the editor drops its own copy to defaults, the
    page's kept scopes become the server's answer (no read again), and the panel draws itself again from them, so every
    row shows its default at once with no reload; the row says **Settings Reset** for a moment. A refusal leaves
    everything as it was and says so under the row, with **Try Again**. A guest and a self-hosted editor reset only
    the editor's own copy, in that browser, and the row says so. liveworkspace.app's own panel has no
    Danger Zone: as closing an account, resetting goes from an app.
  - **A guest** (an editor's own Settings, the Explorer on an app's address): Profile shows the header card as a
    guest (their name, Guest, and their colour where the app has one) with **Sign in** and **Create Account**, and
    says what an account adds, rather than empty rows.
  - **Show My Google Picture**, in Name and Colour, for an account with a Google picture: on by default; off, others
    see the initials ([accounts.md](../003-accounts/accounts.md#profile-pictures)). The header card's avatar is the picture
    (`PictureDisc`), over the initials it falls back to, in every editor's Settings too: one card,
    `SettingsIdentityRow` in `@liveworkspace/workbench`, given the person's own picture by the header's rule (always
    theirs on their own screen, whatever the switch says).
  - Not here, on purpose: uploading a picture (the picture is Google's or none); an email change, passwords and passkeys (accounts sign in with an emailed code or Google only, and the accounts
    Worker has no change-email flow); deleting the account from liveworkspace.app (closing an account goes through
    an app's server, `/api/auth/delete-account`, so its data goes with it; the site has no such door).
- **Addresses.** `/explorer?settings=<section>` opens the panel there, on liveworkspace.app or an app's address:
  `?settings=<app>` on that app (`?settings=all` on All); `profile`, `notifications`, `privacy`, `accessibility` and
  `tokens` open All on that Account category, which is where every email's unsubscribe link lands. The address drops
  `?settings=` as the panel closes, so the Explorer is left as it was.
- **Loading.** The panel's All view and catalogue view are their own chunk, fetched when the panel first opens (or
  the pointer heads for Settings); each app's catalogue is its own chunk too. The app's side reads that app's scopes
  once (`GET /api/account/settings/:app`, which answers `all` too); All reads each app's once, and the `all` scope
  comes with them, so it costs no request of its own. The profile is read when its category is first shown
  (`GET /api/account/profile`, or `/api/workspace/account/profile` on an app's address and in an editor): one
  request per opening of Profile, then one `PATCH` per change. What is read is kept for the page's lifetime (`settingsStore` in
  `lib/app-settings.ts`), so opening the panel again, or switching sides, costs nothing.
- **Saving.** Each change is shown at once and written alone, as a patch of just its key: an app's row to the app's
  scope (`PATCH /api/account/settings/:app` `{ app }`), an Account switch, a Common row or a common setting's row on
  an app's side to `all` (`PATCH /api/account/settings` `{ all }`; a field of an object, a Presenting option say,
  writes the object with the rest kept, the old copy filling in where `all` has none); put back with a note if the write fails (to what the server last took, so two refused changes in a row never leave the first one showing); two changes to one key are never sent together, so the newer is always the last to land: it waits for the first one's answer, or goes at once as the page closes, and one overtaken while it waited is not sent (`write-line.ts`, the profile's fields too); a slider saves on release, as in the app. The profile's name is
  saved once typing pauses (800 ms), when the field is left, or as the page closes, never per keystroke; its colour
  at once. Each change is counted as the app's own Settings counts it (`lib/settings-telemetry.ts`); a common
  setting's row in the name of the app its wording came from (the app the panel was opened for when it has the
  setting), since it is one write to `all`; a merged row over several apps' own scopes once for each app it writes. An app picks a
  change up the next time it opens: each app reads its settings once per load, and the server's copy wins over its
  cached one. The AI choice (No AI, and each space's key) is the exception: it applies in every app at once,
  since the servers read it on each AI call and an open app reads No AI again on focus
  ([ai-keys.md "No AI"](../003-accounts/ai-keys.md#no-ai)). The signed-in footer says so: "Saved to your account as
  you change them. Your AI choice applies in every app at once; the rest, the next time each app opens."
- **On an app's address** (the Explorer there until 2026-12-28, which now redirects to liveworkspace.app; the panel keeps this mode for any page drawn there) the panel is the same, over `/api/workspace/account/settings…` with
  the app's token; its Profile header is the app's session's, its Name and Colour is set in place over the same
  token (`/api/workspace/account/profile`), and so are its Sign-in Methods, Where You're Signed In, API Tokens
  and Your Data: the same panels as here, from `@liveworkspace/settings-ui/account-panels`, each its own
  chunk loaded only when its category is first opened. Nothing in the Account section links away to
  liveworkspace.app (before 8 November 2026 these five were **Manage** and **Open** links to
  `/explorer?settings=profile|tokens|webhooks|data` there). The same holds in every editor's own Settings for a
  signed-in account; a self-hosted editor without liveworkspace accounts shows none of them.
- **A guest** (on an app's address only; the Explorer here offers a guest no Settings) gets the app's side alone: no switch, no All, no Account section and no
  tokens, but a **Profile** category first, the guest's header card and the way to sign in ([Profile](#settings)). The settings are the ones the app's editor keeps for a guest in this browser, read and written
  by a device store (`createDeviceSettingsStore` in `@liveworkspace/settings-ui`) under the editor's own key and
  shape: one flat JSON object at `<app>:user-preferences:v1` (`DEVICE_PREFERENCES` in
  `@liveworkspace/settings/device`, pinned to each editor's `STORAGE_KEY` by its catalogue test), the `all` keys
  (`ALL_SETTING_KEYS`) and the app's own side by side, as the editor holds them. The panel reads it split into the
  two scopes, as the accounts API answers, and writes only the key a change touches, over the freshest copy, so a
  change made in an open editor tab meanwhile is kept. A write also marks the browser unsynced for the guest
  (`<app>:user-preferences:unsynced`, holding the guest's `guest_<uuid>`), the editor's own mark for a save not yet
  sent: the editor's next load lets this browser's copy win over the server's and sends it on, so the change is
  what the editor shows the next time it opens. Nothing is sent from here. Its footer says the settings are saved in
  this browser and offers **Sign in to keep them on every device** (the app's sign-in, back to the Explorer).
- **The frame.** A dialog `60rem` wide on desktop (never more than 92% of the window), one fixed height (`44rem`, less
  on a short window), full screen on a phone; it traps focus, closes on Escape, a click outside or its close button.

**Joining and declining** (`components/teams/`, the logic in `lib/teams.ts`). Two thin landings stay here,
because emails and copied links point at them and the accounts Worker makes them on this origin:

- **`/join?token=…`**: a team's join link. It shows the team; signed in, **Join** adds them and opens the team in
  the Explorer (`/explorer/team?id=<id>`); signed out, **Sign in to join** or **Create an account** come back to
  the same link; someone already in it goes straight to the team; an off or expired link says so.
- **`/join/decline?token=…`**: an invitation email's Decline link, signed in or not. Opening it only
  reads; the **Decline invitation** button declines. It also says when the invitation was already
  declined, has expired, was already accepted, or isn't valid. Its other way out is the Explorer's Invites,
  where the invitation is accepted instead.

### Accounts (`/sign-in`, `/sign-up`, `/consent`)

The pages an app sends people to when they sign in or create an account: livediagram's account
pages in liveworkspace's slate, the card beside what an account adds
(`components/account/`). What they do is in [sign-in.md](../003-accounts/sign-in.md#the-sign-in-and-registration-pages).

They are static like every other page. An app's OAuth request rides in their query, signed by the
accounts Worker, and goes back to it with each step. On arrival they ask the Worker for this
deployment's options (`GET /api/auth/sign-in-options`: the Turnstile site key, whether Google is
set up, and the name length), so one build serves production and staging. Turnstile is the one
script from another origin; the Trusted Types boot allows it. The pages are kept out of search
and send no Referer, since the address carries the signed request.

**Under an app's own address.** For an app's sign-in the same pages are served at
`livediagram.app/sign-in` (and `/sign-up`, `/consent`) by the app's router
([accounts.md](../003-accounts/accounts.md#signing-in-on-the-apps-own-address)). There they call the accounts API at
`/api/workspace/auth` on that address (`lib/accounts.ts` `accountsApi`), and once signed in make the
one-time hand-off to liveworkspace.app before going back to the app (`afterSignIn`). A sign-in link
on an app's address (`signInHref`) starts at the app's own `/api/auth/sign-in`. "Continue with
Google" goes to liveworkspace.app's own page with the same signed request until the accounts Worker
says Google can come back to the app's address (`googleOnApps`). The build's assets live under
`/_liveworkspace` (`assetPrefix`; `scripts/asset-prefix.mjs` moves the export's `_next` there) so
they never meet an app's own `/_next`, and one build serves both addresses.

**After a sign-up, the welcome.** On liveworkspace.app's own address with no app's OAuth request, the last step reads
the account's `onboarding` setting (1.5 s at most) and goes to `/welcome?next=<where it was going>` when it is `due`;
anything else, a failed read included, goes where it was going ([onboarding.md](../003-accounts/onboarding.md)).

**Busy until they leave.** Verify, Continue (the name step), Continue with Google, Allow and Deny stay busy from
the press until the browser has gone where the step sends it: through the session check, the OAuth continue, the
hand-off and the navigation ([busy-buttons.md](../../../livediagram/docs/specs/004-interface-design/busy-buttons.md)).
A failed step, or a page that stays (signed in from the site's header with nowhere to go back to), makes them
pressable again, and so does coming Back to a page the browser kept.

### Sorry to See You Go (`/goodbye`)

Where every Delete Account ends (Work Tracker 1759): each app's editor, the Explorer's Settings on an app's own address
and liveworkspace.app's own Settings, once the account is closed and the session ended, go to liveworkspace.app's
`/goodbye` (`GOODBYE_PATH` and `goodbyeUrlFor(host)` in `@liveworkspace/sites`: staging's site from a staging app, the
local site on a dev server). It says goodbye warmly and briefly, and never guilt-trips:

- **"Sorry to see you go"**, over every listed app's mark: the account is deleted, with everything the person owned in every
  app, and thanks for the time they spent with us.
- **Come back anytime**: a new account takes a minute, and every app works without one. **Sign Up** goes to
  `/sign-up`.
- **Tell us why you left**: an invitation, not a form on the page. **Tell Us Why** opens the site's contact form (the
  one the legal pages use, `CONTACT_URL` in `lib/legal.ts`) in a new tab with its Subject filled in as "I deleted my
  account" (the form's pre-filled answer, `?q.<question id>=`, `CONTACT_DELETED_ACCOUNT_URL`).
- A quiet way to the home page.

The page is static, needs no session and reads no account data, so it says the same to anyone who opens it. It is
kept out of search (`robots: { index: false, follow: false }`) and out of the sitemap, and it draws the sign-in
pages' frame (`AccountPage`, the dotted ground and one card), light and dark, desktop and phone.

### The welcome (`/welcome`)

The first-run setup ([onboarding.md](../003-accounts/onboarding.md)): one static page, kept out of search, reading the
session and the `all` scope. Help's "Set Up liveworkspace" article and Settings › Profile open it with `?again`.

## Behaviour

- No analytics. The one cookie is the accounts session, set by the accounts API when someone
  signs in, beside the first touch (`lw_first_touch`), which the page keeps on a first landing only as telemetry's
  consent allows and carries to an app on a click to it, so the app can count where its sign-ups came from
  ([telemetry.md](../008-telemetry/telemetry.md#where-sign-ups-come-from)). Served under an app's address, the sign-in pages leave only short-lived `lw_flow.`
  cookies there, on `/api/workspace/auth`, which the hand-off clears. Every page asks the
  accounts API whether someone is signed in; the dashboard, the Explorer and the
  Settings panel also call their APIs. All of it is on this origin, but for Status, which also checks each
  app's own addresses ([Status](#status-status)).
- Light and dark, following the device unless the person picked Light or Dark. The pick is stored in this browser
  under the key of the app whose address the page is on, the key that app's own pages use (`livehuddle:v2:ui-mode`
  on livehuddle.app's address, `liveplanner:v2:ui-mode` on liveplanner.app's, and so on), so the Explorer and the
  other pages served there are light or dark as the app is, and the Appearance switch here changes the app's own
  setting. On liveworkspace.app, which is no app's, it is the platform's own key, `livediagram:v2:ui-mode` (the
  key the site has always used; renaming it would reset everyone's pick). Locally an app's whole port block counts
  as its address. A script in the page applies it before first paint (one lookup of the address, one read of
  storage), and the page's Appearance switch reads and writes the same key.
- Under a Windows contrast theme (`forced-colors: active`), a button whose only shape is its fill keeps a 1 px
  `ButtonBorder` edge (the shared `forced-edge` utility, [forced colours](../../../livediagram/docs/specs/004-interface-design/forced-colors.md)):
  the account pages' primary button (Continue with email, Verify, Continue), the front door's and closing banner's
  Create your free account, the account panels' primary button and Decline invitation. Before, Continue with email
  on `/sign-in` was bare centred text with nothing marking it as a button. Normal themes are unchanged.
- A page that fails to render never shows the framework's bare error screen. It shows the site's own: the
  title "Something went wrong · liveworkspace", a main landmark holding the logo (a link home) over one card (the
  shared empty state) with
  the heading "Something went wrong", a line saying nothing was lost, **Try Again** (which renders the page
  again) and **Go to the Home Page**, and under them a quieter line, "Still not working? **Check the Status
  Page**", linking [Status](#status-status) (`/status`, which an app's address sends here). A failure in the root
  layout itself gets the same card in a page of its own, with `lang`, the stylesheet and the appearance setting,
  so it is light or dark as the rest of the site: it keeps the light or dark the failed page was showing, without
  loading the Appearance setting's code into every page. The card follows the chosen appearance as the 404 page
  does, even where the failed page's `<html>` came back without the pre-paint script's class (a development server
  renders the layout again on the client): once it shows, it applies the address's setting by the boot script's rule
  (`paintStoredAppearance`). The card's code loads only when a page fails, so it costs no
  page its first load; when that code can't load (offline), the same title, heading, line and actions show
  without the card's styling.
- An address the site has no page for shows the same card, drawn on the server so it needs no script: the title
  "Nothing here · liveworkspace" (never indexed, and no home page's description or Open Graph address), the
  heading "Nothing here", the line "That page doesn't exist. Your work is in its app, and every app is a click
  away from the home page.", **Go to the Home Page**, and under it "Followed a link that should work? **Check the
  Status Page**".
- A button that starts work it waits for keeps the keyboard while it works (busy, never `disabled`;
  [busy buttons](../../../livediagram/docs/specs/004-interface-design/busy-buttons.md)).
- Works at phone width with a 16px gutter. Tap targets are 44px on touch screens.
- **Stylesheets.** Every page loads the site's own stylesheet (`app/globals.css`); the telemetry dashboard, the
  Explorer and the Community each add their own after it (`telemetry.css`, `explorer.css`, `community.css`), so the
  other pages don't carry their classes. Every sheet's utilities share one layer, and a `dark:` class weighs no more
  than a plain one, so between sheets the later rule wins; and a page's sheet stays loaded after a client-side move.
  A page's sheet that emits a light colour class an element elsewhere pairs with a `dark:` one (`hover:bg-slate-100`
  beside `dark:hover:bg-slate-800`) would paint the light one over the dark one wherever that element is drawn. So
  each page's sheet also emits the dark half of every such pair (`dark-pairs.css` beside it, `@source inline`
  lines), after the light half, and a dark hover stays dark on every page whatever was visited before. The pairs are
  found the way Tailwind scans: what each sheet's `@source` lines reach, colour classes of one family under the same
  variants set on one element. A guard test writes and checks those files, and fails when a page's sheet would emit
  a light class without its dark half. The dark variant itself is unchanged (`:where`, no weight), as in every app.
  Two colour classes of one element under different states (`hover:text-slate-900`, `aria-[current=page]:text-white`)
  weigh the same as well, so which wins is whichever sheet emitted its rule last: an element that can be in both states
  at once names them together (`aria-[current=page]:hover:text-white`), which outweighs both. A second guard test
  (`hover-tie-guard.test.ts`) finds such ties the same way and fails when a page sheet that doesn't scan the
  element's file emits exactly one half. A package component a page on the site's sheet alone draws (the Explorer's
  New Team dialog on the Organisations page, the pricing page and the welcome) is scanned by that sheet by name
  (`@source`), or only its light classes, used everywhere, are emitted, and it paints light in dark mode. A third
  guard (`package-reach-guard.test.ts`) follows what the sheet's own files import from a package's entry points
  (`@liveworkspace/explorer/new-team`, not a whole barrel), through that package's files, and fails when one of them
  has a `dark:` class the sheet never emits. A fourth (`dark-hover-text-guard.test.ts`) reads the same files and
  fails on an element that darkens its text on hover in light mode (`hover:text-slate-900`) and sets its own text
  in dark (`dark:text-slate-300`) without a dark hover text (`dark:hover:text-white`): the light hover would paint
  near-black text on the dark hover fill, as the People tab's filter chips did (Work Tracker 2043).
- The front door, Organisations, Comparison, the dashboard, Status and the privacy policy and terms are indexable: title, description, canonical,
  Open Graph, `robots.txt` (which also points at the help centre's own sitemap) and `sitemap.xml`. Every other page's title names the page and then the site
  (`Status · liveworkspace`), the same in its Open Graph and X cards, so a search result or a tab never reads
  "Status" alone.

## Installing

liveworkspace.app installs to a home screen like each app does
([push.md "The app side"](../003-accounts/push.md#the-app-side)), so an installed liveworkspace can show phone
notifications from every app:

- `/manifest.webmanifest` (`app/manifest.ts`, `installManifest` from `@liveworkspace/marketing-site/lib/install`):
  `liveworkspace`, standalone, `id` and `scope` `/`, starting at `/explorer`, with the scalable mark and 256 and 512
  pixel PNGs drawn from it at build (`app/liveworkspace-icon-256.png/route.tsx`, `…-512.png`, `lib/install-icon.tsx`),
  and an opaque 180 pixel Apple tile (`app/apple-icon.tsx`). Every page links it. Served on an app's address, the
  Explorer's link is relative, so it names that app's manifest there, and installing from there installs the app.
- `/push-worker.js` (`app/push-worker.js/route.ts`): the push-only service worker every site serves, registered only
  when someone turns phone notifications on, with no fetch handler.

## Hosting

One Worker, `liveworkspace-site`, on the custom domains `www.liveworkspace.app` and
`liveworkspace.app` (`staging.` for staging), so a deploy creates their DNS records and certificates. The APIs are
path routes on the same hosts, which win over a custom domain, so Cloudflare sends `/api/auth/*`, `/api/account/*` and
the two `.well-known` discovery documents to the accounts Worker, `/api/index*` to the index, `/api/media*` and
`/api/previews*` to media, `/api/telemetry*` to telemetry, `/api/community*` to the Community, `/api/status*` to
the status Worker, `/api/drive*` to Drive, and everything else here. Every API has the same routes on both hosts.
Security headers come from `public/_headers`, and so does the build assets' caching: everything under
`/_liveworkspace/_next/static/` is named by its content's hash, so it is `public, max-age=31536000, immutable`, as
each app's router sends for its own build ([Stale builds](../../../../livediagram/docs/specs/016-platform/stale-builds.md)
"Caching rules"); the routers pass the header through on every app's address. Everything else keeps Cloudflare's
`public, max-age=0, must-revalidate`, so a page is checked on every load. `/.well-known/security.txt` is the site's (accounts' routes name only its two
discovery documents), and the bare-domain redirect leaves `/.well-known/*` alone, so both hosts answer it.

The site is its static export, with one small script in front of six pages: `/`, `/compare`, `/pricing`, `/privacy`,
`/terms` and `/licences` answer their Markdown to an agent that prefers `text/markdown`, and their HTML with
`Vary: Accept` to everyone else ([Markdown for agents](markdown-for-agents.md)). The script runs first on those six
paths only (`run_worker_first`); every other path, the build's assets and the app pages included, is served from the
static assets as before. Each Markdown page is also at its own address (`/compare.md`), and `/llms.txt` lists them
with the help centre's list.

Staging stays out of search results: every page on `staging.liveworkspace.app` answers
`X-Robots-Tag: noindex, nofollow`, from a host rule in `public/_headers` (one build serves both hosts, so the rule
names the host), and the help centre's Worker adds the same header on a `staging.` host. `robots.txt` still allows
everything there, so a crawler can read the header and drop the pages. Production never sends it
(`cache-headers.test.ts`).

Every page enforces Trusted Types with the policies every app shares (`@liveworkspace/trusted-types`;
livediagram/docs/specs/016-platform/trusted-types.md). Each app's router passes these same headers through for the
Explorer and the sign-in pages, so they hold on every app's address too. The boot script allows the site's own build
under its asset prefix, `/_liveworkspace/_next/`. Markup reaches a sink only through the one path every app shares
(livediagram/docs/specs/016-platform/trusted-types.md "One path for markup"): `htmlProps`, `setHtml` or `setSrcdoc`
from `@liveworkspace/trusted-types`, given a `SafeHtml` made by `trustedConstant`, `builtMarkup` or `jsonScript`; the
shared packages under `packages/` hold to the same rule, and the repository's raw HTML guard refuses any other sink.
`trusted-types-guard.test.ts` holds every sink, the header and the boot to this, and `pnpm test:e2e` (after `pnpm build`) opens every Explorer view and the main pages in Chromium under
the real header, failing on any Trusted Types refusal.

### www. is the address

Every product and the platform live on their `www.` host, APIs included: `https://www.liveworkspace.app/api/auth`,
`https://www.liveplanner.app/api`. Every URL we generate (the OAuth issuer, discovery documents, emails, links, the
clients' and CLIs' defaults) names `www.`. The bare domains only redirect page loads, and keep answering everything
else for clients that still use them.

On `liveworkspace.app` that redirect is its own small Worker, `liveworkspace-redirect` (`apps/redirect`), on the
route `liveworkspace.app/*`. The APIs' more specific routes still win, so it only sees what the site would have:

- A `GET` or `HEAD` page load answers one `301` to the same path and query on `https://www.liveworkspace.app`,
  cached for a day (`public, max-age=86400`), as each app's router does for its own bare domain.
- Never redirected: `/api/*`, `/.well-known/*`, any other method, a WebSocket upgrade, and a request an app's router
  forwarded (it carries `X-Liveworkspace-Proxy`; the router fetches with `redirect: 'manual'`, so a 301 would take
  the visitor off the app's address). Those go to the site Worker as before, through a service binding. A redirect
  never carries `Authorization` across, because nothing that sends one is redirected.
- A visit that still carries the old host-only cookies (the session, `dont_remember` and the `lw_guest` guest
  cookie) moves them in the same hop: each is set again on `Domain=liveworkspace.app`, same value, so `www.` reads it.
  Nothing is cleared: where a browser keeps both copies, they hold the same value, and accounts reads the one it
  signed (own-cookies.ts). That answer is `Cache-Control: no-store`, so a browser asks again until it has moved.
  Nobody is signed out and no guest loses their things ([accounts.md](../003-accounts/accounts.md) "The move to www.").
- Staging and local development have one host each, so nothing there redirects to `www.`; the Worker answers only
  `liveworkspace.app` itself and plain HTTP on `www.liveworkspace.app` ("Only over HTTPS" below).

It deploys after accounts and the site (`.github/scripts/ci-plan.mjs` puts it with the routers), so `www.` already
answers every API when the first page load is sent there.

### Only over HTTPS

Every product and the platform answer only over HTTPS (Work Tracker 1057). A request over plain HTTP to a public
host (each app's and liveworkspace.app's bare, `www.` and `staging.` host) answers one redirect to the same host, path
and query over `https://`: `301` for a `GET` or `HEAD`, `308` for any other method so a `POST` keeps its body, cached
for a day. One helper decides it, `httpsRedirect` in `@liveworkspace/sites/https-redirect`, so the rule cannot drift:

- Each app's router asks it first thing after its bare domain's redirect, for every path, APIs and WebSockets
  included (each app's `docs/specs/016-platform/router-app.md` "Only over HTTPS").
- On `liveworkspace.app`, `liveworkspace-redirect` asks it after the bare domain's page redirect (a page load on
  `http://liveworkspace.app` still lands on `https://www.liveworkspace.app` in one hop). `www.liveworkspace.app` is the
  site's static custom domain with no code of its own, so the redirect Worker also takes the route
  `http://www.liveworkspace.app/*`: a route that names a scheme matches only that scheme, so plain-HTTP visits to
  `www.` run it and every HTTPS visit still goes straight to the site's assets, running no Worker.
- The scheme comes from `request.url`, where Cloudflare passes the visitor's. A request whose `CF-Visitor` header says
  `https` is never redirected, so a rewritten URL cannot loop, and following the redirect lands on HTTPS, which
  passes through.
- Never redirected: a local Worker (`DEPLOY_ENV=local`; `wrangler dev` hands it the production host), and local,
  `*.test`, `workers.dev` or any other host.
- Not covered by code: the platform services' own path routes on liveworkspace.app (`/api/auth/*`, `/api/index*` and
  the rest) are more specific than the redirect Worker's routes, so a plain-HTTP call to one still reaches that
  service; and `staging.liveworkspace.app`'s pages, which no Worker fronts. The zone's **Always Use HTTPS** setting
  closes both, as an optional belt-and-braces step ([docs/ci.md](../../../../docs/ci.md) "Zone settings").

## Running it locally

```sh
corepack pnpm dev:workspace           # from the repo root: http://localhost:3000
```

That runs the site's dev server on 3000 and the seven services behind it (accounts on 8787, telemetry on 8790, the
Community on 8791, media on 8792, the index on 8793, status on 3010, Drive on 3011; first-time setup for each is in
[the README](../../../README.md#local-development) and the API's own doc). The dev server forwards `/api/auth/*`,
`/api/account/*`, the two `.well-known` discovery documents, `/api/index/*`, `/api/previews/*`, `/api/telemetry/*`, `/api/community/*`,
`/api/status*` and `/api/drive/*` to them (`next.config.ts`), so the whole site works from one origin, as it does in production. Run `corepack pnpm dev:site` for the pages alone.

## Known gaps

- **The apps' own policies** live in each app's help centre as well; they should point here instead.
