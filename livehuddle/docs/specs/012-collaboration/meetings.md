# Meetings

Status: **built** (Work Tracker 1824). Blueprint: [blueprints/meetings.md](blueprints/meetings.md).

A **Meeting** is a plain video call beside the 3D Space: a grid of tiles, one per person, showing their avatar until
they turn on their camera, and everyone in it hears everyone at full volume, with no proximity. It is a different
view and a different hearing rule on the **same call**: the same room, presence, Realtime session, microphone, camera,
screen share and share roles as [Proximity audio](proximity-audio.md) and
[Video and screen share bubbles](video-and-screen-bubbles.md). There is no second calling stack.

## Why

The owner (2026-12-14): "a lot of the time, people simply want ... a Google Meet based interface where you join a
channel and you see the person's avatar and then camera if they turn it on, you can talk to them with no proximity".
Teams that find a 3D Space unprofessional would otherwise not use livehuddle at all, which breaks the ecosystem. The 3D
Space stays the headline: Create a Space is always offered first, and a Meeting is the option for plain meetings.

## The name

**Meeting** (the owner, 2026-12-15, option B), everywhere: the UI, help, marketing, telemetry and the API. The two ways
in read **Create a Space** and **Start a Meeting**; asking someone in is **Invite to a Meeting**. "Classic", the card's
working name, is never shown.

## Domain language

| Term              | Means                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| **Meeting**       | A call shown as a grid of tiles with no proximity: everyone in it hears everyone, at full volume     |
| **meeting group** | Who is in one Meeting: everyone whose presence carries the same meeting id (`meeting`)               |
| **Space view**    | The 3D (or flat) Space with proximity audio, as livehuddle always was                                |
| **Meeting view**  | The grid you see while you are in a meeting group                                                    |
| **side meeting**  | A Meeting of just the people invited to it from a Space, and those who accepted                      |
| **Opens As**      | A tab's default: **Space** (absent, every tab before this) or **Meeting** (`Tab.opensAs: 'meeting'`) |

The meeting board ([The meeting board](workshop-mode.md)) is livehuddle's editor mode and has nothing to do with a
Meeting; the **In a Meeting** status ([Avatar mode](../008-canvas/avatar-mode.md) "Status") is a status anyone may pick
and is not set by joining one.

## Starting a Meeting

- **The start screen** (Start a Space, [Template starts](../007-editor/start-diagramming.md)) leads its rail with two
  tiles side by side, **Create a Space** first (pressed while the start shows) and **Start a Meeting** beside it. Start a
  Meeting closes the start, lands [the room behind it](#the-room-behind-it) (its Avatar Pad gives everyone a spot), sets
  the tab's Opens As to Meeting, names a Space nobody has named **Untitled Meeting** and opens the Meeting view at once.
  Shown only to an Editor, as the start is.
- **Into the walk.** A Meeting is a view of the call, which only walking has, so a Meeting entered while you edit (Start a
  Meeting, `/new?as=meeting`) puts you on the walk, on the Avatar Pad, once the tab's content is here: your own tile and
  the call's microphone, camera and share are there from the start. A remount of the canvas never leaves the Meeting;
  changing tab or closing the Space does.
- **The Explorer's New menu** (liveworkspace's [One Explorer](../../../../liveworkspace/docs/specs/004-index/one-explorer.md)
  "The New menu's rows") offers livehuddle's two creates as its rows, **Create a Space** first and **Start a Meeting**
  under it, in livehuddle's own Explorer and in liveworkspace.app's (every app's) New menu alike, Home's hero and its first run
  included. Each goes to `/new?as=meeting`, from the editor's panel in a full load, so a Space open there is saved and
  kept and the Meeting is a new one beside it.
- **A link**: `/new?as=meeting` makes a Meeting: a new Space named **Untitled Meeting**, its one tab carrying
  [the room behind it](#the-room-behind-it), `opensAs: 'meeting'`, and its start closed. It opens straight into the Meeting view: no 3D setup,
  no template picker, no environment picker.
- **From a call about an item** (Work Tracker 1937): Call in any other app offers **A New Meeting** in its Start a Call
  popover, and Settings › Calls offers **A New Meeting for Each Call**, the default and listed first (Work Tracker 2032)
  ([Start a Call Here](../../../../liveworkspace/docs/specs/004-index/item-calls.md) "Starting"). The index makes the
  Space through livehuddle's template door as `/new?as=meeting` would: the starter's room in one tab, and
  `opensAs: 'meeting'`, so the starter and everyone who joins from the item walk in through the call's link straight
  into its Meeting, with the item pinned as the large tile ([The Meeting view](#the-meeting-view)).
- **No 3D nagging.** While the Meeting view shows, no tour, Receptionist greeting, template start or walking prompt is
  offered (they hold as they do for an open start). The only way to the Space is the Meeting view's quiet **Go to
  Space** text button, at the top right of the header; nothing ever asks twice.

## The room behind it

A Meeting started new stands over a furnished room, not an empty floor (Work Tracker 2073), so **Go to Space** always
lands somewhere to be.

- **Which room**: the starter's choice in Settings › Calls, **Team Pod** until they choose another; Blank Space is one
  of the choices ([The room behind a new
  Meeting](../../../../liveworkspace/docs/specs/004-index/item-calls.md#the-room-behind-a-new-meeting) lists them). It
  is the same for a call from any app, `/new?as=meeting` and Start a Meeting. Each room is a template on one tab, so a
  Meeting is never two.
- **Never named after the room.** Every Meeting started in livehuddle is **Untitled Meeting** (the start screen's as the
  link's; a name someone gave the Space stays, and so does a document's name when the Meeting is on a later tab), and one
  from a call about an item is named for the item. The room is not what the Meeting is about, and it does not count as a
  template someone picked.
- **A stale or missing choice is Team Pod.** `/new?as=meeting` reads the account's settings for at most
  `MEETING_ROOM_WAIT_MS` (400 ms), then goes by this browser's copy, so a slow account never holds a Meeting up.
- **It never holds the Meeting up.** The opening screen goes as soon as the Meeting view is drawn; the room is built
  behind it, and then rests: while the Meeting view covers it the scene draws no frames, and its moving pieces, its
  whiteboards' live items and its Receptionist are not mounted. Go to Space before the room is ready shows the opening screen until it is,
  as any Space does ([First load](../008-canvas/3d-engine.md#first-load)).
- **One Meeting to come back to.** On a tab that opens as a Meeting, **Switch to Meeting** is always the tab's own
  Meeting, wherever you stand. The room behind a call is often one Room, whose Room's Meeting would be another, with
  nobody you left in it.

## Opens As (the tab's default)

- A fourth section of [Space Settings](../011-theme/space-settings.md), **Opens As**, two tiles: **Space** (the default)
  and **Meeting**. Stored on the tab as `opensAs: 'meeting'` (absent: Space), so it saves and syncs as every tab
  setting does (a `tab-meta` patch, the autosave) and reaches everyone in the room at once. Copy to All Tabs carries it.
- Set by an Editor (an owner is one), as the rest of Space Settings ([share roles](#share-roles)).
- **What it does**: the first time each visit that a tab whose Opens As is Meeting is shown with its content, whoever
  opens it, an Editor in Edit as much as a Participant walking, enters the tab's Meeting (meeting id `space`, below) in
  the Meeting view, and the walk follows, as for Start a Meeting. It is judged only once the tab's content is here
  (Opens As is stored with it), never on the tab's placeholder, so someone arriving through a link lands in the grid
  (Work Tracker 1937). Go to Space on that tab is remembered for the browser tab's session, as leaving walking is
  ([Avatar mode](../008-canvas/avatar-mode.md) "Opening walking"), so a reload keeps you in the Space; so is leaving
  the walk for Edit. Changing Opens As while people are in the tab moves nobody: it decides what opens next.
- A tab's JSON export carries it, so an imported Meeting opens as one.
- **No migration.** Every stored tab has no `opensAs`, which reads as Space, exactly as before. An unknown value reads
  as Space.

## Meeting groups

Everyone in a call has at most one meeting id (presence, never stored), and a Meeting is everyone on the tab with the
same one:

| How you got there                              | Meeting id      | Who else is in it                          |
| ---------------------------------------------- | --------------- | ------------------------------------------ |
| A tab that opens as a Meeting; Start a Meeting | `space`         | Everyone on the tab in its Meeting         |
| **Switch to Meeting** on the open floor        | `space`         | The same: the tab's Meeting                |
| **Switch to Meeting** inside a Room            | `room-<roomId>` | The others in that Room who switched       |
| The same, on a tab that opens as a Meeting     | `space`         | Everyone on the tab in its Meeting         |
| Invite to a Meeting (a side meeting)           | `side-<random>` | The inviter and each invitee who accepted  |
| Invite to a Meeting while already in a Meeting | your current id | You bring them into the Meeting you are in |

So several separate groups in one Space can each hold their own Meeting at once: one per Room, any number of side
meetings, and the tab's own.

## Hearing in a Meeting

- **In the same meeting group**: always heard, at full volume, centred (no distance, no side, no walls, no stage).
- **In a different meeting group, or one of you in a Meeting and the other not**: never heard, either way. Someone
  in a Meeting cannot hear the Space, and the Space cannot hear them.
- The meeting rule comes before every other ([Meeting rooms and the stage](meeting-rooms-and-stage.md)): a stage
  does not reach into a Meeting, a let-speak hand does not, a Room's walls do not matter inside one.
- **The server checks it too**: the room's hearing check (meeting-rooms-and-stage.md "Trust") reads each walker's
  meeting id from their presence and refuses a subscription across meeting groups (`apart`), and its recheck closes one
  that a switch made unheard. Switching never leaves a stale subscription that leaks a voice either way.
- Do Not Disturb still hears nobody, in a Meeting too.

## Staying in the Space

- **You stay where you stood.** Your character stays rendered in the Space for everyone else, at its spot, standing or
  seated; only your audio, camera and view move to the Meeting. Walking is held while the Meeting view shows (no keys,
  no clicks, no walk stick reach the walk), and so is everything else that walks or speaks in the Space.
- **The status.** Everyone in a Meeting wears a badge over their head in the Space: a violet pill with a crossed
  headset and **In a Meeting**, its hover card "<Name> is in a meeting and can't hear the Space." It sits above their
  name chip and every status, scales with the character (capped at 1.15 times its own size on screen, so a close
  walking zoom never makes it dominate) and shows at every zoom, so someone walking up sees it before
  they speak. Your own shows over your own character for the others; you see the Meeting view.
- **The people list** (the Collaborators modal) shows **In a Meeting** as a chip on everyone in one, your own row
  included, and the mini view's rows say it beside the name.
- **Leaving** (the Meeting view's **Leave Meeting** in a side meeting, **Go to Space** otherwise) clears your meeting id
  and the badge at once, and you are back in the Space where your character stood, hearing by distance again.

## Switching

- **To a Meeting**: the Call dock's **Meeting** segment (a grid glyph, named Meeting on a wide desktop) opens a menu:
  **Switch to Meeting** (the group by the table above) and **Invite to a Meeting…**. Offered to every role in a call.
- **Before anyone can join**: a tab that opens as a Meeting has its own Meeting before the Space is shared, so there the
  segment shows with no call to be in, on a phone too, with **Switch to Meeting** alone (nobody to invite). Go to Space
  always has its way back.
- **Back to the Space**: Go to Space (or Leave Meeting) in the Meeting view.
- Switching never rejoins the call: the Realtime session, the open microphone, the camera and a share carry on; only
  who is heard changes, so a switch takes as long as one hearing step.
- A share running when you switch keeps running: in a Meeting it takes the main stage; back in the Space it is a bubble
  again.

## Side meetings

- **Invite to a Meeting…** opens a small picker of the people on your tab who are not already in a Meeting (their
  avatar, name and colour; a check each), and **Send Invites** (greyed until one is ticked). It wears the hero
  header with the meeting art, as Invite to the Call does. From a person's row in the
  Collaborators modal, **Invite to a Meeting** sends one invite at once.
- Sending starts the side meeting (`side-<random>`): the inviter is in it at once, in the Meeting view, its grid reading
  **Waiting for Sam and Alex** under their own tile until each answers or their invite lapses.
- **Each invitee** sees an action toast, "<Name> invites you to a meeting", with **Join** and **Decline**. It stays up
  for 60 seconds, then lapses (as a decline, said to nobody). A second invite from the same person replaces the first.
  Changing tab takes it down: its Meeting is on the tab it came on. Someone on Do Not Disturb is not shown invites. With
  In-Editor Notifications off it still shows: it is a person asking.
- **Join** puts the invitee in that meeting group; the inviter sees "Sam joined the meeting". **Decline** tells the
  inviter "Sam can't join right now". Each acceptance adds to the same Meeting, so two, three or more people can be in
  it. Joining the tab's Meeting or a Room's by an invite is being in that Meeting (its title, its Go to Space, the
  call's pinned item), never a side meeting.
- Accepted invitees hear only that group, and the rest of the Space cannot hear them. Leaving returns each to their
  spot, with the badge gone. When everyone has left, the side meeting is over: nothing remains of it.
- One invite per sender and invitee every 5 seconds (the room drops the rest), so a script cannot flood a person.

## The Meeting view

A full-window layer over the canvas (under app dialogs), in the product's surfaces, light and dark:

- **Header**: the Meeting's name (**Meeting**; a Room's name for a room meeting; **Side Meeting** for a side meeting),
  how many are in it ("3 people"), and at the right the quiet **Go to Space** (or **Leave Meeting** in a side meeting),
  clear of the top-right corner card (Share and the account), which stays up.
- **The grid**: one tile per person in the meeting group, you first, then the others by name. Tiles are 16:9, as large
  as fit: one column for one person, two for two to four, three for five to nine; on a phone, one column for one or
  two, two columns otherwise. A tile shows the person's live camera (cover, mirrored for your own) when it is on, else
  their avatar's bust (the sprite's head and shoulders) large on a wash of their colour, their name and a microphone
  glyph at its foot.
- **States on every tile**: the active speaker (the loudest voice level now, held 1.2 s after they stop) has a 3 px
  ring in their colour and the talking bars on the name chip; a muted microphone shows a struck mic on the chip; a camera
  that is off shows the avatar; a camera starting shows the shared starting spinner.
- **Large calls**: past 9 tiles (6 on a phone) the grid pages: **‹ 1 of 3 ›** under it. The active speaker is never
  hidden: when they are off the shown page, they take the page's last tile until they stop. The shown page's
  cameras are received first, then the others' while there is room, nine in all, on the small layer.
- **A shared screen takes the main stage**: the screen fills the main area (contained, letterboxed), the sharer named
  over it, and the tiles move to a strip at the right (below on a phone), scrolling.
- **The item, pinned** (a call about an item, Work Tracker 1937, [Calls from other
  apps](calls-from-items.md) "The item in a Meeting"): in the tab's own Meeting (meeting id `space`) of a Space that is
  a call, the item is a tile of its own, pinned as the large tile, as a shared screen is (below).
- **The control bar** at the bottom centre: the call's own Mic, Camera and Share Screen segments (the Call dock's,
  the same functions and the same states, Blocked and Video Paused included), **People** (opens the Collaborators
  modal), and the leave button. Escape does nothing (the Meeting is not a dialog).

## One screen at a time

Only one person in a meeting group shares a screen at a time:

- While someone in your meeting group shares, your **Share Screen** reads **Sam is sharing** and is disabled, with that
  as its hover card. Back in the Space it is the ordinary button again.
- Two people pressing at once: whoever's call session id sorts first keeps sharing; the other's share stops with a toast,
  "Sam is already sharing". Every browser decides the same, so it settles in one step.
- Sharing stays an Editor's, as in the Space ([Video and screen share bubbles](video-and-screen-bubbles.md) "Share
  roles"); a Participant's Share is not offered.

## Share roles

| Role        | Meetings                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| Editor      | Everything below, shares a screen, sets Opens As in Space Settings, Start a Meeting on the start screen |
| Participant | Joins and switches, talks, turns the camera on, invites and accepts, sees Opens As take effect          |
| Viewer      | Joins and switches, listens (no microphone or camera, as in the Space), accepts invites; sends none     |

The meeting id travels on the `avatar` packet every role already sends; the room's gate drops `meeting-invite` from a
Viewer. A guest who opens a share link to a tab that opens as a Meeting joins its Meeting like anyone, with the link's
role. Share passes behave the same in both views.

## The wire

- `AvatarPresence.meeting?: string | null`: the walker's meeting id, sent only while set (a lean packet keeps it). At
  most 80 characters of `A-Z a-z 0-9 _ -`; anything else reads as no meeting.
- `AvatarPresence.muted?: true`: in a Meeting only, while the sender's microphone is not live (muted, closed, or a
  Viewer's), so every tile can show a struck mic. A change re-sends the packet at once, as entering or leaving does.
- `meeting-invite { tabId, targetId, meetingId }` and `meeting-invite-answer { tabId, targetId, meetingId, answer }`
  (`answer` `'join'` or `'decline'`): presence ops in `PRESENCE_OP_KINDS`, each **addressed** to `targetId`, as a nudge
  is; never ordered, logged or replayed. The room throttles invites per sender and target.

## Telemetry

| Event                                  | When                                                   |
| -------------------------------------- | ------------------------------------------------------ |
| `Canvas · Used · MeetingStart`         | A Meeting started (Start a Meeting, `/new?as=meeting`) |
| `Canvas · Used · SpaceStart`           | A Space started on the start screen (a template, or ×) |
| `Canvas · Used · MeetingSwitch`        | Switch to Meeting from the Space (or Opens As)         |
| `Canvas · Used · SpaceSwitch`          | Go to Space or Leave Meeting                           |
| `Canvas · Used · MeetingInvite`        | Invites sent (once per send)                           |
| `Canvas · Used · MeetingInviteJoin`    | An invite accepted                                     |
| `Canvas · Used · MeetingInviteDecline` | An invite declined                                     |
| `Canvas · Changed · OpensAs`           | Opens As set in Space Settings                         |

Never who was in a Meeting, its id or anything said.

## Help and marketing

- Help: **Meetings** (`/help/collaboration/meetings/`), after Cameras and Screen Sharing under Collaboration: starting
  one, the grid, switching, side meetings, the badge, and Opens As.
- Marketing: the Meetings section keeps walking up to people as its headline; one card, **Or just meet**, after the
  Mini View's, offers the Meeting as the plain option, linking to the help.

## The API, MCP and CLI

The api's `Tab` carries `opensAs` both ways: `POST /api/documents` (token usable) creates a Space or a Meeting
(`tabs[].opensAs: 'meeting'`), and reading a document returns it. livehuddle has no MCP server or CLI
([API](../015-api/README.md)); giving it one is new infrastructure for the owner to decide, and when it comes its create
tool takes the same field.

## Out of scope

- A second calling stack, a Meeting without the Space underneath it, recording, captions, breakout rooms, chat.
- Reactions and the avatar actions inside the Meeting view (they belong to the character, which stays in the Space).
- A tab-wide Meeting tab or Meeting-only Spaces (the owner ruled out a fixed tab: groups must be able to switch).
