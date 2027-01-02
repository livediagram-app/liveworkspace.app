# Delta saves

An Editor's autosave of a tab sends only the elements that changed, as element ops, instead of the whole tab. The api
rebuilds the whole tab from the stored copy and the ops, proves the rebuild is exactly the tab the editor holds, and
then saves it through the same path as a whole-tab `PUT`. When anything does not line up, the api refuses the delta
and the editor sends the whole tab, as every save did before (Work Tracker 803).

This is livediagram's delta save (its Delta saves spec, Work Tracker 661, 808 and 810), brought to liveknowledge. The
door, the editor's side, the drafts and the announcement are one shared copy every product binds; this spec states
what liveknowledge binds and where it differs.

## Why

- Every autosave (600 ms after the last edit, [Per-tab storage](per-tab-storage.md#saving)) `PUT`s the whole tab. A deck or an article of 2,000 elements across its pages sends hundreds of kilobytes each time someone pauses typing; a one-label edit
  is one `update` op of a few hundred bytes. The cost is the upload, which hurts on phones and slow connections.
- The unload flush has a 64 KB keepalive budget; a large tab's whole body cannot ride it. A delta usually can.

## What a delta save is

`POST /api/documents/:id/tabs/:tabId/delta`, a JSON body `{ baseRev, ops, digest, tab }`:

- `baseRev`: the tab revision the editor's base copy is ([Agent changesets](../024-agents/agent-changesets.md));
- `ops`: the element ops that turn the base copy's elements into the editor's (`diffToElementOps`);
- `digest`: SHA-256 (lowercase hex) of `JSON.stringify` of the editor's current elements, as it would send them whole;
- `tab`: every other field of the tab as a whole-tab save would send it (name, kind, mode, layers, settings), no
  elements.

The same headers as the whole-tab save ride with it: `X-Changeset-Seen`, `X-Room-Cursor`, `X-Save-Changes` and `X-Allow-Empty`. The
base copy is the tab exactly as the api stores it at `baseRev`: what a whole save's answer echoes, or what a delta
save's answer confirms; never the editor's own last-sent copy.

Both are the stored tab **as the saver reads it**: anyone but the item's owner sees no other person's comment author id
(the tab read's rule), in a whole save's answer and in what a delta is proved and digested over. The stored ids are put
back as the tab is written.

## How the api applies it

1. The same doors as the whole-tab save, in its order: an API token is refused `405 use_changesets`; the caller must be
   the owner or hold an edit-role grant on this tab (a tab-scoped link on its own tab only, another tab `403` as the whole save answers it).
2. A malformed body (`baseRev` not a whole number, `digest` not 64 lowercase hex characters, `ops` not well-formed ops,
   `tab` not an object) is `400`.
3. The delta is **refused** `409 delta_refused` with a `reason`, nothing written: `too_many_ops` (more than 500),
   `no_base` (the tab is not stored: a new tab is saved whole), `stale_base` (the stored revision is not `baseRev`) or
   `digest_mismatch` (the stored elements with the ops applied are not, byte for byte, the editor's).
4. Otherwise the rebuilt tab goes through the whole save's path unchanged: the schema gate, the unseen changesets and
   the room's ledger merged in, the name cap, a tab-scoped link's stored name kept ([Tab-scoped share links](../013-workspace/tab-scoped-share-links.md)), the save's change summary (`X-Save-Changes`) merged over the stored tab ([Collaboration race hardening](../012-collaboration/collab-race-hardening.md)), the empty-tab backstop, the comment authors,
   the write at the revision read, the comment emails, mentions and pushes.
5. It answers `200 { rev, digest }`: the revision written and the digest of the elements now stored. When the digest is
   the one sent, they are the editor's next base copy; otherwise (the save merged something in) its next save is
   whole.

A delta is only ever stored when it rebuilds exactly the tab a whole save would have sent, so a wrong base copy or a
bug in applying ops can only ever cost a fallback, never a tab.

## How the editor uses it

- The editor holds a base copy per tab (at most 16 tabs, the most recently used) from the tab's load (the elements as
  the api answered them, before the load's own fixes), a whole save's echo, a delta answer whose digest is the one
  sent, or a peer's announced save it proves (below). An older revision never replaces a newer copy; a refusal or a
  differing digest drops it.
- An Editor's save sends a delta when the editor holds a base copy and the delta is small: at most 500 ops and a body
  at most half the size of the elements sent whole. Otherwise, and for a new tab, it sends the whole tab.
- A `409 delta_refused` is answered at once with the whole save, in the same save. Every other failure is a failed
  save, retried as today; the whole save's own refusals reach the editor from a delta exactly as from the whole save.
- The unload flush sends a delta where it has one, as a `keepalive` request when it fits what is left of the 60 KB
  budget; otherwise the tab goes whole as before. A refused flushed delta is followed by the whole tab when the page
  lives on to hear the refusal.
- An offline document (Offline) never sends one: it has no api. Comments a Participant or a Viewer posts, and the other subresource writes, are their own routes and are unchanged.

## A peer's save moves the base copy

Two Editors on one big tab each hold a base copy, and each save moves only the saver's forward. So once an Editor's
save of a tab lands and its element ops are relayed, the editor sends one more room op, `tab-saved { tabId, rev,
digest }`, after the ops on the same socket. A peer hashes the tab as its autosave baseline holds it; only when that
digest is the announced one does it hold those elements as its base copy at `rev`. A wrong or forged announcement only
fails the digest, or moves the copy to a revision the api then refuses `stale_base`: the next save is whole, or reads the tab again ([A save over a newer copy](#a-save-over-a-newer-copy)). The room
sequences `tab-saved` as a mutation op (after the save's ops, logged for a reconnecting peer's catch-up), relays it
only from an Editor, and the room's ledger does not track it.

## A save over a newer copy

An editor can miss what someone else saved: it was offline or asleep, its room was reconnecting, or they saved between
this editor's load of the tab and its joining the room. Its next save was refused as a delta (`stale_base`) and then
sent whole, over their work, which was gone from the store with nobody told. So every autosave says which copy it was
made over, and one made over an older copy than the stored one is never written:

- **The save names its copy.** The delta and the whole-tab save carry `X-Tab-Base-Rev`: the newest revision this
  editor loaded, saved or took from a peer's save. The api answers `409 stale_base`, writing nothing, when the stored
  tab is newer. Without the header (an editor from before it) the save is stored as sent.
- **The editor reads the tab again** (`catchUpRef`, the resync narrowed to that tab, [Resync without a
  reload](../012-collaboration/resync-without-reload.md)): what is stored comes on screen, the unsaved edits here go
  back on top, and the save goes again at once. The header shows Saving throughout. An element both people
  changed keeps what each changed, and the same thing is this editor's, unless it was edited while disconnected
  ([Two people, one element](../../../../liveworkspace/docs/specs/011-workbench/two-people-one-element.md)).
- **A tab that can't be read** is a failed save: the header and the banner say so, and it is tried again as any failed
  save is. It is never written over the copy this editor could not see.
- **Never for good.** After four refusals in a row (`STALE_SAVES_MAX`), people saving the tab without a pause, the save
  goes over what is stored, as every save once did; the people in the room write again what it lost.
- **The unload flush** names its copy too. Refused where the page lives on, it reads the stored tab, puts what changed
  here since its base copy onto it, and saves that: each element and each field of the tab (its name, its theme) left
  alone here stays as stored. Where the page is gone, the draft tells of it on the next load.

## A save nobody answered

A save can be stored and its answer lost: the connection dropped, or the request timed out. The next save is then
refused as made over an older copy, though the newer copy is this editor's own. What that save changed is not in the
save baseline, so it read as someone else's work: a shape it added and that was changed again since went back to how
it was saved, one deleted or undone since came back, and nobody in the room heard of it.

- **The save is remembered** (`createUnansweredSaves`, up to four a tab) until it is answered, or the copy held here is
  newer than the one it was made over.
- **When the tab is read again**, whatever is stored exactly as such a save sent it counts as saved from here
  (`baseWithOwnSaves`), so the edits here go back on top as they would have had the answer come.
- **The room is told**: the save's element ops follow its answer, so they never went. A `tab-saved` with `refetch: true`
  ([A save asking for a refetch](#a-save-asking-for-a-refetch)) has each peer read the tab again.
- **The page closing behind a save still out.** The unload flush would be refused for the save it follows. It goes over
  the copy that save is about to store, one revision on: whole where that fits the keepalive budget, which is stored
  whichever of the two arrives first, and otherwise as a delta over the elements that save sent.
- **Someone else's save can make that revision instead**, and the save still out is refused. So the whole one also says
  what the save it follows sent: `X-Tab-Base-Digest`, a SHA-256 of that tab (`tabSaveDigest`). Where the stored tab is
  at the revision named, the api compares the two and answers `409 stale_base` when they differ, writing nothing. An
  older stored tab means the closing save came first, and it is stored. Only then is the digest worked out: no other
  save sends one.
  - It covers the elements and the tab's own fields, keys in order, and leaves out what the api sets itself: the row's
    fields, the folder, the connection, a page's knowledge record, who wrote a comment. The name is read as the api
    shortens it. So a page's own save matches though the api stored it a little differently.
  - Where something of somebody's was stored with the page's own save (a changeset or the room's ledger merged in), it
    doesn't match and the closing save is refused. The edits are not lost: a page that lives on puts them onto what is
    stored, and otherwise the draft brings them back.
  - A missing or unreadable digest never refuses. A page opened before this was so sends none and is stored as before,
    until it reloads; an api from before it ignores the header.
- **The draft** names those saves too, by the same digest. Where the api holds exactly one of them, one revision on,
  nobody else has saved the tab and the draft is put back. It also keeps what it changed since each of them, with that
  save's fingerprints, so a part stored as one of them sent it counts as this editor's own, not as somebody's change.

## A save asking for a refetch

The room drops a frame over `ROOM_FRAME_MAX_CHARS` (256 K characters) unread, so an op larger than that (a whole-tab op
after a large import or paste, a long article's writing sent whole) would never reach the other sessions, who kept the
tab as it was until they reloaded. The editor never sends such an op (`ROOM_RELAY_MAX_CHARS`, the shared
`@liveworkspace/api-schema/tab-delta`; `opsWithinRelay` in `@liveworkspace/workbench/lib/api/tab-saved`): the save's
`tab-saved` carries `refetch: true` instead, with the zero digest when it holds no copy to hash, as livedesign's does
(its delta-saves.md "A save too large to relay").

A `tab-saved` carrying `refetch: true` says the sender's save was too large for the room to relay its ops (livedesign's
delta-saves.md "A save too large to relay"), so its digest proves nothing. A session with that tab loaded, whatever its
role, reads the tab again in place, as a resync does, keeping what was edited here and not saved yet; it never adopts
such a save as its base copy.

A save that landed while the room was gone, or crossed its drop or return, asks for a refetch too, with the zero digest:
its ops were made over what was there before the gap
([When only the live connection is down](../../../../liveworkspace/docs/specs/011-workbench/two-people-one-element.md#when-only-the-live-connection-is-down)).

## Drafts of unsaved changes

The unload flush writes a draft of each tab it sends (an Editor's, of a cloud document, over a held base copy) in this
browser's IndexedDB, in a database of its own (`liveknowledge-drafts`), before anything is sent. A later save of the tab
that lands removes it. On the next load of that tab for the same person:

- the stored tab already holds the draft's change, every part of it (its elements and every other field it changed,
  such as a page's writing or name): the draft is removed, nothing is said;
- the api still holds the draft's revision, or this editor's own save over it ([A save nobody
  answered](#a-save-nobody-answered)): the draft goes on screen as an unsaved edit over the stored tab, so the
  autosave saves it, and a toast says "Restored your last unsaved edit to “Tab name”." A tab already edited since its
  load keeps those edits, and the draft is removed;
- somebody saved the tab since, and left alone everything the draft changed (a Verify that only moved the tab's
  revision, or a change to other elements or fields): what the draft changed goes onto the stored tab, everything else
  stays as stored, and that goes on screen as above, with the same toast. Changing nothing of theirs, it is never
  their work that is lost, nor this person's;
- somebody saved a change to something the draft changed too: the draft is removed and a warning toast says
  "Couldn't apply your last unsaved edit to “Tab name”: the tab changed since."

To tell these apart, the draft also keeps what it changed over the save baseline: each field and each element it
changed or removed, with a fingerprint (SHA-256 of its canonical JSON) of the baseline's value, or none where the
baseline had no such field or element. A part the stored tab holds with the baseline's fingerprint, or as this
editor's own save sent it, is one nobody else changed. A draft written before it kept these (or with no baseline to compare) is judged by its elements
alone, as before.

A draft is kept even when the flush can send nothing (a signed-in session whose token lapsed): the edit
comes back on the next load once signed in again. A draft over 4,000,000 characters is not kept. A browser without IndexedDB keeps no drafts and works as before.

## Share roles

- **Editor**: sends delta saves exactly where a whole-tab save is allowed, announces its saves, moves its base copy
  from a peer's, and writes the unload flush's drafts.
- **Participant**: never sends one; its changes go to the room as ops ([Share roles](../013-workspace/share-roles.md)).
  The door refuses it `403` as the whole save does. Its `tab-saved` is dropped by the room, and it keeps no draft.
- **Viewer**: refused `403`. Sends no `tab-saved` and keeps no draft.

## What this does not change

The whole-tab `PUT` stays for every save the delta path does not take. What is stored, the tab revision, the changesets
and the room are unchanged.
