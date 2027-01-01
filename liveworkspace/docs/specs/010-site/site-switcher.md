# The site switcher

Every app's public and Explorer headers carry one way to move between liveworkspace's sites: **hover the
logo** (on a touch screen, tap it). A card
drops down from it: a list of the sites on the left and a preview pane on the right. Each row is
one line, the site's prism and its name without ".app", and is one click to that site. The apps come
first, then a divider, then **liveworkspace**, the account every app shares. The app you're on is
marked "here".

## The card

The list stayed short as apps were added: one 34px line per site, where it was a name and a
pitch under it, so the card grew past the first fold once there were seven (November 2026).

- **Preview pane**: the site you point at, or move to with the keyboard, shows on the right:
  its prism large, its name, its one-line pitch and an Open button, tinted with its accent. It
  starts on (and returns to) the site you're on, whose button reads "You're here". The pane is a
  link to the same place as its row, so a click on it works too; it is hidden from assistive
  technology and the tab order, since the row already is that link.
- **Pitches still reach everyone**: each row carries its pitch as its accessible description, so
  a screen reader reads it with the name.
- **On a phone** (below `sm`), where nothing hovers, the card spans the screen and has no
  preview pane: liveworkspace is a tinted strip across the top, with its pitch, and the apps sit
  below it in two columns of 44px tap targets (one column under 360px, where the longer names
  would be cut), the one you're on shaded. A tap on a tile or the
  strip goes to that site. liveworkspace's list row is hidden there (the strip stands in for it)
  but kept for a screen reader.

It replaced each app's section switcher, the "Home / Editor / Explorer / Help / …" menu beside the
logo (October 2026). An app's own surfaces are still linked from its pages: the header's call to
action, the footer, and the Explorer's footer row.

## Where it shows

The header of every public page (`SiteHeader`: marketing, help, licences), the
Explorer's and the Community's header (on liveworkspace.app and on each app's own `/explorer` and `/community`), and
the telemetry dashboard on liveworkspace.app.

**Not in an editor.** The editor's header in each app (a diagram, plan, document, design or space,
and its `/new` start) has a plain logo: no card on hover, no chevron, and a tap follows the link.
The logo there still goes up one level, to the app's Explorer, with the same name, focus ring and
pointer cursor. In an editor the logo should stay out of the way of the work: a card dropping over
the canvas whenever the pointer passes the corner gets in the way, and moving to another site is a
step for the Explorer or a landing page, one click away through the logo (November 2026).

## How it behaves

- **Pointer**: hovering the logo opens the card; a chevron fades in beside the logo to say so.
  Clicking the logo itself still goes to the app's home, as before.
- **Touch**: there is no hover, so the chevron is always shown, and a tap on it opens the card.
  A tap on the logo or the app's name opens the card too, rather than going home: the logo is the
  biggest thing in the corner, and the 20px chevron beside it was hard to hit. Going home is then
  two taps: the card marks the site you're on, and once a tap on the logo has opened the card, that
  row leads where the logo does (the Explorer's to liveworkspace.app's home). A second
  tap on the logo while the card is open follows the logo. A tap outside closes it. A tap is a
  press by a touch pointer, read from the press itself (its `pointerdown`) rather than from the
  click that follows it, since iPhone and iPad Safari can name a finger's click a mouse's (that
  read the tap as a click, so only the chevron opened the card there). When the browser names no
  pointer at all, a screen whose main pointer is coarse counts as touch. A mouse or trackpad on a
  touch screen (an iPad with a trackpad) keeps the pointer behaviour, decided by the input each
  press actually used. The logo and the chevron are each a tap target at least 44px tall
  (`touch-target-y`), so the logo, its name and the chevron together make one wide target.
- **Keyboard**: the chevron is a menu button. Tab reaches it after the logo; Enter, Space or an
  arrow opens the card with focus on the first site, arrows move between sites, Escape closes it
  and returns focus to the chevron. Enter on the logo still goes home.
- Sites are plain links to each site's own origin (`https://www.livediagram.app`, …; app links always use `www.`), since every site
  is a different origin.
- On staging (a page on `staging.<site>`), every link (a page's links to liveworkspace.app too: the footer, the FAQ,
  the marketing pages, Settings and the Inbox) goes to that site's
  staging origin instead (`https://staging.liveplanner.app`), so staging
  never sends you to production. `siteHrefFrom(site, href, host)` in `@liveworkspace/sites` does it, after the page
  has loaded (the pages are static, built once for both). A public footer's liveworkspace links (Status, Terms of Use,
  Privacy Policy, "Part of liveworkspace") and the cookie notice's Privacy do the same (`PlatformLink` in
  `@liveworkspace/ui`).

## On an Explorer page

On the Explorer (`/explorer` and every view under it), each site's row goes to **that site's landing page**, its
home (`liveplanner.app`), as it does on every other public page (Work Tracker 1866). The app whose address the page is
on is the one marked; on liveworkspace.app it is liveworkspace.

It used to open each app's Explorer at the same view. Since the Explorer lives on liveworkspace.app alone
([one-explorer.md "One Explorer, on liveworkspace.app"](../004-index/one-explorer.md#one-explorer-on-liveworkspaceapp)),
an app's `/explorer/…` sends the browser straight back to the same page on liveworkspace.app, so picking an app just
reloaded the page the person was on (owner, 2026-12-15: "instead take me to that apps landing page"). Moving between
the apps' work on the Explorer is the header's Which apps picker's job.

## The current site's row

The row of the site you're on is marked "here" (`aria-current="page"`). When it leads to the page already open (the
same address, the hash aside), a click on it, on its preview pane or on the phone's liveworkspace strip only closes the
card: it never reloads the page. Anywhere else (the Explorer, whose liveworkspace row leads to liveworkspace.app's
home) it is a link like any other.

## On a Community page

On the Community page (`/community` and a post under it, on liveworkspace.app and on each app's own address), each
site's row goes to **that site's Community**: an app's row to its own `/community`, which opens on its posts, and
liveworkspace's row to liveworkspace.app's, every app's posts together. Nothing else carries over (a post is one
app's; the search is the gallery's). The app whose address the page is on is the one marked.
`communitySwitchHref(site)` in the site's `lib/community/switch-href.ts` works it out.

## The list

`@liveworkspace/sites` (`packages/sites`) holds the list: each site's name, URL, one-line pitch and
accent colour. Every app's switcher reads it, so adding an app is one row there, not an edit in each
app. **livesites is hidden here for now**, on staging and in production: the switcher asks for the `switcher` place
([Hidden in some places](../002-architecture/integrating-an-app.md#hidden-in-some-places)), so on livesites's own pages
the preview pane still names it and the list does not. A local stack lists it. It lists livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livemanage (`APP_SITES`; livehuddle's
row, pitch "Meet up in shared Spaces", emerald `#10b981`, deep `#047857`, light `#34d399`, since its launch;
liveknowledge's, pitch "A team knowledgebase, for people and for AI", lime `#84cc16`, deep `#3f6212`, light `#a3e635`,
since its registration; livesites's, pitch "Build and publish websites from your work", cyan `#06b6d4`, deep `#155e75`,
light `#22d3ee`, since its registration, though its CI group is held until the owner makes its domain:
[livesites's platform registration](../../../../livesites/docs/specs/016-platform/platform-registration.md);
livemanage's, pitch "A private file for each person you work with", gold `#f5c518`, deep `#7d5a00`, light `#f7d033`, since its
registration, its CI group held the same way: [livemanage's platform registration](../../../../livemanage/docs/specs/016-platform/platform-registration.md)). An
app registered but not yet launched keeps its row in `HELD_APP_SITES` instead, which no switcher reads, so it has no
row until its launch moves it ([Registered before launch](../002-architecture/integrating-an-app.md#registered-before-launch));
none is held today.

Running locally, every link between the sites stays on this machine: `siteUrl` gives each site its
port block's first port (`LOCAL_PORTS`: liveworkspace 3000, livediagram 3100, liveplanner 3200,
livedocuments 3300, livedesign 3400, livehuddle 3500, liveknowledge 3600, livesites 3700, livemanage 3800, as in the root AGENTS.md) whenever a dev server renders it
(`NODE_ENV=development`), and its live address in a build. The switcher, the landing page, the app
footers' liveworkspace links and the Explorer's cross-app items all read it.
A stack run in another port block (a verifier's) names its own addresses in `NEXT_PUBLIC_LOCAL_ORIGINS`
(`liveplanner.app=http://localhost:3650,livedocuments.app=http://localhost:3645`), which a dev server reads instead of
`LOCAL_PORTS` for each site it names; only loopback `http` origins count, anything else is ignored. A build never reads it.

Every app shows **the same switcher**: one copy, `SiteSwitcher` in `@liveworkspace/ui`
(`packages/ui/src/SiteSwitcher.tsx`), which each app's UI package binds to its app's prism (its own
`SiteSwitcher.tsx`), so a change to it is a change to all. All four apps have it. On a phone (below `sm`) the card hangs from
the logo, which every header sets on the 16px left gutter, and spans the screen to the right gutter
(`100vw` less both). It is never `position: fixed`: the headers' backdrop blur makes the header the
box a fixed child is placed in, which once put the card above the top of the screen.
