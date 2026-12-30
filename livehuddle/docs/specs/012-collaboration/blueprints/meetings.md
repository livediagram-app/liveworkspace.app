# Meetings blueprint

Derived from [Meetings](../meetings.md). Builds on the [proximity audio](proximity-audio.md),
[meeting rooms and the stage](meeting-rooms-and-stage.md) and [video and screen bubbles](video-and-screen-bubbles.md)
blueprints; paths are livehuddle's, `../packages/…` the monorepo's.

## Domain and naming

| Term              | Identifier                                                                                          | Meaning                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| meeting id        | `meeting` on `AvatarPresence`, `Point.meeting`; `parseMeetingId`                                    | Which meeting group a walker is in; null or absent: none    |
| the tab's Meeting | `SPACE_MEETING_ID` (`'space'`)                                                                      | Opens As Meeting, Start a Meeting, Switch on the open floor |
| a Room's Meeting  | `roomMeetingId(roomId)` (`room-<roomId>`)                                                           | Switch to Meeting inside a Room                             |
| a side meeting    | `sideMeetingId()` (`side-<16 random base36>`)                                                       | Invite to a Meeting from the Space                          |
| Opens As          | `Tab.opensAs?: 'meeting'`; `tabOpensAsOf`, `withTabOpensAs` (`packages/document`)                   | The tab's default view                                      |
| the view          | `MeetingState` `{ meetingId, kind }` (`lib/meeting/meeting-store.ts`); `kind` `space`/`room`/`side` | This browser's Meeting, null in the Space                   |
| together          | `Together` gains `'meeting'` (`lib/calls/hearing.ts`)                                               | Same meeting group: heard whole, gain 1, pan 0              |
| invite            | `MeetingInviteOp`, `MeetingInviteAnswerOp` (`@livehuddle/api-schema` `meeting.ts`)                  | The two addressed presence ops                              |

## Behaviour and state

**Opens As** (`packages/document/src/space-settings.ts`): `TAB_OPENS_AS = ['meeting']`; `tabOpensAsOf(tab)` is
`'meeting'` only for exactly that value, else `'space'`; `withTabOpensAs(tab, as)` removes the field for `'space'` and
returns the same object when nothing changes. `SPACE_SETTINGS_KEYS` gains `opensAs`, so Copy to All Tabs carries it.
`useTabCanvas.setTabOpensAs(as)` commits one undo step, tracks `Canvas · Changed · OpensAs`, and does nothing when the
tab already has it.

**The view** (`lib/meeting/meeting-store.ts`, a `useSyncExternalStore` store, memory only): `meetingState()` is null or
`{ meetingId, kind }`. `enterMeeting(id, kind)` sets it (a no-op for the same id), `leaveMeeting()` clears it,
`useMeeting()` reads it. `meetingViewOpen()` is the walk guard's question. `setMeetingPage(ids)` keeps the shown page's
presence ids for the call (`meetingPage()`, `onMeetingPage`); it notifies only when the list changes.

**Entering on Opens As** (`lib/meeting/useOpenTabMeeting.ts`, composed in `useEditorModes` beside
`useWalkIntoMeeting`): once the active tab is in `loadedTabIds` and holds elements (its content, which carries
`opensAs`, is here), in any mode, once per tab per visit, when `tabOpensAsOf` is `'meeting'` and neither
`sessionStorage['livehuddle:v1:left-meeting:<tabId>']` (Go to Space) nor the left-walk mark (`leftWalking`, Edit chosen)
is set and no Meeting is open, it calls `openTabMeeting(tabId)` and tracks `MeetingSwitch`; `useWalkIntoMeeting` then
enters the walk. Go to Space on that tab sets the mark; entering a Meeting on it again takes it off.
`lib/meeting/useMeetingOpensAs.ts` (in the call) leaves: leaving the mode, changing tab or unmounting leaves the Meeting
(`leaveMeeting()`), so a meeting id never outlives the call. The Receptionist's layer is not drawn while a Meeting is
open (`CanvasCharactersLayer`).

**Switch to Meeting** (`switchToMeeting(tabId, zone, opensAs)` in `lib/meeting/meeting-actions.ts`): your zone (`zoneAt`
of your feet, the call's zoning) decides the id: a Room's `roomMeetingId(zone.id)` with kind `room`, else
`SPACE_MEETING_ID`, kind `space`; a tab whose `opensAs` is `'meeting'` (`tabOpensAs`, through `CallDock`) is always the
latter. Tracks `MeetingSwitch`. `goToSpace(tabId)` leaves, marks the tab (Opens As), tracks `SpaceSwitch`.

**The room behind it** (`lib/meeting/meeting-room.ts`): `meetingRoom()` is `readCallRoom` of this browser's settings
(`@liveworkspace/index-client`), `accountMeetingRoom(accountUserId)` the same after racing `fetchUserPreferences` with
`MEETING_ROOM_WAIT_MS`. `/new` asks it beside the save location; the start panel calls `chooseTemplate(meetingRoom(),
{counted: false, behindMeeting: true})`. `lib/meeting/meeting-room.test.ts` holds every `CALL_ROOMS` entry to its template:
kind, title, one floor, Screen, picture. `useMeetingCovers()` (in `OpenMeetingView`) sets `meetingShown` in a layout
effect, which lets `FirstLoadCurtain` go, and holds the scene (`holdSceneFrames`) once `sceneReady` is `ready`, released
as it unmounts. `CanvasCharactersLayer` mounts the social, moment, whiteboard and workday layers only out of a Meeting.

**Publishing** (`hooks/collab/useEditorBroadcast.ts`): `broadcastAvatar` stamps `meeting: meetingState()?.meetingId`
on every non-null packet while set (absent otherwise), keeps the last packet, and on `onMeeting` re-sends it at once
with the new field (unthrottled, as leaving is). `leanAvatarPacket` copies `meeting` when it is a string.

**Hearing** (`lib/calls/zones.ts`, `hearing.ts`): `zoning(self, walkers, zones)` adds `meeting: { self, of }` only when
your point or any walker carries a meeting id (else nothing, and no cost). `togetherWith(id, zoning)` asks it first:
with either side in a Meeting, the same id is `'meeting'`, anything else `'apart'`; stages and zones are read only when
neither is. `nextHeard` always hears `'meeting'`; `placeFor` gives it `{ gain: 1, pan: 0 }`; `inEarshot` is true;
`nextNear` counts it as near. `useCanvasCall` puts each row's `parseMeetingId(avatar.meeting)` on its `Point`, and your
own from `useMeeting()`.

**Who is seen** (`lib/calls/bubbles.ts`): `pickSeen` with `meeting` set (your point carries an id) ignores the view and
the distance: cameras are the heard ones offering video, the page's ids first in `meetingPage()` order, then the rest by
id, capped at `MEETING_MAX_VIDEOS`; the screen is the heard sharer sorting first, at most one. A hidden page receives as
before (nothing, or the mini view's four). `ProximityCall` subscribes to `onMeetingPage` and re-hears.

**One screen** (`lib/meeting/meeting-groups.ts` `meetingSharer(selfSharing, sharers)` and
`ProximityCall.yieldScreen`): in a Meeting the Share button is disabled while another member shares. `ProximityCall`
checks on every hear, while your screen is on in a Meeting, whether a member's screen comes from a call session whose
id sorts before your own (every browser sees every publisher's session id on its locators): then it stops yours and
calls `input.onShareTaken(presenceId)` (toast "Sam is already sharing"). The view shows the members' screen of the
lowest session id, yours only when nobody else shares.

**Side meetings** (`lib/meeting/meeting-invites.ts`): `sendInvites(targets, send)` uses the current meeting id when in
one, else `sideMeetingId()` and `enterMeeting(id, 'side')`; sends one `meeting-invite` per target and remembers
`awaiting` (target ids) for the grid's Waiting line; tracks `MeetingInvite`. `receiveMeetingOp(from, op)` parses: an
invite becomes a pending invite keyed by sender (a second replaces it), expiring after `MEETING_INVITE_TTL_MS`; an
answer drops the target from `awaiting` and is handed to listeners for the toast. `answerInvite(invite, 'join' |
'decline', send)` sends the answer, and on join `enterMeeting(meetingId, 'side')`; tracks `MeetingInviteJoin` or
`MeetingInviteDecline`. `useMeetingInvites` (mounted by the canvas) shows each pending invite as an action toast unless
Do Not Disturb, and the answers as info toasts.

## Interfaces and contracts

- `AvatarPresence.meeting?: string | null` and `muted?: boolean` (`packages/avatar/src/wire.ts`); `leanAvatarPacket`
  keeps a non-empty string and `true`. `stampMeeting(avatar)` (`hooks/collab/useEditorBroadcast.ts`) sets both from
  the meeting store and the call, and strips them in the Space.
- `@livehuddle/api-schema` `meeting.ts`: `MEETING_ID_MAX` (80), `parseMeetingId(v): string | null` (`/^[A-Za-z0-9_-]{1,80}$/`),
  `SPACE_MEETING_ID`, `roomMeetingId`, `MeetingInviteOp { kind: 'meeting-invite'; tabId; targetId; meetingId }`,
  `MeetingInviteAnswerOp { kind: 'meeting-invite-answer'; tabId; targetId; meetingId; answer: 'join' | 'decline' }`,
  `parseMeetingInvite`, `parseMeetingInviteAnswer`, `MEETING_INVITE_THROTTLE_MS`. Both kinds in `PRESENCE_OP_KINDS`
  and the `RoomOp` union.
- The room's gate (`apps/api/src/room-op-gate.ts`): `meeting-invite` from an Editor or a Participant that parses;
  `meeting-invite-answer` from any level that parses; else dropped.
- The room (`apps/api/src/document-room/room-message.ts`): an invite passes `room.meetingInvites.allow(sender|target)`
  then both are addressed with `sendToPresence(targetId)`, never broadcast.
- `RoomCalls.noteAvatar` keeps `meeting` (parsed) on `Placed`; `hearingVerdict` (`call-hearing.ts`) checks it after the
  tab: either side in a Meeting, the same id `heard`, else `apart`.
- `CallScene.self` and walkers carry `Point.meeting`; `SeenInput` gains `meeting?: { page: readonly string[] }`;
  `ProximityCallInput` gains `onShareTaken?: (by: string) => void`.

## Data and persistence

`opensAs` is the only stored field (on the tab, validated on read by `tabOpensAsOf`, carried in the OpenAPI `Tab`
schema). Meeting ids, the view, invites and page order are presence or memory only. No D1 migration, no Durable Object
schema step.

## Errors and edge cases

- A peer's packet with a malformed meeting id: no meeting (heard by distance), on both the editor and the room.
- An invite to someone who left: the room has no socket to address; nothing happens; the Waiting line drops them when
  their presence goes.
- An invite after the inviter left the side meeting: Join puts the invitee in a Meeting of one; Leave takes them back.
- An answer from someone the inviter is no longer waiting on: a toast only.
- The call not live (no microphone yet, Retry, Calls Paused): the Meeting view still shows tiles, with the dock's own
  states on its controls; nobody is heard until the call is.
- The room's hearing check sees a meeting id a step before a browser does: a refused subscription heals on the call's
  retry, as `not_heard` does.
- Two sharers at once in one group: the lower call session id keeps it (above).
- A tab removed or the document closed while in a Meeting: unmount leaves it.

## Security and trust

- The meeting id is a claim about the sender alone, like a position: the room uses it to refuse, never to grant
  anything outside the Meeting. Someone who copies a side meeting's id from presence joins it visibly: they appear as a
  tile to everyone in it, so nobody listens unseen.
- Invites are addressed, throttled per pair (`MEETING_INVITE_THROTTLE_MS`), dropped from a Viewer, and carry no name:
  the toast names the sender from the roster.
- The hearing check refuses `apart` across meeting groups on subscribe and closes standing grants on the recheck
  (`touch` on every avatar op, as a step does).

## Performance and limits

- `zoning` adds one map only when someone is in a Meeting; `togetherWith` reads it in O(1).
- A Meeting receives at most `MEETING_MAX_VIDEOS` (9) cameras on the small layer and one screen: the same cap order as
  the Space's 6 + 2 bubbles, and pages bound a 50-person Meeting to 9 decoders.
- The grid renders tiles from the coarse rows keyed by facts (names, colours, cameras, meeting ids); a voice level
  tick re-renders the speaker's chip and ring only (memoised tiles, `MediaVideo` never re-created).
- `gridShape(count, phone)` and `pageOf(...)` are pure and O(n).

## Presentation and UX

- `components/meeting/MeetingView.tsx` (`data-meeting-view`, in `CHROME_OVER_CANVAS`): `fixed inset-0`, `z-[var(--z-panel)]`
  plus one, `bg-slate-100 dark:bg-slate-950`. Header (`h-14`), the stage (grid or main screen with the strip), the
  pager, the control bar (`MeetingControls`). On a phone the header and bar sit clear of the safe areas.
- `MeetingTile.tsx`: `aspect-video rounded-2xl overflow-hidden`, the person's colour at 22% over slate-900 (dark) or
  18% over slate-200 (light), the bust (`MeetingBust`, the mini view's sprite bust drawn at 40% of the tile's height,
  `shapeRendering crispEdges`), or `MediaVideo` (cover). Name chip bottom left `bg-slate-950/70 text-white`, with a
  struck mic (`lucideMicOff`) when muted and `Bars` while speaking. Active speaker: `ring-[3px]` in their colour.
- `MeetingItemStage.tsx` / `MeetingItemTile` (a call's item, Work Tracker 1937, [calls-from-items
  blueprint](calls-from-items.md)): the stage is the screen's layout (`flex-1` main, strip `w-56` at the right, a
  sideways row below on a phone, phone main `min-h-[40dvh]`), the frame `rounded-2xl` on `bg-white dark:bg-slate-900`
  under a bar `bg-slate-950/70 text-white` (the app's `AppBrandMark`, the name, Open Item and Unpin, each a 32 px
  ghost button, 44 px on touch). The tile is `aspect-video rounded-2xl` on the app-neutral slate wash with the logo
  (40 px), the name and the app, its Pin and Open Item at the foot.
- `MeetingControls.tsx`: the call's segments (`MicAndCameraSegments`, the Share segment with the one-screen rule), a
  People button, and the leave button (`Go to Space` / `Leave Meeting`, brand outline).
- `MeetingBadges.tsx`: in the canvas overlay beside `RaisedHands`, over each walker with a meeting id: a pill
  `bg-violet-600 text-white`, crossed headset 12 px, **In a Meeting**, 11 px semibold, centred 14 px above the name
  chip; a `HoverCard` with the line. Scaled with the character, `motion-safe:animate-card-rise`.
- `MeetingDockSegment.tsx`: on the Call dock after the call group: grid glyph, name **Meeting** on a wide desktop, a
  `PortalMenu` with **Switch to Meeting** and **Invite to a Meeting…**. With no room to be in, only on a tab whose
  `opensAs` is `meeting`, with Switch to Meeting alone.
- `MeetingInviteDialog.tsx`: `Dialog` size `sm`, title **Invite to a Meeting**, a checklist of people (bust, name),
  **Send Invites** (disabled until one), **Cancel**.
- `StartKindSwitch.tsx`: the start's `lead`: two tiles, **Create a Space** (pressed, a 3D cube glyph) and **Start a
  Meeting** (grid glyph), `grid-cols-2 gap-2 p-3`.
- Space Settings: the section row is four tiles (`grid-cols-2 sm:grid-cols-4`); **Opens As** shows two picture tiles
  (Space, Meeting) with their lines.

## Accessibility

The Meeting view is a `region` labelled by its title; the grid a `list` labelled "People in this meeting", each tile
a `listitem` labelled "Sam, speaking, microphone off". The pager's buttons carry "Previous page" / "Next page" and the
page as `aria-live="polite"`. Focus moves to the leave button on entering. Every control has visible focus rings;
reduced motion drops the ring's pulse and the badge's rise. The badge is `role="img"` with its label.

## Observability

`debugLog('meeting', …)` on enter, leave, invite sent, invite answered and a share yielded.

## Testing

| Rule                                                         | Test                                                            |
| ------------------------------------------------------------ | --------------------------------------------------------------- |
| Opens As read, set, cleared, copied                          | `packages/document/src/space-settings.test.ts`                  |
| Meeting ids and invite parsers                               | `packages/api-schema/src/meeting.test.ts`                       |
| Lean packet keeps the meeting id                             | `packages/avatar/src/wire.test.ts`                              |
| Gate: Viewer's invite dropped, malformed dropped             | `apps/api/src/room-op-gate.test.ts`                             |
| Server verdict: same meeting heard, across apart             | `apps/api/src/calls/call-hearing.test.ts`, `room-calls.test.ts` |
| Hearing: meeting whole, apart across, before stage and walls | `apps/editor/lib/calls/hearing.test.ts`, `zones.test.ts`        |
| Seen in a meeting: page first, cap, one screen, no view      | `apps/editor/lib/calls/bubbles.test.ts`                         |
| Store, page, Opens As entry, switch, leave                   | `apps/editor/lib/meeting/*.test.ts`                             |
| Invites: send, receive, replace, expire, answer              | `apps/editor/lib/meeting/meeting-invites.test.ts`               |
| Grid shape, paging, speaker kept, sharer                     | `apps/editor/lib/meeting/meeting-groups.test.ts`                |
| View, tiles, controls, one screen, badges, dialog, switch    | `apps/editor/components/meeting/*.test.tsx`                     |
| Broadcast stamps and re-sends the id                         | `apps/editor/hooks/collab/useEditorBroadcast.test.tsx`          |
| /new?as=meeting                                              | `apps/editor/lib/new-document-params.test.ts`                   |
| Explorer New rows for livehuddle                             | `../packages/explorer/src/explorer/NewChoices.test.tsx`         |

## Constants and configuration

| Constant                     | Value | Why                                                      |
| ---------------------------- | ----- | -------------------------------------------------------- |
| `MEETING_ID_MAX`             | 80    | `room-` and a 64 character element id fit                |
| `MEETING_MAX_VIDEOS`         | 9     | One desktop page, 3 by 3                                 |
| `MEETING_PAGE_SIZE`          | 9 / 6 | Desktop and tablet / phone: tiles still readable         |
| `MEETING_SPEAKER_HOLD_MS`    | 1200  | The ring does not flicker between words                  |
| `MEETING_INVITE_TTL_MS`      | 60000 | An invite is a moment; a minute is long enough to answer |
| `MEETING_INVITE_THROTTLE_MS` | 5000  | One invite per pair every 5 s                            |

## Defaults ledger

See `DEFAULTS.md` rows MT1 to MT4.
