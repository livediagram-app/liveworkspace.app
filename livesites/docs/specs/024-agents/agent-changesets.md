# Agent changesets

**Status: built.** Closed livesites-app/livesites.app#343.

A **changeset** is one atomic write to a tab's elements, applied by the api, sequenced by the site's room, credited to
the person whose token wrote it, and revertable as one unit. It was how an agent drew on a tab. A site is made of
pages and sections now ([No drawn elements](site-for-agents.md#no-drawn-elements)), so nothing submits one any more:
an agent's edits are [site changes](site-for-agents.md#change_site), which write the tab's `site` at its revision and
no changeset. The whole-tab `PUT` stays the editor's own autosave path and nothing else's (see
[Whole-tab saves and tab renames](#whole-tab-saves-and-tab-renames)).

## What still writes one

- **A restyle** (`style_site`, the CLI's `tab style`): the stored elements it recolours, if the tab has any
  ([Restyling](site-for-agents.md#restyling-style_site)).
- **A revert** of a recorded changeset.

What agents wrote before is still recorded: listed, read, merged into saves and revertable while its record exists.
`POST /api/sites/:id/tabs/:tabId/changesets` answers anyone who may edit the tab `400 elements_retired`, pointing at
`change_site`.

## What a changeset is

| Field        | Meaning                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| `id`         | `cs_` and 10 base32 characters, minted by the api                                                       |
| `siteId`     | The site                                                                                                |
| `tabId`      | The one tab it writes; a changeset never spans tabs                                                     |
| `agent`      | The token id and the owner id; absent when a signed-in session writes                                   |
| `summary`    | Up to 80 characters, on one an agent submitted; none on a restyle or a revert                           |
| `results`    | The result lines it printed, kept for `GET /api/sites/:id/changesets/:changesetId` and `changeset show` |
| `rev`        | The tab revision the changeset produced                                                                 |
| `elementOps` | The `ElementOp`s it holds (`add`, `update`, `remove`, `reorder`), the unit the room and editors apply   |
| `inverse`    | The element ops that undo it, computed from the before-images                                           |

- **Atomic.** All of it lands or none does.
- **A fingerprint** covers the element without its live multi-writer fields (`LIVE_ELEMENT_FIELDS`: comments,
  checklist ticks and the like), which people change through deltas that never conflict with an agent's
  edit.

## The tab revision

Every tab carries `rev`, an integer that every write to it increments: an editor save, a site change, a restyle, a
revert.
Every tab read returns it (the `rev` field and an `ETag`). It is how an agent says what it read and how an editor
says what it has seen.

## The write path

1. **Read** the tab at its revision, and make the change (the restyle's colours, or the recorded inverse).
2. **Write** the tab with compare-and-swap on `rev`. A lost race repeats steps 1 and 2 once, then answers
   `409 tab_busy`.
3. **Record** the changeset in `agent_changesets` (the site's own SQLite) with its element ops and inverse, in the
   same batch.
4. **Relay** it to the site's room as one sequenced `changeset` op. A relay failure is logged and never fails the
   write: the store already holds it, and the merge on save keeps it there.

## Merge on save

An editor's tab `PUT` carries `X-Changeset-Seen: <rev>`, the highest changeset revision it has applied. The api
re-applies every recorded changeset after that revision to the incoming tab before writing, element by element:

- an element the changeset **added** and the save lacks is added back;
- an element the changeset **changed or removed** takes the changeset's version only when the save still holds the
  element exactly as the changeset found it (its before-image fingerprint). A save holding anything else changed it
  after, so the person's version stands. Taking the changeset's version keeps the save's live fields;
- a **reorder** is re-applied only when the save still holds those elements in the order the changeset found.

A save without the header (a bundle older than this spec) is treated as having seen nothing newer than
`CHANGESET_MERGE_WINDOW` ago.

Because the merge reads the stored record rather than the room, a changeset survives a dropped relay, a sleeping room and an
editor that was offline when it landed.

## What the room does

- Sequences the `changeset` op in one log slot, whatever its size, carrying `id`, `rev`, the owner's
  name and colour, the summary and the element ops.
- When the element ops exceed `CHANGESET_RELAY_MAX_BYTES`, the op carries no element ops and editors re-fetch the
  tab in place, as a resync does ([Resync without reloading the page](../012-collaboration/resync-without-reload.md)).
- Answers the api's internal `GET /selections?tab=<tabId>`: every element each connected person has selected (the
  whole multi-selection) from everyone who may change the content (a Participant or an Editor, never a Viewer), and which of those sessions are the agent owner's own (recognised by
  the [person tag](agent-presence.md)).

## Rooms for personal sites

An editor connects to its site's room for every server-stored site it has open, personal ones included.
A site in Offline Mode or kept Offline has no room and no agent can reach it. On a personal site that is
neither shared nor in a team the editor sends only its selection and its tab focus; cursors, laser, viewport and
drag previews stay for sites with an audience.

## Whole-tab saves and tab renames

- A tab `PUT` presented with an API token is refused `405 use_changesets`, its message naming `change_site`.
  The CLI and the MCP server never do whole-tab saves.
- A [workbench session](../013-workspace/workbench-embeds.md) is a person's editor, not a token: its saves are
  whole-tab `PUT`s, it writes no agent changesets, its selection holds as a person's does, and its Undo on a toast
  is a person's revert.
- A tab is renamed with `PUT /api/sites/:id/tabs/:tabId/name { name }`, which advances the tab's `rev` and is
  relayed to the room as the `tab-meta` an editor's own rename sends. (A `site-meta` keeps every open editor's
  tab names, so a peer's stale tab list can never revert a rename.) Neither the CLI nor the MCP renames a tab: a site
  has one, named for the site.
- A site renamed with an API token (`PUT /api/sites/:id { name }`) is relayed to the room as the
  `site-meta` an editor's own rename sends, with the tabs in order: open editors show the new name at once, and
  their next tab reorder carries it rather than writing the old name back. An editor's rename is not relayed again;
  the editor sends it to the room itself.

## Held elements

An element a person has selected in an open editor is **held**: every element of their selection, when they may
change the content (a Participant or an Editor). A Viewer's selection holds nothing. A token's revert of a changeset
that touched a held element is refused with `409 elements_held`, naming each held element and who holds it; nothing is
applied.

- The agent's owner never holds against their own agent.
- People outrank agents, not each other: a person's revert is never held.

The room's answer is the source; when the room cannot be reached, nothing counts as held and the api logs it.

## Revert

- `POST /api/sites/:id/changesets/:changesetId/revert` applies the changeset's inverse as a new changeset by the
  reverter. An element changed since the changeset (its fingerprint differs from the after-image) is left as it is
  and listed as `kept`; the rest are reverted.
- The editor's toast offers **Undo**, which is this revert. Personal Ctrl+Z never reverts an agent's changeset
  ([Realtime conflict resolution](../012-collaboration/realtime-conflict-resolution.md), locked decision 1).
- A changeset can be reverted while its record exists: `CHANGESET_RETENTION_DAYS` after it landed.
- Anyone with edit access to the tab may revert.
- Reverting a changeset that created a tab empties the tab and keeps it. Reverting one twice keeps every element
  (each changed since) and writes nothing.
- The history is `GET /api/sites/:id/changesets`, one changeset's `GET`, and the CLI's `changeset ls` and
  `changeset show`; the editor has no history surface.

## In the editor

- The element ops apply as a peer's would, in one pass over the tab: each add or update is merged over the element
  as the ops before it left it, then all apply together, so a changeset costs the tab's size plus its own, not a
  walk of the tab per op. They fold into the save baseline, so the next autosave carries them. The
  revision a save sends as `X-Changeset-Seen` is the one its own snapshot holds, never one that arrived after it.
- An editor joining its room reads the site's newest changesets and re-reads, in place, any open tab it is
  behind on: a changeset relayed before it joined (a first join replays no log), or one whose relay never arrived,
  reaches the screen without a reload. What it brings is not revealed (it is already in place), but nobody saw it
  land, so it raises its author's toast, with Undo alone (what it touched is not known, so there is nothing to Show).
- What the changeset did shows where it landed exactly as a person's edit does
  ([peer activity](../../../../liveworkspace/docs/specs/011-workbench/peer-activity.md) "A peer's edit shows where it
  lands"), in the author's colour, one cycle of at most 1.5 s, never a scale: an element it added fades in with a
  ring and a name tag naming the agent ("Webber's Agent", as its presence row does, in the owner's colour), one it changed pulses the ring once, one it removed leaves a fading dashed ghost.
  The kinds come from its element ops (a relay too large to carry them marks each touched element as changed). A
  change out of view puts the author's chip on the canvas edge, which pans there. Off the canvas the same marks
  apply: liveplanner's cards and sheet cells, and the article paragraphs of livedocuments and liveknowledge. A burst
  of changesets from one agent on a tab is one reveal. With reduced motion the ring or ghost shows still and goes.
  Settings > Collaborate > Highlight Others' Changes governs it where an app offers it, as it does a person's (livesites's
  Settings do not: a site tab has no elements to mark); nothing else outlines a
  changeset, so each change is drawn once.
- **The toast is for a change nobody saw land.** Whether it was seen is decided once per changeset, as it arrives:
  on the tab in view, while the page is visible and live, it was seen, and gets the highlight alone, no toast and so
  no one-click Undo. It raises the toast when it
  landed on another tab, when the page was hidden or in the background, or when it came in a catch-up: the room's
  replay after a reconnect, or the join check's re-read of changes made since the page loaded.
- A toast names the agent and the change: "Webber's Agent changed 3 elements: add payment service · Show · Undo" (the
  summary of the latest changeset in it, when it has one; adds and removals count as changed). **Show** brings the
  touched elements into view; **Undo** reverts. Changesets from one token within `CHANGESET_TOAST_COALESCE_MS`
  share a toast, and Undo on it reverts each, newest first. After Undo it reads "Undid Webber's Agent's change", or "Undid Webber's Agent's change, 2 kept because they changed since" (it names whose, so it reads on its own in the
  notification list). Undo is offered only to a session that may edit (the revert's own rule, above): a Viewer
  or a Participant sees Show alone, since the api would refuse the revert.
- The toast stays up for the answer time ([Toasts](../004-interface-design/toasts.md#timing), 10 seconds, paused
  while hovered or focused), or until dismissed; a newer burst from the same token replaces it. It is an information toast, so
  the "Show notifications" preference silences it; the reveal still shows.

## Limits

| Constant                      | Value      | Why                                                                      |
| ----------------------------- | ---------- | ------------------------------------------------------------------------ |
| `CHANGESET_RELAY_MAX_BYTES`   | 192 KiB    | Under the room's 256 KiB frame cap with room for metadata                |
| `CHANGESET_MERGE_WINDOW`      | 10 minutes | Covers a pre-spec bundle until the new-version prompt reloads it         |
| `CHANGESET_RETENTION_DAYS`    | 30         | Matches the Trash: an agent's work can be undone as long as a delete can |
| `CHANGESET_REVEAL_MS`         | 1500       | Long enough to notice, short enough not to clutter                       |
| `CHANGESET_TOAST_COALESCE_MS` | 10000      | One toast per burst of work                                              |

A changeset's element ops, inverse and result lines are stored beside its record, one row each, so only the tab
cap bounds a changeset.

Restyles and reverts count against the token's write rate limit ([Public API and API tokens](../015-api/public-api-and-tokens.md) §3.5).

## Observability and telemetry

- Logs: `[changeset] held`, `[changeset] relay-failed`, `[changeset] merged-on-save`,
  `[changeset] superseded-on-save`, `[changeset] reverted`, each with the site,
  tab, changeset id and counts, never content.
- Telemetry: category `Agent`, actions `Applied` (a site change or a restyle) and `Reverted`, type the front door
  (`Mcp`, `Cli`, `Api`, or `Editor` for the toast's Undo) ([Telemetry](../017-telemetry/telemetry.md)). The toast's Show
  tracks `Agent` / `Opened` / `Toast`.
