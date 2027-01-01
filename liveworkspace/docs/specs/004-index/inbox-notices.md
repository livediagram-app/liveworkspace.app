# Inbox notices

Someone working in one item only learned about a new Inbox row (a mention, a card handed to them, someone asking to
get in) by opening the Inbox. An Inbox notice puts it on screen while they work: a small card in the editor, saying
what arrived and from whom, with a link to it. The Inbox itself is unchanged ([one-explorer-contracts.md
"Inbox"](one-explorer-contracts.md#inbox)); notices are a way of hearing about its new rows.

## Who sees them, and where

- **Every editor with an Inbox** (livediagram, liveplanner, livedocuments, livedesign; not livehuddle, which has no
  Inbox, `appHasInbox`), for a **signed-in account**. A guest has no notices: their own moves can't be told from
  anyone else's without an account id.
- Only the person's own Inbox: the rows come from their own `GET /inbox`, which lists only items they can reach. A
  notice shows nothing that row does not, so it never names an item the reader can't see, whatever their role on the
  open item (Viewer, Participant or Editor alike).
- Not in Zen mode, an embed or the workbench frame: the editor's menu card (the Explorer button) is not drawn there,
  and the notices go with it. The rows wait in the Inbox and its count.

## On opening a file

Opening a file does not list what arrived while the reader was away: one short notice counts what waits (the owner,
2026-12-15, Work Tracker 1864: "I want it simpler like 'You have X unread inbox items', Open Inbox").

- It reads **You have 3 unread Inbox items** (**You have 1 unread Inbox item** for one), with the Inbox icon,
  **Open Inbox** beside the words and the close button, all on one row (the owner, 2027-01-01: "it's got plenty of space
  to be wider"), whatever the count. No quote, no who, no place. On a phone narrower than the row, the words wrap beside
  the button.
- The number is the Explorer button's count ([The count](#the-count)): what waits on the reader and is unread, over
  every app's rows. **Open Inbox** opens the Inbox at the newest of those unread rows (`/explorer/inbox?at=<key>` on
  this address, whose Inbox lists every app's rows).
- It is the editor's first Inbox read for the file (in a visible tab): at most once per file opened (a page, or a
  move to another file's address), never when nothing is unread, and not again for the count it last showed. That
  count is kept per person in this browser, so opening file after file with the same 3 waiting says it once; it is
  forgotten once the count is 0, so the next unread row is counted again.
- The rows that read would have notified (below) are seen at once, so none of them arrives a read later as a notice
  of its own.
- Everything else is as for a notice below: the toast stack, its 15 seconds, held by the pointer, focus or a dialog,
  announced once, Escape or Dismiss (`UI·Removed·InboxNotice`), Open Inbox (`UI·Opened·InboxNotice`).

From then on, while the file is open, a row that arrives notifies as below, naming who and what: news worth its
detail as it happens.

## What notifies

A row that arrives **while a file is open** notifies when it is **new to this browser**: its key at its time has not been shown, dismissed or read here
before. Each kind, and what it says:

| Kind           | When                                                                                                                                                         | Says                                                                       | Link                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------- |
| Mention        | a thread mentions the reader and its latest comment is someone else's                                                                                        | **Priya mentioned you** (or the assistant), the comment's first line       | the Inbox at the row |
| Comment        | a thread on the reader's item, or one they are in, where someone else wrote last                                                                             | **Priya commented** or **Priya replied**, its first line                   | the Inbox at the row |
| Assigned       | an open action or card assigned to the reader by someone else                                                                                                | **Bo assigned you a card**, its number and title                           | the Inbox at the row |
| Access request | someone asks for access to an item the reader manages ([request-access.md](request-access.md#in-the-inbox))                                                  | **Ana asked for access**, the item                                         | the Inbox at the row |
| Share          | a manager granted the reader's own request in the last 7 days (`shares`, below)                                                                              | **Ana shared it with you**, the item named below                           | the item             |
| Update         | a page the reader watches changed, someone else's change ([Watching](../../../../liveknowledge/docs/specs/030-knowledgebase/watching.md))                    | **Priya changed a page you watch**, the page and what changed (**Edited**) | the Inbox at the row |
| Call invite    | someone in a call about an item invited the reader ([Start a Call Here](item-calls.md#invites))                                                              | **Ana invited you to a call**, the item                                    | the Inbox at the row |
| Course         | a course in liveknowledge asks the reader to complete it, someone else asking ([Courses](../../../../liveknowledge/docs/specs/030-knowledgebase/courses.md)) | **Bo asked you to complete a course**, its title                           | the course           |
| Sign-off       | a learner asks the reader to sign off a Sign-off in a liveknowledge course ([Courses](../../../../liveknowledge/docs/specs/030-knowledgebase/courses.md))    | **Bo asked you to sign off**, what they confirm                            | the course's step    |
| Automation     | a rule's Notify step named the reader ([Automations](../018-automations/automations.md))                                                                     | **Weekly Check sent you a notice**, the text's first line                  | the Inbox at the row |

An Update notifies once per row, whatever its time: its row folds an hour of changes and its time moves with each, and
the reader hears it once (at most one notice a page an hour). A row whose kinds hold only `review_due` reads
**A page you watch is due for review**.

Each notice also names the item (and the tab, for a thread). Form responses, work the reader handed out and threads
whose latest comment is their own never notify: the reader's own actions are never news. Their assistant's ask, written
with their token, is the one exception: it asks them, the Inbox counts it, and it notifies as **Claude asked for your
response**. A row older than 24 hours
never notifies (a browser opened after a week away shows the Inbox's count, not a week of notices), and neither does
anything already in the Inbox when this browser first watches for this person.

A share has no row of its own in the Explorer's Inbox list (it asks nothing), so its link opens the item itself, in
its app. An access request's row (`r:<request id>`) is on the Inbox of the request's app, or on liveworkspace.app's
for an app with no Inbox (livehuddle).

### `shares` in the Inbox read

`GET /inbox` also answers `shares`: the reader's own access requests granted in the last `INBOX_SHARES_MS` (7 days),
newest first, on items they still reach through a live link and not in the Trash, each
`{ id, app, itemId, itemTitle, itemTeamId, sharedById, sharedByName, sharedAt }`. `sharedById` and `sharedByName`
are the `shared` event the grant wrote (its actor, and their name as accounts gave it then; null for a grant written
before names were kept, which reads **Someone**). The Explorer's list draws no rows from it.

## How the editor hears

The Inbox is read, not pushed: an index Durable Object or socket per person would be new infrastructure, and an
item's rows reach the index only when its outbox drains (at least 60 seconds apart,
[blueprints/inbox.md](blueprints/inbox.md)), so a push could beat a short read by seconds at most.

- **One reader per browser per address.** Every tab of one app address shares one read: a tab reads `GET /inbox`
  (every app, the default limit) at most every 30 seconds, and only when no other tab of that address read in that
  time (the time of the last read is kept in `localStorage`); the answer goes to every tab of the address signed in
  as the same person (never to another account's) over a `BroadcastChannel`. So the reads per hour are those of one tab however many are open.
- **Only while someone is there.** A tab reads only while it is visible and has had a key or pointer press in the
  last 10 minutes; coming back (visible again, focus, or the first press after a pause) reads at once when the last
  read is more than 15 seconds old. A browser left on a page overnight reads nothing after its first 10 quiet
  minutes.
- **The Explorer's Inbox listens too.** The Inbox's list and badge (`useInbox`, on the Explorer page and in the
  editor's panel's widgets) take each new answer: it becomes the list as it is, with no request of its own (the Inbox
  lists every app's rows, as the watch reads them). So the editor's count, the panel's Inbox link and Waiting on Me,
  and the Explorer's sidebar move together, live.
- A failed read keeps what was there; the next read is the next turn.

## How a notice looks

A notice in the toast stack, bottom centre ([Toasts](../016-notifications/toasts.md) "One place for everything that
pops up"): it stands on the tab bar, the dock and the bottom-right cluster as every toast does, above any toast on
show, and wears the toast's card (white or slate-900, its border and shadow): one row for the count on opening a file, stacked
for a row that arrives, which has a title and more under it. It never pops up at the top of
the screen (the owner, 2026-11-24: "there is an ugly inbox one that appears in the top of the screen, all toasts /
notifications should appear in the same place"). As wide as its words on a computer (a stacked one 20rem to 36rem, as every stacked card); on a phone it spans the screen with a 16 px
gutter. It takes no focus. While it shows it holds the notice slot, so a suggestion waits for it. The notice on opening a file
is the count alone ([On opening a file](#on-opening-a-file)); a row that arrives after reads:

- **One row**: the kind's icon, who and what as its title (**Priya mentioned you**), the comment's first line in
  quotes under it at the card's full width, where there is one (an `@handle` of the reader, of who mentioned them or
  of who wrote it reads as that person's name, **@Ada Quinn**, not **@ada-quinn**; anyone else's handle stays as
  written, as in the comment's chips), the item (› the tab › the element, or › the card, as its Inbox row names them,
  so rows on one canvas tell apart) in small text, and one action on the foot row: **Open in Inbox** (or **Open**
  for a share). A close button (**Dismiss**, with its tooltip) at the top right.
- **Several rows** that arrive in one read, or while a notice is still on screen, are one notice (a row arriving over
  the count on opening a file takes its place): **3 New in Your
  Inbox**, then up to three lines (each who and what, then the item, each a link to its own place), **and 2 more**
  past three, and **Open Inbox** on the foot row.
- Light and dark from the page's theme. It enters as a toast does (rises 8 px and fades in), and only fades with
  reduced motion (the system setting or the app's Reduce Motion).
- Announced politely (`role="status"`): a screen reader hears the notice's first line once, never twice, then
  how to reach its link ("Press F6 to reach Open Inbox.").
- **Never over a dialog.** While a dialog is open over the page (a modal such as Share, or a canvas modal such as
  livedesign's Start Making Pages), a notice waits: it is not drawn and its 15 seconds do not run. It shows when the
  dialog closes, with its full time.
- **Never over a start panel.** The editors' template start (livediagram's Start Diagramming and every app's like it,
  liveplanner's Start Planning) is not a modal, so the canvas's bars stay in reach and it carries no `aria-modal`;
  a notice waits for it all the same, as a dialog's does, and shows once it closes (`setStartPanelOpen`, the signal
  the tours and walking already wait on). Opening a new file shows the start, so the count on opening a file comes
  after the reader picks a template or closes it.

## How a notice goes away

- **Dismiss**, Escape while it has focus, or following one of its links.
- **On its own** after 15 seconds, held while the pointer is on it, focus is in it, or a dialog is open.
- **Opening the Inbox**: while the Inbox list is on screen (the Explorer page), every row it
  lists counts as read, and an open notice closes.

Whatever way it goes, its rows are **seen** in this browser: they never notify again, in this tab or any other of the
address, until they change (a new comment, a card handed over again). A notice dismissed in one tab closes in every
other tab of the address at once. Seen rows are kept per person in `localStorage`, bounded, and let go once the Inbox
no longer lists them. Another browser or device keeps its own: the Inbox's read state, which the index keeps
([inbox-reading.md](inbox-reading.md)), is a row's, not a notice's.

## The count

The editor's Explorer button carries the reader's Inbox count (the sidebar's rule, what waits on the reader and is
unread, [inbox-reading.md](inbox-reading.md#read-and-unread-kept-by-the-index),
[one-explorer-contracts.md "Inbox"](one-explorer-contracts.md#inbox), over every app's rows) as a small brand badge
at its corner, `9+` past nine, nothing at 0; the button's name says it ("Explorer, 3 in Inbox"). It moves with each
read. The Inbox lists every app's rows wherever it is shown (the owner, 2026-11-24, Work Tracker 1404, replacing the
editor's own-app count of 2026-11-19), so the count follows the list: the button, the editor's panel's Inbox link and the
Explorer page's sidebar draw one number, and a badge never counts a row the list leaves out. A row done from the Inbox's pane (resolved) leaves the
count at once and after a reload, while the index still lists it ([one-explorer-contracts.md "What the reading pane
can do"](one-explorer-contracts.md#inbox)).

## Telemetry

Through the editor's `track` (the workbench binding): `UI·Opened·InboxNotice` when one of a notice's links is
followed, `UI·Removed·InboxNotice` when the person dismisses it (Dismiss or Escape). Nothing on its own timeout.

## Not in scope

- Read state across devices, snooze, or a setting to turn notices off (the editor's Show Notifications preference
  quiets toasts, not these).
- Desktop (system) notifications, sound, or the browser tab's title.
- Notices on the Explorer page itself: the Inbox is there.
