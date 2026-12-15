# Collaboration

Follow the references below only as needed; never upfront.

- ./blueprints/README.md - when implementing a collaboration spec from its blueprint
- ./workshop-mode.md - when working on the meeting board (Workshop mode in the code): livehuddle's one editor mode, the meeting palette (light content, the Rooms, Office, Home, Gym, Bar, Garden, Venues, Fun and Travel categories), the Session strip's Timer, the five templates, and what left with Work Tracker #423
- ./calls-from-items.md - when working on a call started from another app's item (Start a Call Here): the Space it is, the room's count to the index, the item and Open Item in the corner card, Invite, the not-recorded notice and the Wrap Up (summary to a knowledgebase)
- ./proximity-audio.md - when working on Proximity audio: hearing the characters near yours in a Space over Cloudflare Realtime, the talking equaliser above characters out of earshot, Join Audio, mute and the calls mint route
- ./meetings.md - when working on Meetings (the plain grid call beside the 3D Space, Work Tracker 1824): Start a Meeting from the start and the Explorer, a tab's Opens As, meeting groups and their full-volume hearing, Switch to Meeting and back, the In a Meeting badge, side meetings and their invites, one screen at a time, paging
- ./call-minutes.md - when working on Call Minutes (Pro): who pays for a Space's calls, how the room counts a minute, what happens when the owner's month is used, the `call-minutes` op and what each person is shown
- ./meeting-rooms-and-stage.md - when working on who hears whom beyond distance: Office rooms as calls (walls block sound), the Stage, raise hand, Do Not Disturb and who may take the stage
- ./knock.md - when working on Knock: knocking on a Room or Office Pod from a Room Sign or a closed pod's door, the "Sam is knocking" toast with Let In / Not Now, the `avatar-knock` and `avatar-knock-answer` presence ops and their 10 second throttle
- ./tab-attendance.md - when working on a tab's Attendance: who was in a tab and when (joined, left, time spent), one visit per person across devices and reconnects, kept 90 days and 500 per tab, seen by Editors and Participants from the tab menu, anonymised on account close
- ./join-and-leave-sounds.md - when working on Join and Leave Sounds: the chimes when someone arrives in or leaves the Space you have open (background tabs too), self and reconnects excluded, bursts batched, the Settings switch
- ./nudge.md - when working on Nudge: the Collaborators list's Nudge, its 2 minute cooldown (room enforced), the nudge sound, the "Sam nudged you" toast with Go to, desktop notifications and their permission, the `nudge` and `nudge-refused` ops
- ./video-and-screen-bubbles.md - when working on video and screen share bubbles: a camera or a shared screen shown in a bubble above a character to the people in earshot, maximise and restore, simulcast layers, the bubble caps and Video Paused
- ./session-tools.md - (Gone from livehuddle, 2026-11-05) when working on the retired Session strip Timer: what left, and how a tab saved with `timer` still loads; a meeting's clock is now [Timer and Stopwatch](../009-elements/timer-and-stopwatch.md)
- ./realtime-conflict-resolution.md - when working on Realtime conflict resolution: Robust simultaneous editing: element-level ops derived from each commit's before/after diff, applied by id, so same-tab/different-element edits stop clobbering; plus an ordered Durable Object (per-epoch seq + bounded op log) for convergence + clean reconnect catch-up. The document's stored tabs stay the system of record. A full field-level CRDT for same-element concurrent edits was scoped and deliberately dropped; such edits stay last-writer-wins, made rare by the advisory selection lock ([Editor app](../007-editor/editor-app.md))
- ./resync-without-reload.md - when working on Resync without reloading the page: A shared document never reloads itself: the realtime room persists its epoch/seq so a hibernation wake stops forcing spurious resyncs, and a genuine resync re-fetches tab content in place (preserving viewport, selection, and undo) instead of calling window.location.reload()
- ./virtual-office-template.md - when working on the Virtual Office template (six rooms either side of a corridor) or its sibling spaces (Coworking Space, Team Pod, All-Hands Hall), furnished from the office pieces, each with an Avatar Pad at its entrance
- ./immersive-templates.md - when rebuilding the Spaces with the newer pieces: the immersive pass's rules (lamps in every room, outdoor lights by place, tree, rug and Door types, posters and boards, template3dFit on every tab and floor) and the Office and Campus Spaces' gains
- ./immersive-templates-more.md - the immersive pass for the buildings with floors (Hotel suites of three kinds), the Homes (new bedrooms, gardens, street fronts), Outdoor, Recreation, Events, Games Rooms and the Music Hall
- ./new-space-templates.md - when building the seven new Spaces: Sprint Studio, Onboarding Centre, Networking Mixer, Celebration Hall, Riverside Town, Mountain Lodge and Career Fair, and the Hospital after them, their story, who needs them, rooms and signature pieces
- ./follow-me-viewport.md - when working on Follow-me viewport: Pin your pan / zoom / tab to a peer's over a new ephemeral `viewport` room op. Start from their avatar in the presence stack; any canvas gesture of your own breaks it instantly and silently. Unilateral by design, mutual follows refused, zoom mirrored exactly rather than re-fitted
- ./bring-focus.md - when working on Bring Focus: An element that offers every other person in the room a jump to it, on your tab, at their own zoom. The push half of Follow Me ([Follow-me viewport](follow-me-viewport.md)) and the one-off: an invitation dialog (Not now / Take me there) rather than a yank, because a push arrives unasked in the middle of somebody's work. Carries the element's centre rather than the presser's pan, and taking it pans to that centre at your own zoom, since two people rarely have the same window
- ./collaborator-enhancements.md - when working on Collaborator enhancements: Clicking any avatar in a tab's presence stack opens a Collaborators modal: everyone in the document grouped by the tab they are on, with Go to Tab per group and Follow per person (Follow moved here from the avatar click, [Follow-me viewport](follow-me-viewport.md)). Replaces the "+N" overflow popover. Built from the same per-tab presence map as the tab bar so the two cannot disagree
- ./facilitator.md - when working on Facilitator: One person in a live session holds the facilitator baton and the tools that run the room answer to them: timer, polls, reveals, the picker, Bring Focus. Nobody holds it by default and a session that never takes it is unchanged. The room is not told who anybody is ([Public API and API tokens](../015-api/public-api-and-tokens.md) §6), so the baton is held by a server-minted TOKEN the holder presents on hello: unspoofable, survives a refresh, released 90s after they leave, dead when the room empties. The owner can always take it back (one verified `X-Verified-Owner` bit at upgrade). Who is driving, not who is allowed
- ./collab-race-hardening.md - when working on Collaboration race hardening: Presses on shared cards (done check, estimate, temperature, idea box, checklist, comments) must not be lost, duplicated or retracted when many people act at once. The six ways a press can be lost and the rule against each: collaborative presses leave undo alone and survive it, the save baseline follows remote ops so nothing echoes or cancels a local save, per-participant ops, server-side merge into the stored tab, and the transport's edges

## No Activity panel

There is no per-tab Activity panel or change log behind it.

- No `change_log` table, no `/api/documents/:id/log` endpoints, and no `log` / `log-remove` room ops.
- The `activityPanelEnabled` preference and the revert hover preview are retired ([User preferences](../007-editor/user-preferences.md)).
- **Undo and Redo** are snapshot-based (`useDocumentHistory`), personal to each editor and session, and sit in the
  bottom-right cluster and on Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z and Ctrl+Y. A continuous control (a background slider, an
  element colour or opacity picker) takes one undo step per burst: the first tick checkpoints and ticks within 500 ms
  of the last stay in that step (`useBurstCheckpoint`).
- Document-level history (renames, sharing, theme changes, a daily "worked on") is each item's [History](../013-workspace/history.md); the Explorer's [Inbox](../../../../livediagram/docs/specs/013-workspace/inbox.md) is unrelated.
- Help: Undo and Redo are under Canvas, and the Activity Panel's old addresses redirect ([One help centre](../../../../liveworkspace/docs/specs/017-help/help-centre.md#addresses-canonicals-and-the-old-paths)).

## From the platform

What a person sees of the others while they work (a peer's edit revealed where it lands, cursors that glide and rest,
an avatar's pulse on arriving and its fade on leaving, and the Highlight Others' Changes setting) is the platform's,
the same in every editor: [peer-activity.md](../../../../liveworkspace/docs/specs/011-workbench/peer-activity.md). This
product binds its own participant avatar to the shared presence stack and roster. Its join and leave chimes stay as well.
