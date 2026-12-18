# The Sync and Sign In screens

Whenever something needs the open item synced to our servers, or needs the person signed in, every app shows one of
two screens, the same in every app and for every tool: **Sync This <Item>** and **Sign In to Continue** (Thomas,
2026-12-18: one Sync screen and one Sign In screen everywhere, split advert). Before, each tool drew its own small
gate (Share's "This Canvas Is Offline", History's "Sign In Needed", Ask AI's "Sign In to Ask AI"), each a little
different. Now there is one of each, and each reads almost as an advert: it says what asked, and lists what the person
gets by syncing or signing in.

## Where it shows

- **Share** on an item kept Offline (each app's offline-mode.md "Sharing a document kept Offline").
- **Automations** on an item kept Offline, or for a guest ([automations.md](../018-automations/automations.md) "Who may
  do what").
- Every gated tool in Tools ([footer-tools-menu.md](../004-index/footer-tools-menu.md) "Always there"): History,
  Walkthroughs, liveplanner's Subscribe to Calendar and Email to Board.
- The AI tools for a guest: Ask AI ([ask.md](../020-ask/ask.md)), livediagram's Draw with AI, liveplanner's Plan AI,
  livedesign's Model AI, livedocuments' Describe.

Opened on its own it is a modal; opened from Tools it is drawn inside Tools, as every tool is.

## What it shows

One screen in two halves, each kind with its own words.

**The brand panel** (left on a desktop, on top on a phone and inside Tools): the brand blue (a step darker in dark
mode) with faint concentric circles in its bottom right corner, in white type:

- **The glyph**, in a 52 px rounded tile: a cloud with an up arrow for Sync, a person for Sign In.
- **What asked**, one small line: "**Share This Canvas** needs this canvas synced first." or "**Draw with AI** needs
  you signed in.", the tool's name in bold.
- **The title**: "Sync This Canvas" (the app's noun: Canvas, Plan, Document, Design, Space, Knowledgebase), or "Sign In
  to Continue".
- **One line**: "Right now it is saved only in this browser. Sync it to livediagram for all of this." or "Sign in, or
  make a free account in under a minute, for all of this."

**The white side** (dark: slate):

- **What you get**: a small eyebrow, then the benefits, each a brand check in a small round tint, a bold name and one
  line.
- **The buttons**, at the foot, full width and 48 px tall: the main one ("Sync Canvas", or "Sign In or Create
  Account"), then **Not Now**, a bordered secondary button that closes the screen.
- **A small note** under them, centred: "You can take it offline again any time." (a lock), or "Free to start. We email you a code, no
  password." (a mail glyph). Each note stays on one line at the narrowest the screen is drawn (Thomas, 2026-12-18):
  the words are kept short rather than the type made smaller.

**Help and the close**, top right of the white side on a desktop and of the brand panel on a phone (there in white):
Help opens the Offline Mode article for Sync, and Guest or Account for Sign In. Inside Tools neither shows: Tools' band
has the way back.

## What each kind lists

Sync, in every app:

- **Share a Link**: send a link to view, comment or edit.
- **Edit Together Live**: see everyone's cursors and changes as they happen.
- **On Every Device**: open it anywhere you sign in, not just here.
- **Never Lose a Version**: History and snapshots take you back any time.

Sign In:

- **The app's AI**: what that app's AI does for you (livediagram: "AI That Draws for You", Draw with AI and Ask AI on
  every canvas; liveplanner: Plan AI and Ask AI; livedesign: Model AI and Ask AI; livedocuments: Describe and Ask AI;
  livehuddle and liveknowledge: "Ask AI and the AI tools on every <item>"). Left out while the person has No AI on
  ([ai-keys.md](../003-accounts/ai-keys.md) "No AI").
- **Your Work Everywhere**: your <items> follow you to every device.
- **Share and Work Together**: invite people to view, comment or edit live.
- **History and Walkthroughs**: go back to any version, or record a walkthrough. livehuddle has no walkthroughs, so
  there it is **History and Snapshots**: go back to any version, or keep a snapshot.

A caller may hand its own list where one of these does not apply to it.

## How it behaves

- **Sync** runs the app's own sync in place: the button says "Syncing…" and nothing closes the screen while it runs
  (Not Now, the close, Escape, the backdrop and a phone sheet's swipe are all held). Done, a toast says so ("Synced.
  Your canvas is on livediagram now.") and whoever opened the screen goes on to what asked, in its place (inside Tools
  the tool opens where the screen was). A failure says why in red under the buttons, and the button is ready again.
- **Sign In** goes to the app's sign-in page, coming back to this very item (with the tool asked open, where the tool
  can be asked for in the address).
- **Not Now** closes it, as the close does.

## Sizes

- **Desktop**: a modal 820 px wide, corners of 24 px; the brand panel 330 px (Thomas, 2026-12-18: a little wider for the proportions).
- **Phone**: the phone drawer, the brand panel on top under the grab handle, the list and the buttons below, full width.
- **Inside Tools**: the stacked form, the brand panel a rounded card inset from Tools' edges, filling the tool's width.

Light and dark both. It has no entrance of its own beyond the dialog's, so Reduce Motion changes nothing here.

## Where it lives

One component in the workbench (`packages/workbench/src/components/gate/`), its words in the workbench's gate copy
(`lib/tool-gate-copy.ts`), the one source of every word above. No app keeps a copy; each hands in its sync, its
failure words, and a list of its own only where a benefit does not apply.
