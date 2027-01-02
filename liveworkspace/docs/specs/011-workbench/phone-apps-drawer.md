# The phone's top row: the logo and the Apps drawer

Every editor floats two cards across a phone's top: the menu card at the left (the app's logo, which opens the Explorer
panel on a computer, an app's mode switch), the palette strip beside it, and a corner card at the right with Call, Share, Copy,
Present, the approval's badge and the account. On a 390 px phone the corner card took a third of the row, its buttons
were glyphs alone, and the palette strip scrolled after three tools. Owner, 2026-11-24 (Work Tracker 1407, the approved
"Phone Editor Header" design): one header card, everything else in a drawer.

## The rule

On a phone (`PHONE_MEDIA_QUERY`: narrower than 640 px, or a touch screen under 500 px tall; the `phone:` variant), in
every editor (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites):

1. **The menu card holds the app's logo alone, and the logo is Apps.** The logo (the app's prism, `BrandMark`) takes
   the menu card and opens the Apps drawer; its accessible name is **Apps** (with the Inbox's count, below).
   An app with a row of its own (livemanage) may stand its wordmark beside the mark, in the same button
   (`phoneWordmarkClassName`).
   There is no separate Apps button (Work Tracker 2023, Thomas 2026-12-28: "I want the logo which currently opens the
   explorer panel to open the grid menu, and then not ever show the explorer panel on mobile. This means we can remove
   the grid menu"). An app's mode switch (livediagram's) leaves the top row for the drawer (**The app's section**,
   below), so the card holds the logo alone. liveplanner's menu card keeps a maximised element's name after it
   (`MenuNameSlot`), as it does today.
2. **The top-right corner card is not drawn.** Its actions move to the Apps drawer, and the palette strip takes its
   width: the corner card's room (`--corner-card-room`, `--corner-card-span`) is cleared and `CORNER_CARD_EVENT` sent,
   so the strip (and liveplanner's header band) re-measures in the same commit. liveknowledge's top row drops its
   right-hand actions slot the same way. **livemanage keeps them in its row**: it has no palette, so its 56 px top row
   has the room, and `EditorCornerActions`' `phoneRow` draws Share and the account there, as 44 px glyphs in the card's
   own tones, where the app puts it. The drawer keeps its entries. A guest's row has Sign In alone: the menu beside it
   on a computer is the drawer's. Off by default, so no other app's phone changes.
3. **The logo opens the Apps drawer**, the shared `PhoneDrawer` ([phone-drawers.md](phone-drawers.md)): its handle,
   scrim, Escape, focus kept inside and handed back to the logo when it closes. Pressed, the logo wears the open look
   (`aria-expanded`), as the logo does on a desktop.
4. **No Explorer panel on a phone.** The panel never opens on a phone, from any control or request: the logo opens the
   drawer instead, and the Rename command's and the Share legend's Team stop's requests to open it
   (`useRenameCurrentRequest`) lapse there, as they do where a frame withholds the panel. Each editor withholds the
   panel on a phone (`useExplorerPanelWithheld`, the hook that also closes one left open when a window narrows into a
   phone), so it is neither mounted nor opened. The Explorer itself is the drawer's **Explorer** tile, straight to the
   liveworkspace Explorer on the item's place, where the item is renamed, moved, shared and found. Nothing else lived
   only in the phone's panel: tabs are the tab bar's, liveknowledge's pages its Pages drawer, History the footer's
   Tools.
5. **Bigger targets.** The menu card and the palette strip grow from 36 px buttons in about 48 px cards to **44 px
   buttons in 56 px cards**, 14 px corners, 6 px from the screen's sides and from each other. liveknowledge's top row is
   56 px on a phone already.
6. **Desktop and tablet**: from the phone breakpoint up the menu card leads with the app's logo, a button that opens
   and closes the Explorer panel (Work Tracker 2042: the hamburger beside it is gone, and the logo no longer goes to
   the Explorer page; the panel's header has **Open Explorer** for that), and the corner card keeps its place.
   Whatever follows the logo in the menu card (a tab's name, the mode switch) stands 8 px clear of its wash, the
   strip's own gap, so neither the wordmark nor the hover and open wash ever touches it (Work Tracker 2052, owner
   2026-12-29: "we need a little spacing after the liveplanner logo between it and the tab name, they touch"); an empty
   name slot leaves no gap.

The footer's Inbox bell stays as it is.

## The Apps drawer

From the top:

- **Header.** The app's logo (40 px), the item's name (one line, cut with an ellipsis) and under it the app and who can
  see it: `livediagram · Shared`, `liveplanner · Shared and Team`, `livedocuments · Private` (the Share button's own
  visibility words, `shareStatesLabel`). A round 44 px **Close** at its right, the one every modal and drawer wears
  ([close-button.md](../022-interface-design/close-button.md)).
- **The app's section.** A control the top row no longer holds leads the drawer, under the header: livediagram's
  editor mode switch, as **Editor mode** over the three modes side by side (Diagram, Draw, Workshop), each 44 px tall
  with its tinted glyph and name, the current one raised and marked (a radio group; one press switches, and closes the drawer first, as a tile that
  acts does, so the new mode shows). The menu card
  publishes it while on a phone (`usePhoneAppsSection`); an app with none shows no section, and nor does a viewer who
  may not switch (a Participant, a Viewer, a locked tab).
- **Selection mode, beside it** (Work Tracker 1989, Thomas 2026-12-19: "on mobile move selection mode into the Grid
  icon next to the logo, like we do the mode, only show the items I can enter into at that time, nothing disabled").
  In every editor whose palette strip has a selection mode (livediagram, livedocuments, livedesign), a phone's strip
  no longer leads with its selection-mode picker while the Apps drawer is offered: the drawer shows it as a second
  section, **Selection mode**, under Editor mode (Editor mode always first). Its tiles are the editor mode's own
  (44 px tall, glyph in a 24 px well and name, three to a row, the current one raised on the same slate well), in a
  radio group: one press switches the pointer and closes the drawer. Only the modes the person can enter now are
  listed: those their role gives (a Participant's look, point and move), the tab offers (none on an event-storming
  board or a model tab, where the strip has none either) and the canvas allows (an empty canvas offers Select and Hand
  alone); none is ever shown disabled. Zen, an action rather than a mode, closes the list as a button of the same
  look. With no drawer (a workspace frame's Back in its place), the strip keeps its picker. Desktop and tablet are
  unchanged.
- **A grid of tiles**, three to a row, each 84 px tall with its glyph over its name. A first row of fewer than three
  shares the width between its tiles, so two tiles never leave an empty third cell (and a later row keeps the first
  row's columns). In this order, and **only where the app and the viewer's role offer the action today** (no dead
  tiles):

  | Tile | Shown when | Does |
  | ---- | ---------- | ---- |

| Explorer | Always | Straight to the liveworkspace Explorer on the item's place (`explorerItemHrefHere`), no panel; the account menu's Explorer label and four-tile icon (`@liveworkspace/account-menu/explorer-item`, Work Tracker 1877) |
| Call | The app has Start a Call Here and the viewer may start one, or a call is live | Opens the Start a Call sheet, whose Start Call starts it in its own tab, or joins the live one (**Join Call**, `3 in Call`) |
| Share | The corner card would show Share (an Editor who may share, hydrated, no welcome) | Opens the Share dialog |
| Present | The corner card would show Present | Starts the presentation |
| Copy Link | The item has an address others can open (not an Offline item) | Copies the page's address and says so in a toast |
| Make a Copy | The corner card would show Copy (a visitor) | Duplicates the item into the viewer's own files |
| Inbox | A signed-in account, in an app with an Inbox (not livehuddle) | Goes to the Explorer's Inbox page; a red count while it has unread items |
| Feedback | The editor has Send Feedback (its footer's, which a phone's bar leaves out, is mounted) | Opens the Send Feedback window ([feedback.md](../007-community/feedback.md)); a smiley glyph |

- **The item's own actions are tiles too.** What an app adds to its corner card beyond these (the approval's badge,
  livedesign's Prototype, liveplanner's Preview and Share Form while a form tab is open, which then stand in for Share,
  livehuddle's call-about-an-item card) follow the tiles in the same grid, each drawn as a tile: its glyph (24 px) over
  its name, 84 px tall, keeping its own tone (the approval's tint and ring). So livedesign's wireframe tab reads
  Explorer, Share, Prototype as one full row, where Prototype used to be a small text button under two tiles and an
  empty cell. Pressing one closes the drawer, as any tile that acts does (owner's design call delegated, 2026-12-11; the options are in the round 12 design log).
- **A divider, then the Account row**: the account's picture (or initials) in its own colour, **Account**, and
  **Settings, theme and sign out** under it. It opens what the account control's Account item opens (Settings on its
  Account category, where Sign Out lives). Signed out it is **Sign In**, which returns here after. While the session
  is still loading there is no row.

A tile that navigates (Explorer, Inbox) is a link; a tile that acts closes the drawer first, so what it opens (the
Share dialog, a toast) is not under the scrim.

## The unread dot

While the Inbox has unread items, the logo wears an 8 px red dot at its top right, ringed in the card's fill, and
its accessible name carries the count: **Apps, 3 in Inbox**. The Inbox tile shows the count (`99+` past 99). The count is
the one `useEditorInbox` already reads for the hamburger's badge, so nothing new is fetched.

## Share roles

The drawer shows a person what the corner card showed them. An **Editor** who may share: Explorer, Call, Share,
Present (where the app offers it on a phone), Copy Link, Inbox, Feedback. A **Participant** or **Viewer** on a share
link: Explorer, Call only to join a live one unless their account may start one, Copy Link, Make a Copy where the app
offers it, Inbox when signed in, Feedback. A **guest**: Explorer, Copy Link, Feedback, and Sign In.

## Performance

No new request: the drawer reads the corner card's own props (published to a module store by the same component that
drew the card), the call store and the Inbox count the menu card already reads. The store tells the logo only
when what the drawer would show changes (a key of its tiles and words), not on every editor render; the open drawer
alone listens to every change. The drawer renders only while open, through the `PhoneDrawer` already in every editor's
bundle. On a desktop nothing is published and nothing new renders.
