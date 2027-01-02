# Explorer Home

**Moved to liveworkspace's index (October 2026).** liveplanner's own Home (Most Used and Recent with its Within reach set, then What Happened, read from `/api/home`) is gone. `/explorer` and `/explorer/home` render the shared Explorer's Home view: the hero, then a dashboard ([One Explorer "Home's dashboard"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#homes-dashboard)): **Continue** (the item you last opened or made, large) and **Pinned** (up to six pins, from Pin to Home in any item's menu) side by side, then four movable widgets, **Recent**, **Inbox**, **Live Now** and **Most Used**, arranged with **Edit Layout**, where **Add Widget** also adds **My Cards**, a **Folder** or **Ask Knowledge** (none shown until added) and saved to your account (a guest's, to this browser). Each item shows once, Live Now claiming before Recent and Most Used, so an item edited in the past hour (by a teammate or an AI agent) shows in Live Now even when you opened it lately. Home has no timeline, no New section, no Spaces panel and no Shared With You Recently, read from the index.

## The hero

The shared Explorer draws Home's hero ([`@liveworkspace/explorer`'s `HomeHero`](../../../../packages/explorer/src/explorer/HomeHero.tsx)); liveworkspace.app's Explorer ([its shell](../../../../liveworkspace/apps/site/components/explorer/ExplorerShell.tsx)) gives it liveplanner's welcome (its words and starts, from the templates package's `welcome.json`) and liveplanner's Help article when the person came from liveplanner. Closing it is remembered per app in that browser. It is a band the page's full width, under the Explorer header and above the sidebar and Home's sections, on Home only. Its ground is a soft wash of the app's accent under a dotted grid, a hairline under it; in dark mode, the dark ground with a soft glow from the top. Its content sits in the Explorer's content width.

Top to bottom, left column:

- **Status pills**, two, each a link with a coloured dot, on the hero's top line: level with Help and the close
  (the same top, centred on them), so the greeting starts right under them. On a narrow phone the pills wrap or
  shrink beside the corner, never under it:
  - the person's plans: "1 plan" / "N plans" (every space the person is in, in this app: their [own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md) and each of their teams, each item counted once; not what was shared with them through a link), opening **their own space**, or for someone in a team, Search results narrowed to those spaces (`space:mine,team:…`); a
    green dot. The count is one request of up to 200 items, made only while the hero shows; past that it reads "200+ plans";
  - the Inbox: "Inbox is clear" when nothing open is assigned to the person, else "N open in your Inbox", the
    sidebar's Inbox count ([Inbox](inbox.md)), opening the **Inbox**; a sky dot.
  - A pill is drawn once its count is known: never "0 plans" while the lists load or after the count failed to, nor
    "Inbox is clear" for an Inbox that has not loaded or failed to.
- **The greeting**, the page's `h1`: "Good morning,", "Good afternoon," or "Good evening," by the reader's local
  hour (5 to 11 morning, 12 to 17 afternoon, else evening), then "what are you planning today?". Large display type
  (about 56 px on a desktop, 36 px on a phone), extra bold, tight tracking. The tab's title stays **Home**.
- **The lead**: "Jump back into what you use most, or start something new."
- **The search field**: the Explorer's search drawn large (60 px high, a 2 px accent edge and a soft glow), with
  **New Plan** as a solid button inside its right end. On Home it is the only search field: the header's is not
  drawn, so the page never shows two. It is a launcher: a click, a tap, Enter or typing opens the
  Search panel with what was typed in its field, the caret after it (Work Tracker 1574).

Beside the field (from `lg` up) or under it, the hero shows **what a plan can hold**: a **Board**, a **Sheet**, a
**Dashboard** and a **Form**, each a small picture in liveplanner's violet with its name, laid out as every app's are
([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md) "What you can make, on Home's hero"). Each opens **Start Planning on its category**, with nothing made until the person picks (Work Tracker 1617): the
Board on Boards (`/new?category=boards`), the Sheet on Spreadsheets (`sheets`), the Dashboard on Dashboards
(`dashboards`) and the Form on Forms (`forms`). Back returns to Home with nothing made; a pick makes the plan and the
pick on its first tab ([New project route](../007-editor/new-project-route.md) "Start first"). **Nothing is fetched** to draw them.

**It comes and goes with Home.** Leaving Home for another Explorer page folds the hero away (its height to nothing as
it fades), and the page under it slides up; returning to Home unfolds it again, over the `long` motion token
(250 ms). Landing on Home from outside the Explorer shows it at once. Under reduced motion it appears and goes at
once. While folding away it takes no focus.

The hero's top right holds Home's **Help** link ([Contextual help links](../018-help/contextual-help-links.md)). On a
phone (below `sm`) the sections bar above the hero opens the sidebar's drawer, and the hero has no menu button of its
own ([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md) "The sidebar", On a phone).

## Previews

Every plan's card on Home (Continue, Pinned, Recent, Most Used, New, a Folder widget) and in the Explorer's lists shows
a small picture of its content, its first tab as it looks: a board's columns and cards, a sheet's grid, a form's
questions (Work Tracker 1645), so plans can be told apart at a glance.

- **Synced plans** show the preview liveworkspace's media service draws and keeps for them
  ([previews.md](../../../../liveworkspace/docs/specs/006-media/previews.md), [Project snapshots](../006-project/project-snapshots.md)).
- **Offline plans** have no server copy, so the browser draws theirs from the stored plan, with the same renderer the
  server and the exports use (`apps/editor/lib/offline/offline-preview.ts`): the first tab's canvas with its cards,
  Sheets with their cells, a Form tab as its form, once in light and once in dark. A Dashboard, or a tab with nothing
  drawn, shows liveplanner's logo (`LocalPreview`). A drawing keeps a small Offline mark on its corner (the crossed
  cloud), so an Offline plan still reads as one at a glance.
- **Drawn lazily and kept.** A drawing is made after a write to an offline plan has settled (two seconds of quiet), on
  an idle moment, and once per page load for any offline plan whose kept picture is older than the plan, one at a time
  off the page's critical path. Each is kept in this browser's preview store
  (`@liveworkspace/explorer/this-browser-previews`, IndexedDB, at most 200 per app, each at most 512 KB), where the
  Explorer on liveplanner's own address (liveworkspace's build, which can't run liveplanner's renderer) reads it too.
  A card asks for its picture only once it scrolls near the screen and never waits on it: it shows the liveplanner logo
  until the kept one is read, then the read picture from a page-wide cache. The editor's Explorer panel, which runs
  liveplanner's code, also draws a missing or stale one when its card first shows (`ThisBrowserHost.drawPreview`).
- A plan deleted, synced to the account or cleared from this browser drops its kept picture with it.

## Hiding the banner

Next to Help, wherever the hero puts it (the right end of the pills' row below `lg`, the wide top right from `lg`, level with the pills either way), sits a **close** (an ×
button named and tooltipped "Hide Home Banner"). Pressing it hides the hero for good, as the synced `homeBanner`
preference set to `false` ([User preferences](../007-editor/user-preferences.md)), on every device the person signs
in on. It folds away as it does on leaving Home. **Settings > Explorer > Show Home Banner** turns it back on.
Either flip reports `UI / Toggled / HomeBannerOff` or `HomeBannerOn` before the preference is written.

With the banner hidden, Home is drawn like every other Explorer page: the header's search field is drawn on Home too,
and Home takes the ordinary page header (the title "Home" and its Help link), so it keeps its `h1`.

## What Happened (retired)

Home's What Happened section, what other people did to the items the person could open, is retired with the
Timeline (November 2026, [History](history.md)): what happened to one item is its History.

Telemetry, through the Explorer's `onHome` prop (the workbench frame's `app/embed/workbench/ExplorerHost.tsx`):
`Home·Loaded·Retry` (a failed read of Home tried again) and `Home·Selected·MostUsed` / `Recent` / `SeeMore` (a card
opened from Most Used or Recent, or See More followed, in the frame; the Explorer page counts its own picks, so one pick is
one event). The What
Happened events (`Home·Selected·WhatHappened`, `Home·Selected·SeeTimeline`, `Home·Opened·Group`) are no longer sent.

What liveplanner still does is say when a plan is opened: the editor records the open with the index (`POST /items/:id/open`, debounced there to one write a minute) when it loads the plan. The index keeps the time for Recent and counts the open on that day for Most Used (opens over the last 14 days), and Most Used and Recent reads both in one request.

The plan is [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md); the calls and types are in [one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Items". The Explorer that shows it is the shared package, [`@liveworkspace/explorer`](../../../../packages/explorer/README.md).
