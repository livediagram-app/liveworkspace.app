# Start a Call Here

**Start a Call Here** opens a livehuddle call about any item, in any app, in a new browser tab (Work Tracker 1367). Teams
discuss a diagram, a plan or a document on a call in another tool, then lose what they decided. livehuddle is the
meeting app, but a call only started from livehuddle. Here the call starts from the work, the people who open the work
see it is on and join it, and what was decided lands where it belongs: the summary in a knowledgebase, the actions in
a plan, and both listed on the item.

The platform holds what every app would otherwise build again: the call's record, who may start and join it, the live
count every open editor shows, the invites, the summary's page and the item's Meetings, and the button, the pill and
the Meetings list themselves (one copy in `@liveworkspace/workbench`). livehuddle holds the call (its Space, its audio,
video and screen share) and the Wrap Up ([Calls from other apps](../../../../livehuddle/docs/specs/012-collaboration/calls-from-items.md)).
Where each app's button sits is that app's spec (`<app>/docs/specs/013-workspace/start-a-call.md`).

## Names

- The **item** is what the call is about: a diagram, a plan, a document, a design or a knowledgebase. livehuddle's own
  Spaces start no calls this way: a Space is a meeting already.
- A **call** is a livehuddle Space made for one item, with a Participant link that lets its people in, or the host's
  **Calls Space** when they chose one ([below](#your-calls-space)). It is **live** while anyone is in it.
- A call **opens as a Space** (the 3D Space, walking and proximity) or **as a Meeting** (livehuddle's plain grid call,
  [Meetings](../../../../livehuddle/docs/specs/012-collaboration/meetings.md), Work Tracker 1937). A **new-Meeting
  call** is one made in A New Meeting: a Space made by Call like any, whose one tab opens as a Meeting. The word
  "Classic" is never shown.
- The **host** is the account that started it. A Space made for the call is theirs, in their own space, named
  "<item title> Call", and **made by Call**: a mark on the call's record, which only the index sets, and only on a
  Space it made for that call. A Space made by Call goes to the Trash when its call ends ([When a call
  ends](#when-a-call-ends)).
- A **meeting** is a call as the item remembers it: when it started and ended, who was in it, its summary page and the
  plan its actions went to.

## Starting

**Call** sits in the editor's top-right corner card, first, before Copy and Share. Its hover card reads "Start a Call
Here: choose a Space or a Meeting, then a video call about this <noun> opens in a new tab. Everyone who can open it
sees the call and can join."

- **Pressing Call asks first** (Work Tracker 1470). A call never starts by accident: Call opens the
  [Start a Call popover](#the-start-a-call-popover), and only its **Start Call** starts one.
- **Start Call** opens a **new browser tab** in that press (an empty one, so no pop-up blocker stops it), and the index
  answers with the call's address, which the tab then goes to. The call never opens inside the item's tab (owner,
  2026-11-22).
- **One call an item.** While a call about the item is live, pressing starts nothing new: the person joins that call.
- **A Document Room with the item on its wall** (Work Tracker 1427). A Space made for the call is livehuddle's
  [Document Room](../../../../livehuddle/docs/specs/012-collaboration/virtual-office-template.md#document-room)
  (`ITEM_CALL_TEMPLATE`, `document-room`): a medium meeting room round one large table with a big wall Screen at its
  head (Work Tracker 1608), and the item already on the Screen, each
  person seeing it with their own access. The index asks the template door for it with `screen: {app, itemId, name}`
  ([kits.md](kits.md) "The apps' door"). A call in a Calls Space leaves that Space as it is.
- **A new Meeting** (Work Tracker 1937; what Call starts by default since Work Tracker 2032, [Your Calls
  Space](#your-calls-space)). A call started in A New Meeting is made the same way, by the same door, but
  from the starter's [room for new Meetings](#the-room-behind-a-new-meeting), Team Pod until they choose another, with
  `opensAs: 'meeting'`, so its tab carries `opensAs: 'meeting'` as `/new?as=meeting` makes one. The item is the
  Meeting's own pinned tile ([Calls from other
  apps](../../../../livehuddle/docs/specs/012-collaboration/calls-from-items.md) "The item in a Meeting"), and on the
  room's Screen where it has one. Everything
  else is a new-Space call's: the same call row and Participant link, made by Call, named "<item title> Call", the
  item's pill, Join, Meetings, Invite, Wrap Up and the Trash when it ends. The starter and everyone who joins from
  the item land in the Meeting view; **Go to Space** there reaches the room.
- **Items a Screen can't show** (a livesites site, a livepeople person) start their calls just the same, with nothing on the Screen.
- The call's tab is named for the item, so pressing Call or Join again brings the open call's tab to the front instead
  of opening another, and **Open Item** in the call brings the item's tab back.
- The tab enters the call through livehuddle's no-click sign-in (`/api/auth/silent?return=<the call's address>`,
  [Signing in without a click](../003-accounts/accounts.md)), so someone signed in to liveworkspace arrives in the call
  signed in, with their own name, even on their first visit to livehuddle; a guest comes straight back as a guest.
  The call's address is a share link (`?s=`), which a page's own no-click sign-in never bounces, so the tab asks first.
- **Who may start one**: anyone who can open the item, at any level (an Editor, a Participant, a Viewer, a holder of a
  tab's link), signed in to an account: the Space needs an owner who keeps it. A guest is offered Join once a call is
  live, never Start.
- If the index can't make the call, the new tab closes and a toast says "Couldn't start the call. Try again."
  Pressing again uses the Space the unheard start made, if it made one ([Trying again](send-to.md#trying-again)).
- With a [Calls Space](#your-calls-space) chosen, the call starts there instead of in a new Space.

### The Start a Call popover

The popover opens under Call, right-aligned to it, in the look of Share (the meeting hero band, the same buttons and
radius); on a phone, from the Apps drawer's Call tile, it is a sheet rising from the bottom edge.

- **Header**: the meeting art's band, "Start a Call", and "About <item title>".
- **Where to Meet**: one choice, as a list of rows, each a native radio so the arrow keys move between them:
  **A New Meeting** ("A plain video call, the <noun> pinned large") first, **A New Space** ("Made for this call,
  named after the <noun>") under it (Work Tracker 2032: the default first), then the person's choosable livehuddle Spaces (the [Calls Space](#your-calls-space) picker's list: owned or the team's, most recently changed first), each
  with its preview, its name and "Your Space" or "Team Space". A search field shows from 7 Spaces; the list scrolls
  inside the popover.
- **Preselected from the setting.** The person's **Calls Open In** is chosen when it opens, its Space marked "Your
  Calls Space" (A New Meeting, marked "Default", when it is unset; A New Meeting, marked "Your Choice", when the
  setting is A New Meeting for Each Call; A New Space, marked "Your Choice", when it is A New Space for Each Call). A setting that is Unavailable leaves A New Space chosen and says so
  ("Your Calls Space isn't available, so a new Space is chosen.").
- **For this call only.** Choosing another row changes only this call: the setting is never written. Under the list:
  "For this call only. Change where calls open in Settings › Calls."
- **Start Call** (the primary button, last) starts the call as above with the chosen row: A New Space starts it in a
  new Space even when a Calls Space is set; A New Meeting starts a [new-Meeting call](#starting) whatever the
  setting says; a Space starts it there, checked as any Calls Space is
  ([below](#your-calls-space)). Enter in the popover is Start Call. **Cancel**, Escape, the close, or a press outside
  it closes it with nothing started.
- **While the Spaces load** the rows they will fill pulse, and A New Meeting, A New Space and Start Call already work; a list kept
  from an earlier open this page shows at once and is read again behind it. **A list that can't load** says "Your
  Spaces couldn't be loaded." with Try Again, and Start Call still starts in the chosen place (the setting's Space,
  named "Your Calls Space", A New Meeting or A New Space). **No Spaces** shows A New Meeting and A New Space alone and "Make a Space in livehuddle to
  meet in it."
- **Starting**: Start Call says "Starting" and is disabled until the index answers; the popover closes once the tab
  is open, and the toasts are those above.
- **Join is not asked.** While a call about the item is live, the pill's Join opens it at once: the call has its
  Space already, and there is nothing to choose.
- **Who sees it**: whoever may start a call (an account). A guest sees what they saw before: Join while a call is
  live, nothing otherwise.

## Your Calls Space

**Calls Open In**, in Settings › **Calls** (an account category, [site.md](../010-site/site.md#settings)), picks where
a person's Call opens (Work Tracker 1409). It is one setting on the account, the `all` scope's `callSpace`
([accounts.md](../003-accounts/accounts.md#scopes)), so it follows them to every app and every device.

The panel lists **A New Meeting for Each Call** first, **A New Space for Each Call** beside it, then the person's
Spaces (Work Tracker 2032).

- **A New Meeting for Each Call** (Work Tracker 1937) is the default, and what an unset setting means (Work Tracker
  2032; before it the default was A New Space): "Default. Each call is a plain video call, the item pinned large."
  Picking it stores `@meeting` (`CALL_SPACE_MEETING`), a value no Space id can be (an id has no `@`), so it is still
  one choice on the one key. Unset, or any stored value that is neither `''`, `@meeting` nor a Space id, reads as it.
  The popover preselects A New Meeting for it, and Call starts with `{meeting: true}`.
- **A New Space for Each Call**, beside it: "Each item gets a Space of its own, named after it." Call makes a Space for
  the item as above. Picking it stores an **empty choice** (`''`), never a deleted key: each editor lays the account's
  settings over its own saved copy, so only a value overwrites a Space an editor still holds from before. The empty
  choice has been what picking it stored since the setting existed (Work Tracker 1409), and nothing else writes it, so
  it marks a person who chose a new Space: they keep it when the default changes, while an account that never chose
  (no key) moves to A New Meeting. No stored value is rewritten.
- **One of my Spaces**: the picker lists the person's livehuddle Spaces they can choose, each with its name, its
  preview and whose space it is in (Yours, or a team's), the most recently changed first, at most
  `CALL_SPACES_LISTED` (200). A Space can be chosen when the person **owns it or it is their team's** (they reach it as
  its owner or a member, never through someone's link), and it is out of the Trash and Archived.
- **Starting.** The editor sends the Space chosen in the [Start a Call popover](#the-start-a-call-popover) with the
  start (the setting's, unless the person picked another for this call). The index checks it again as the person, at that
  moment: owned or the team's, livehuddle's, not trashed or archived. Then the call starts in it: the item's call row
  points at that Space, the room is told the call's id, and the tab opens the Space. Everyone who joins from the item
  lands in the same Space. The Space keeps its own name; nothing in it is changed or moved.
- **One call an item still holds.** A live call about the item is joined, never restarted, whatever the setting says.
- **A Space holds one item's call at a time.** When the chosen Space is in a live call about another item, the call
  gets a Space of its own, as A New Space does, and a toast says "Your Calls Space is in another call, so this call
  has a Space of its own." The other call is never taken over.
- **People already in the Space**, working or meeting with no call, are in the call once it starts: they count in the
  item's pill, and the item's readers can join them. Choosing a Space is choosing to meet there.
- **Unavailable.** A Space that was deleted, archived or trashed, or that the person can no longer choose (they left
  the team, the Space changed hands), is skipped: Call makes a new Space as A New Space does, and a toast says "Your
  Calls Space isn't available, so this call has a new Space. Choose another in Settings › Calls." Settings shows the
  choice as **Unavailable** with the same reason, until another is chosen.
- **Who gets in.** Joining is the same as for any call: the index hands the way in only to someone it has just found
  can read the item. The way in to a Calls Space is **one link of its own for calls**, a Participant link the index
  makes on the Space the first time and reuses after, which stops working `CALL_SPACE_LINK_DAYS` (7) days after the
  latest call there started. So someone who joined one call can't come back to the Space for good: the Space's own
  roles and links decide that, as before. The link shows in the Space's Share like any other, so its owner can stop
  it sooner. Settings says so under the picker.
- **When a call there ends.** A Calls Space is used for other things too, and its owner is often in it, so a call
  there ends in one of two ways (Work Tracker 1544), and then the Space is a plain Space again:
  - **By itself**, once it has been live and has stood empty for `ITEM_CALL_START_GRACE_MS` (2 minutes): people back
    in the Space later are not that item's call.
  - **On demand**: **End Call** in the call's corner card ([Calls from other
    apps](../../../../livehuddle/docs/specs/012-collaboration/calls-from-items.md) "What the call shows") ends it at
    once, people still in it. It is the host's, or an Editor's of the Space (its owner, a teammate who edits it). Asked
    first: "End the call about <item>?" Everyone stays in the Space, meeting on as in any Space; only the call about
    the item ends.
- **What ending does.** The meeting **lets go of the Space**: it stays on the item's Meetings with when it ran, who was
  in it, its summary and its plan, but no longer points at the Space, as a meeting whose Space was purged (it can't be
  joined again). The item's pill goes back to Call. The Space's room drops the call's id, so it tells the index
  nothing more, and everyone in the Space sees the item's card (Open Item, Invite, Wrap Up, End Call) go; nobody is
  told "This call is about" that item again. Nothing in the Space is changed, moved or deleted: its Screens, walls and
  links stay. The call link keeps working until its week runs out, as before, and the next call there reuses it.
- **A call that is over is dropped when read.** A call there that ended by itself is let go the first time anything
  reads it after the grace (the Space opening, its room's next count), so a Space never shows a card for a call that
  is over, and its room drops an id the index no longer holds a call for.
- **The next call takes the Space over.** Starting a call in it ends and lets go of any earlier call there, and
  everyone in the Space then sees only the new item. A Calls Space is never made by Call, so it is never deleted
  ([When a call ends](#when-a-call-ends)); choosing a Space made by Call as your Calls Space keeps it.
- **Meetings.** Each call in a Calls Space is its own meeting on its own item, with its own summary and actions. Wrap
  Up is the host's of each.
- **Choosing A New Meeting** is not choosing a Space: nothing is kept, and no Space is Unavailable.
- **Guests and everyone without the setting** see no change: a guest never starts a call, and a call without the
  setting is made as before.

## The room behind a new Meeting

**Room Behind a New Meeting**, in Settings › **Calls** under Calls Open In, picks the livehuddle room **Go to Space**
opens from a new Meeting (Work Tracker 2073; before it, an empty Space). It is one setting on the account, the `all`
scope's `callRoom`, so it follows the person to every app, and livehuddle's own Start a Meeting uses it too
([Meetings](../../../../livehuddle/docs/specs/012-collaboration/meetings.md#the-room-behind-it)).

- **The choices** (`CALL_ROOMS`, in this order), each a livehuddle template on one floor: **Team Pod** (the default),
  **Document Room**, **Virtual Office**, **Coworking Space**, **All-Hands Hall**, **Training Room**, **Focus Library**,
  **Rooftop Bar**, **Cafe** and **Blank Space**. Buildings and sites are left out: more floors, and heavier to open.
- **The cards** are Calls Open In's: a picture (the one livehuddle's own template start shows), the name, a line, a tick
  on the chosen one, and **Screen** on a room that has one. A line under them says what a Screen shows and that each
  person sees it with their own access. Two a row on a phone, three from `sm` up. It is one radio group: arrows move and
  choose. It needs nothing fetched, so it works while the Spaces above load or fail to.
- **Beside A New Meeting for Each Call**, while that is chosen, a line names the room and **Choose Another Room** goes
  to the cards.
- **Whose room**: the choice of whoever started the call. The editor sends it with the start (`{meeting: true, room}`),
  so nothing is looked up. Everyone who joins, and whoever presses Go to Space first, is in that one Space.
- **Two presses at once** make one Space: the room is not part of what a press's Space id is made from, so the second
  gets the first's, whatever room it asked for.
- **A room never stops or delays a call.** An unknown room, or none (an editor from before), is Team Pod. If livehuddle
  can't make the room within `CALL_ROOM_TIMEOUT_MS`, or refuses it (a template that has gone), the index makes the
  Blank Space under the same id: a first attempt that did land is then used, never doubled. Only when that fails too
  does the call say it couldn't start.
- **The item on the Screen** gives nobody access. The Screen holds a link: a person with none sees the item's name and
  Request Access, a Viewer sees it read-only, and a guest sees it only if it is shared with guests.
- **Only a new Meeting's Space.** A New Space for Each Call is still the Document Room, and a Calls Space is never
  furnished or changed. A furnished room goes to the Trash when its call ends exactly as an empty one did
  ([When a call ends](#when-a-call-ends)).

## Joining

While a call about the item has someone in it, **Call** becomes a pill in its place: a pulsing green dot, "3 in Call", and
**Join**. Its hover card names who is in it ("Call in progress, 3 people: Ana, Bo and Cy").

- **Join** opens the call in its tab (bringing it to the front when it is already open).
- **Who may join**: anyone with at least view access to the item, as the index reads their access to it (a share link's
  code included). An account joins as themselves; a guest who opened the item through its link joins as a guest. They
  go in through the Space's Participant link, so the call's own gates are livehuddle's as for any Space.
- **Live, never polled.** The Space's room tells the index how many people are in it and their names, at most once a
  `ITEM_CALL_SETTLE_MS` (1.5 s) of changes. When the count changes the index tells the item's room through its app's
  `source-changed` door (`{app: livehuddle, itemId: <space>, calls: true}`), the room tells its open sessions, and each
  reads the item's calls again with its own access. Every open of the item reads them once, and again when its tab comes back into view. A missed signal costs only
  freshness.
- A call whose last person leaves has ended: the pill goes back to **Call**, and the item's Meetings list it. Someone
  who comes back into its Space while it is still there brings it back to live.
- A call nobody has joined yet has not ended: the room's first word, an empty Space while the starter's tab is still on
  its way, ends nothing, so for `ITEM_CALL_START_GRACE_MS` after its start it is still the item's call and a second
  press joins it rather than making another.

## When a call ends

A Space made by Call exists for its call alone (owner, 2026-11-25, Work Tracker 1445), so it does not stay behind in
the host's Explorer once the call is over.

- **Deleted when its call ends.** A call that has been live and has then stood empty for `ITEM_CALL_START_GRACE_MS`
  (2 minutes) has ended, and its Space, when made by Call, goes to the Trash, as an Explorer Delete would put it there:
  the host's Trash, restorable for 30 days, then gone. The index's quarter-hourly run does it, so the Space goes within
  15 minutes of the grace running out. A call nobody ever joined has not been live, so its
  Space is left.
- **Someone back in time keeps it.** Anyone who comes back into the Space before then makes the call live again, and
  the Space and everything on it stay. When they leave, it ends again, and the count starts over.
- **Only a Space made by Call.** The mark is the only gate, never a Space's name or template. It is never on a Space
  the person chose as their [Calls Space](#your-calls-space), nor on any Space the index did not make for the call. A
  Space made before the mark existed has none and is left as it is.
- **Made your own, kept.** The host makes a Space made by Call their own, and it loses the mark for good, by renaming
  it, moving it to a folder or a team, archiving it, choosing it as their Calls Space, or restoring it from the Trash.
  It is then a Space like any other, and its later calls end without deleting it.
- **What goes, what stays.** Whatever was drawn or written on the Space goes to the Trash with it. The meeting stays on
  the item: its time, who was in it, its summary page and the plan its actions went to stay in the item's Meetings,
  even once the Trash has purged the Space. The summary and the actions are in a knowledgebase and a plan of their
  own, never in the Space.
- **In a Calls Space** a call ends by itself the same way, or on demand with End Call, and the Space stays, a plain
  Space again ([Your Calls Space](#your-calls-space) "When a call there ends"). A Space made by Call offers no End
  Call: it is the call's alone, so its call ends when everyone leaves it.
- **The next Call makes a new Space.** An ended call is never joined again, so pressing Call afterwards starts a fresh
  call in a fresh Space.

## Invites

In the call, **Invite** lists the people who reach the whole item (the same list [Approvals](./approvals.md) names
approvers from) and invites the ones picked, at most 10 a press. Each gets an Inbox row in every app, "Ana invited you
to a call about Launch Plan", whose reading pane reads the call as it stands and has **Join Call** while it is on
("The call has ended" after); an open editor shows it as an Inbox notice
([Inbox notices](./inbox-notices.md)). An invite is listed under the Inbox's **Calls** filter for a day, marked Live
while the call is, and never counted in the Inbox's badge. Only accounts who reach the item can be invited; anyone
else is refused before any row is written, and an invite leaves the Inbox of anyone who stops reaching the item.

**Who may invite** is whoever may speak in the call: an account at Participant or above on the call's Space, who
reaches the item (owner, Work Tracker 1458). A Viewer of the Space watches and invites no one: livehuddle shows them
no Invite, and the index refuses their invite and the list of whom to invite (`403`). A call's Space is shared by its
Participant link, so everyone who joins from the item may invite; a Viewer is someone holding a view link to the Space
itself (made before livehuddle stopped offering Viewer links).

## After the call

livehuddle's **Wrap Up**, the host's alone, asks where the meeting goes
([Calls from other apps](../../../../livehuddle/docs/specs/012-collaboration/calls-from-items.md) "Wrap Up"):

- **The summary** is written as a page in a knowledgebase the host picks, through the knowledgebase's own door as the
  host (the "Write a Page in a Knowledgebase" step of [Automations](../018-automations/automations.md) "Steps in other
  apps"): never verified, its Owner the host, stamped as written from the call. The default is a knowledgebase
  connected to the item ([Connected tabs](./connected-tabs.md), either way), else the newest knowledgebase of the
  item's team the host can edit, else none, and the host picks one. Sent again after its answer was lost, the same
  summary answers with the page it already wrote ([Write It Up](./write-up.md#pressing-it-again)).
- **The actions** go to a plan through [Send to Plan](./send-to-plan.md): the Space's stickies, one card each. A card
  sent from a call's Space carries, under its line back to the sticky, a second line back to the item: "Discussed on a
  call about <item title> (<app>): <link>".
- Both are kept on the meeting: the summary's page and the plan the last send went to.

## Meetings

Every editor's [Tools](./footer-tools-menu.md) has **Meetings**, under Collaborate, for someone who can read the item's
calls: an account or a guest holding the item, the item in the cloud (not Offline, an embed, a workbench frame or a
Community copy). It is a Tools screen, as Walkthroughs is, never a modal (Work Tracker 1670, Thomas 2026-12-10, design
A): Tools' band names it, its back button leads to the Tools home and its close shuts Tools.

- **The list.** A call that is live now is pinned on top in green: "Live now · 12 min", who is in it (their initials
  in a stack, then their names) and **Join**. Then the meetings, newest first, at most `ITEM_CALLS_READ_MAX` (20),
  grouped under their day: Today, Yesterday, then "Mon 8 Dec". Each row is one button: its start time and how long it
  ran on the left in tabular figures; who was in it (a stack of initials, then "Ada, Ben and 3 more"); under that the
  Space it was held in, a **Summary** mark and an **Actions** mark where the meeting kept them, and "You started it"
  for the reader who did; a chevron at its end. The rows render in pages of 50 as the list scrolls, so a long history
  never draws at once.
- **A meeting.** Pressing a row opens it inside the same screen; the band's back button (named "Back to Meetings")
  and Escape step back to the list, and the row pressed takes focus again. It shows the day and time, three facts
  (Length, People, Space), **From this meeting** (its summary page and the plan its actions went to, each a card
  that opens it in a new tab; "Nothing was saved from this meeting." with neither), and **Who came**, everyone who
  joined, first come, with "You started it" for the reader who did. Its foot has **Open the Space** while the
  meeting still holds a link to its Space, and **Join** while it is live. A call stores no recording or transcript
  ([Recording](#recording)): the summary page and the plan are what a meeting keeps. Beside Open the Space, an Editor
  has **Delete Meeting** ([Deleting a meeting](#deleting-a-meeting)), alone across the foot when there is no Space to
  open.
- **Space names.** The Space each meeting was held in is named from one read of the reader's Spaces (the same
  bounded read, `CALL_SPACES_LISTED`, the Start a Call popover makes), made once as Meetings opens and only for an
  account. A Space the reader can't list, or one purged from the Trash (`spaceId` null), shows no name.
- **Start New Meeting.** A sticky footer holds one full-width button, under it the line "Choose a Space or a Meeting,
  then it opens in a new tab." It does exactly what Call in the top corner does: it opens the same
  [Start a Call popover](#the-start-a-call-popover), here above the button (it has the room there), and its Start
  Call starts as Call's does. While someone is in a call it reads **Join Call** and joins it, as the corner's pill
  does. A guest, who can't start a call, sees no footer unless a call is live. On a phone, inside the Tools drawer,
  the button is 50 px tall and the footer sits clear of the home bar.
- **Loading and empty.** While the first read is on its way the list shows skeleton rows of its own shape, never a
  spinner or a "Loading" line. With no meetings: the shared empty state, "No meetings yet", and "Start one below.
  Its summary and actions show here." for an account, "Calls about it show here, with their summaries." for a guest.
- Summary and Actions show only to a reader who can open that whole knowledgebase or plan themselves (a link to one
  page or tab of it is not enough), in the item's Meetings and in the call's Space alike, so neither name reaches
  anyone who could not see it.

Meetings' icon in Tools counts the item's meetings on its corner (Work Tracker 1675; none with none, "20+" at the
cap, spoken "3 meetings"), from the read the Call button already holds, so opening Tools reads nothing
([Tools](./footer-tools-menu.md) "Marks on an icon").

### Deleting a meeting

Anyone with Editor access to the item may delete any of its meetings that is over, whoever started it (Work Tracker
2060, Thomas 2026-12-30: a call started by accident stayed in the list for good). It is permanent, for everyone.

- **Who.** An Editor of the whole item: its owner, its team, or someone through an Editor link, a guest included. A
  Participant, a Viewer and an Editor of one tab only (a meeting is about the whole item) see no Delete Meeting, and
  the index refuses them (`403`). It says who may in its read of the item's calls (`canDelete`), so the button and the
  refusal follow one rule. An item in the Trash or Archived has none.
- **Asked first.** Delete Meeting opens the shared confirm beside the button: "Delete this meeting?", then what is
  lost ("Its time, length and who came are deleted for everyone who can open this <noun>. This can't be undone.") and
  what is not ("Any summary page or plan it saved stays."). When the meeting's Space goes too (below) it says so: "The
  Space made for it goes to the Trash." Cancel, Escape or a press outside deletes nothing.
- **What goes.** The meeting's record: when it ran, how long, who was in it, who started it, and its links to its
  summary and its plan; and its invites, which leave the Inboxes they are in. That is all a meeting holds: a call has
  no recording and no transcript, and should it ever store one held for that meeting alone, it goes with the meeting.
- **What stays.** Whatever was saved as an item of its own: the summary's page in its knowledgebase, and the plan with
  its actions' cards. So do the item's other meetings and any other item's, a Calls Space with everything in it
  (it only stops being that call's, as when a call there ends), and a Space its owner made their own. A call link on a
  Space that stays is that Space's, and works until it runs out or its owner stops it.
- **A Space made by Call.** The notes on a Space made for the call are held for that meeting alone, and the
  quarter-hourly run was about to put that Space in the Trash ([When a call ends](#when-a-call-ends)). Its record gone,
  the run could no longer find it, so deleting the meeting moves it there at once, under the same checks: made by Call,
  the call has been live, and nobody is in it. Its owner can restore it like any other. A Space nobody ever joined is
  left, as the run leaves it.
- **Never a live one.** A call someone is in, or that started within `ITEM_CALL_START_GRACE_MS`, offers Join and no
  Delete Meeting, and the index refuses it (`409`) in the same statement that would delete it, so someone rejoining a
  moment before keeps their call.
- **Then the overview.** The button reads "Deleting" until the index answers. The meeting is then gone, Meetings shows
  its list again with focus on the next meeting, the count on its icon is right, and a toast says "Meeting deleted".
- **For everyone else.** The index tells the item's open editors, which read its calls again: the meeting leaves
  their lists, and someone looking at it goes back to the list with a toast, "That meeting was deleted". An old link
  to the meeting's Space opens the Space, or says it is gone, as any Space's link does.
- **When it fails** the meeting stays, still open, and a toast says "The meeting couldn't be deleted. Try again in a
  moment.", or "The meeting is live again, so it wasn't deleted." One somebody else deleted first counts as deleted.
- **Call minutes** already used stay used: they are the host's month's, counted as the call ran
  ([Call Minutes](../../../../livehuddle/docs/specs/012-collaboration/call-minutes.md)), and nothing about a meeting
  gives them back.

## Recording

A call is never recorded: livehuddle records nothing. Every person who joins a call from an item is told so once, in
the toast that names the item ("This call is about Launch Plan. It isn't recorded."). Should recording come, it is the
host's choice alone, off until they turn it on, with a notice to everyone in the call.

## Who may do what

| Who                                        | Start | Join          | Invite | Wrap Up    | End Call (a Calls Space)   | Meetings | Delete Meeting |
| ------------------------------------------ | ----- | ------------- | ------ | ---------- | -------------------------- | -------- | -------------- |
| Editor (an account)                        | Yes   | Yes           | Yes    | The host's | The host's or Space Editor | Yes      | Yes            |
| Participant, Viewer (an account)           | Yes   | Yes           | Yes    | The host's | The host's or Space Editor | Yes      | No             |
| A Viewer of the call's Space (an account)  | n/a   | Watches       | No     | No         | No                         | n/a      | n/a            |
| A guest holding the item's link            | No    | Yes, as guest | No     | No         | No                         | Yes      | An Editor link |
| An Editor link to one tab                  | Yes   | Yes           | Yes    | The host's | The host's or Space Editor | Yes      | No             |
| Offline, embed, workbench frame, Community | No    | No            | No     | No         | No                         | No       | No             |

## Limits

| Limit                   | Value | What it bounds                                                      |
| ----------------------- | ----- | ------------------------------------------------------------------- |
| `ITEM_CALL_SETTLE_MS`   | 1,500 | How often a Space's room tells the index who is in its call         |
| `ITEM_CALL_NAMES_MAX`   | 50    | Names a meeting keeps (everyone who joined, first come)             |
| `ITEM_CALLS_READ_MAX`   | 20    | Meetings an item's read answers, newest first                       |
| `ITEM_CALL_CHECKS_MAX`  | 10    | Knowledgebases and plans a read checks the reader's access to       |
| `ITEM_CALL_INVITES_MAX` | 10    | People one Invite names                                             |
| `ITEM_CALL_INVITE_DAYS` | 1     | Days an invite stays in the Inbox                                   |
| `CALL_SPACES_LISTED`    | 200   | Spaces Settings › Calls lists to choose from                        |
| `CALL_SPACE_LINK_DAYS`  | 7     | Days a Calls Space's call link works after its latest call started  |
| `ITEM_CALL_SWEEP_MAX`   | 50    | Spaces made by Call one quarter-hourly run moves to the Trash       |
| `CALL_ROOM_TIMEOUT_MS`  | 5,000 | How long the chosen room may take before Blank Space is made        |
| Starts, invites, wraps  | 10/m  | The kit run limiter (`KIT_RUN_LIMITER`), under `item-call:<person>` |

## Cost

No new service, Worker or binding. A call is a livehuddle Space, so it runs on livehuddle's own calls (Cloudflare
Realtime, under its [calls kill switch](../../../../livehuddle/docs/specs/016-platform/calls-kill-switch.md)), and its
minutes count, as any Space's, against the host's month ([Call Minutes](../../../../livehuddle/docs/specs/012-collaboration/call-minutes.md)).
Built-in AI for the summary is Ask AI's allowance ([Ask AI](../020-ask/ask.md) "Built-in AI").

## Security

- **The way in is the item.** The call's link reaches only someone the index has just found can read the item; a link
  forwarded on is a Space link like any, which the host can stop from the Space's Share.
- **A Calls Space is never opened wider than its owner meant.** It can be chosen only by its owner or its team's
  members, is checked again at every start, and its call link stops a week after the latest call
  ([Your Calls Space](#your-calls-space) "Who gets in").
- **Names, not ids, and only to the item's readers.** Who is in a call reaches those who can open the item.
- **Never through the Community.** A public link (a Community post's) opens the item to anyone, so through one the item
  has no calls: its read answers no live call and no meetings, a start is refused (`404`), and a Space opened through
  one shows, invites to and ends no call. The item's owner and team meet as ever when they open it as their own.
- **No backdoor.** The summary is written by the knowledgebase's own door with the host's grant at their own access;
  the actions are Send to Plan's sends, each checked as any.
- **The signal carries ids only.** A `source-changed` with `calls` says nothing of who or how many.
- **Deleting a meeting** is an Editor's of the whole item, checked by the index on every delete, and removes one row
  named by both the item and the meeting, never one that is live. An app or an agent acting for a person can't.
- **Purges.** A meeting goes with its item. Its Space going (to the Trash and then purged) leaves the meeting, with
  no Space: it can't be joined again. An invite goes with its meeting or its person.
- **Ending is the host's or the Space's Editors'.** End Call is refused (`403`) to anyone else, a Participant of the
  Space included, and to a guest; it lets go of the Space and deletes nothing.
- **Deleting only what Call made.** The quarter-hourly run trashes a Space only when its call's record carries the
  made-by-Call mark, the call has been live and has stood empty past the grace, and the Space is still livehuddle's,
  out of the Trash and Archived. Each move to the Trash is one statement that checks all of it again, so someone
  rejoining a moment before is never cut off.

## Telemetry

Each app sends these under its own name through the workbench's `track`, in the UI category, typed by the feature and
never by an item or a person: `UI·Started·ItemCall` (a call started), `UI·Opened·ItemCall` (Join pressed),
`UI·Refused·ItemCall` (a start turned away), `UI·Opened·Meetings` (Meetings opened), `UI·Opened·MeetingSummary` (a
summary opened from Meetings), `UI·Deleted·Meeting` (a meeting deleted) and `UI·Refused·MeetingDelete` (a delete that
failed or was turned away). livehuddle sends
`UI·Opened·CallItem` (Open Item), `UI·Created·CallSummary` (a summary written to a knowledgebase),
`UI·Used·CallSummaryAi` (Write With AI), `UI·Created·CallInvite` (an Invite sent) and `UI·Ended·ItemCall` (End
Call). Charted on the site's telemetry
page (`apps/site/app/telemetry/_shared/item-call-metrics.ts`) as the Start a Call Here stack in every app but
livehuddle, and as the Calls About Items stack in livehuddle.
