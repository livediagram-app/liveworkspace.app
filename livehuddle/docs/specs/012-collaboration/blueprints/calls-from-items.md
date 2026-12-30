# Calls from other apps: blueprint

Derived from [calls-from-items.md](../calls-from-items.md) and the platform's
[item-calls blueprint](../../../../../liveworkspace/docs/specs/004-index/blueprints/item-calls.md).

## The api (apps/api)

- `routes/internal-items.ts`: the `call` handler of the index's internal door (`POST /api/internal/items/:id/call
{callId}`, `@liveworkspace/index-app`) calls the Space's room `markItemCall(callId)`; `{callId: null}` calls it with
  null.
- `document-room/room-item-call.ts`:
  - `markItemCall(room, callId)`: `ctx.storage.put('item-call', callId)`, kept on the room as `itemCallId`, then a
    count (`noteItemCall`) so a call joined before the mark still reports. `null` (Work Tracker 1544): the key
    deleted, the armed settle cancelled. Both broadcast `source-changed {app: livehuddle, itemId: <space>, sheetIds:
[], calls: true}` to the room's sessions, so each reads its call again.
  - A push the index answers 404 (`IndexError.status`: the Space holds no call, or it ended for good) drops the mark
    as `markItemCall(null)` does.
  - The call id is read once a room start, as the room wakes.
  - `noteItemCall(room)`: with no `itemCallId`, nothing. Otherwise counts the distinct `presence.key`s among the room's
    sockets with a presence, their names (`verifiedName`, else the presence's name) in join order, and arms one
    `setTimeout(ITEM_CALL_SETTLE_MS)` when none is armed. When it fires: the same reading again; pushed through
    `indexAppClient(env).callPeople(documentId, {people, names})` only when it differs from the last pushed. A failed
    push is logged and told again by the room's alarm until the index takes it, each wait twice the last, at most
    `ITEM_CALL_RETRY_MAX_MS` (the last person's leaving has no next change to carry the count); a join or a leave
    meanwhile goes after its own settle.
  - `item-call-due` (`ctx.storage`) is when that alarm looks again, restored on every wake, so an eviction or a
    restart before the index took a count loses nothing. A call woken with no due time stored is told once
    more, so a count left wrong comes right at the room's next wake (its daily upkeep, at the latest). While someone is in the call the count is also looked at
    every `ITEM_CALL_CHECK_MS`, and told only if it moved: a restart may drop everyone with no close to hear.
  - Called from `room-message.ts` after `noteAttendance` (a hello, a tab-focus) and from the close handler.

## The editor (apps/editor)

- `components/item-call/useSpaceCall.ts`: once the Space is open and in the cloud (not Offline, an embed or the
  Community), `indexClient.spaceCall(documentId, share)`; `null` (not a call) ends it. Aborted on unmount; the answer is
  kept with the Space it is for, so another Space shows nothing until its own read lands. The first answer that is a
  call shows the toast "This call is about <item>. It isn't recorded." once a session (session storage, per call id).
  Read again on a `source-changed` frame with `calls` naming this Space (`onSourceChanged` from the workbench's
  sheet-link-signal), so End Call, a call ending and a new call reach every open session.
- `components/item-call/CallItemCard.tsx`: the `leadAction` of the corner card: Open Item (the item's mark,
  `ItemAppMark`, `apps/editor/components/item-call/ItemAppMark.tsx`, and its name cut to 22 characters), Invite (accounts at Participant or above in the Space, `mayInvite`), Wrap Up (the
  host with an account; its press awaits the editor's `loadAllTabs` first, busy meanwhile, so the dialog drafts from
  every floor, not only the ones this screen opened), End Call (`call.chosen`, an account, and the host or `mayEnd`: the session's level is
  `edit`): `useConfirm` ("End the call about <item>?", confirm "End Call"), then `indexClient.endSpaceCall(spaceId,
share)`, `track('UI', 'Ended', 'ItemCall')`, the toast "Call ended" and `onEnded` (read again); a failure toasts
  "Couldn't end the call. Try again." The button is disabled while it ends. Open Item is `focusOrOpen(itemTabName(id), url)` from `@liveworkspace/index-client/browser`,
  with a `window.open(url, '_blank', 'noopener')` fallback when the named tab is blocked.
- The item in a Meeting (Work Tracker 1937): `EditorView` hands the call's item to `lib/meeting/meeting-item.ts`
  (`setMeetingItem(item | null)`, a module store as `meeting-store` is, cleared on unmount) whenever `useSpaceCall`
  answers. `MeetingView` reads it (`useMeetingItem`) and, for a meeting of kind `space` with an item whose app is one a
  live embed shows, draws `components/meeting/MeetingItemStage.tsx` as its main stage while pinned and no screen is
  shared (the people's tiles in the stage's strip, the page as `pageOf`), else `MeetingItemTile` as the first tile of
  the grid or the strip. Pinned is the view's state (`useState(true)`), never sent. The stage's frame is
  `useLiveEmbedFrame({item: {app, itemId}, active: !nested, hostName: 'livehuddle'})` in a `SCREEN_FRAME_SANDBOX`
  iframe taking the pointer, its states in `screenWords`; Open Item is `openCallItem`.
- `lib/templates`: the api's `templateDocumentFile` stamps `withTabOpensAs(tab, 'meeting')` on every tab when the door
  asks `opensAs: 'meeting'`.
- `components/item-call/InviteDialog.tsx` (lazy): a centred dialog, never a popover. `indexClient.callInvitePeople(spaceId,
share)` once opened (the item's team and the people it is shared with), the team's joined members first
  (`mergeInvitees`); check rows, at most `ITEM_CALL_INVITES_MAX`; **Send Invites** →
  `indexClient.inviteToCall(spaceId, {people})`.
- `components/item-call/WrapUpDialog.tsx` (lazy): the facts and notes (`wrap-up-notes.ts`, pure: the floors' stickies
  and texts in reading order, their first lines, at most 200 lines), Write With AI (`askSender(accountId)` from
  `@liveworkspace/ask/ui`, the passages from `tabPassages`), the knowledgebase picker
  (`indexClient.listItems({app: 'liveknowledge', limit: 50})`, those the host can edit, the suggested default marked),
  Send Summary (`indexClient.sendCallSummary`), Send Actions to Plan (`sendAllStickies(tab.id, tab.elements)`).

## Tests

- room-item-call: a Space that is no call pushes nothing; a burst of joins pushes once after the settle; an unchanged
  count pushes nothing; names in join order, capped; the mark from the door counts at once.
- wrap-up-notes: reading order, first lines, the cap, the facts' words.
- CallItemCard: each role's controls, End Call only in a Calls Space for the host or an Editor; End Call confirms,
  ends, toasts and reads again, Cancel ends nothing, a failure toasts; Open Item focuses the named tab or opens the
  item.
- MeetingView with an item: pinned on the stage with the people in the strip; Unpin returns the grid with the item
  first and Pin brings it back; a shared screen takes the stage and the item goes to the strip; a room or side meeting
  and a Space with no call show no item; Open Item opens it.
- internal-template: `opensAs: 'meeting'` stamps every tab, whatever the room (the starter's, `item-call-room.ts` in the
  index); without it nothing changes.
- useSpaceCall: a `calls` frame for this Space reads again, one for another item does not; a new call's notice shows.
- room-item-call: `markItemCall(null)` drops the mark and pushes nothing after; a 404 push drops it; both broadcast.
- InviteDialog: the team first, the cap, Send Invites' call.
- WrapUpDialog: Send Summary's call and its Open Page; Write With AI fills the summary and a failure leaves it.
