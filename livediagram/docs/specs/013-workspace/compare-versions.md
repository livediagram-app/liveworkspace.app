# Compare versions

Status: built (Work Tracker 1637)

Two versions of one tab shown as one picture, with what changed drawn on it, and a list of the changes beside it.
Until now the only way to see what changed in a diagram was the CLI's `tab diff`
([Document views](../024-agents/document-views.md) "diff"); History said who changed the canvas and when, and could
revert a snapshot, but never showed what moved. An AI change ([Drawing with AI](../024-agents/ai-drawing.md),
[Agent changesets](../024-agents/agent-changesets.md)) is the main reason to look: reviewing one is a click from
History. The blueprint is [blueprints/compare-versions.md](blueprints/compare-versions.md).

## Points

A **point** is one version of the open tab. Any two can be compared; the earlier one is **From**, the later **To**,
and To is **Now** unless someone picks another.

| Point               | What it is                                                                                                                                                                      | Who has it                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Now**             | The tab as this editor shows it, live: an edit by anyone while the view is open shows in it                                                                                     | Everyone who has the tab open                                                        |
| **Before a change** | One of the tab's changes (an agent's or the AI's changeset, the newest `CHANGESET_LIST_DEFAULT`): the tab now with that change taken back, exactly as its Revert would leave it | Everyone who may read the tab (the changeset list's own gate)                        |
| **A snapshot**      | The tab as the snapshot holds it; a tab the snapshot does not have compares as an empty tab                                                                                     | Whoever may use snapshots: an Editor of the whole canvas ([Snapshots](snapshots.md)) |

"Before a change" is the tab without that one change: elements someone changed since it landed stay as they are now,
as a revert leaves them (`kept`). So Before a change against Now shows that change, and nothing else.

## Where it opens

- **History** (the footer's Tools, [History](history.md) "In an editor's Tools"). Each snapshot pinned on the rail
  has **Compare** beside Revert. Each change on the canvas is pinned on the rail at its time too, in the AI sparkle's
  disc: "AI Change" over its credit ("Claude for Ana"), its summary, its tab's name and what it did ("3 added, 1
  changed, 2 removed"), with **Compare**. Compare opens the view on that point's tab, From that point, To Now.
- **Snapshots on their own** (an Editor through a share link): **Compare** on each row.
- **Search** (the command palette): **Compare Versions**, for anyone on a canvas stored on the server, Viewers
  included. It opens on the open tab, From the newest point it has, To Now.
- **Inside the view**: the From and To pickers list every point of the tab, newest first.

Never offered on a canvas kept Offline (its points are on no server), in an embed, a workbench frame or a Community
visit.

## The view

A screen over the editor (on a phone, the whole screen), named "Compare Versions" with the tab's name.

- **The header**: the tab's name, the **From** and **To** pickers with an arrow between them, a **Swap** button,
  and Close. The pickers name each point by kind and time ("Before “add fraud check” · 15 Nov, 14:32", or its credit
  where a change has no summary, "Snapshot · Before launch · 12 Nov, 09:10", "Now").
- **The picture**: To drawn as the export draws the tab (its theme, in the viewer's half
  ([Light and dark](../011-theme/light-and-dark.md)), its finish, paper and photos; no backdrop pattern), with the
  differences drawn over it. It pans (drag, or the wheel and two fingers) and zooms (Ctrl or Cmd with the wheel, a
  pinch, and the + and − buttons), and **Fit** shows all of it. It opens fitted.
- **The change list** beside the picture (a bottom sheet on a phone, which its handle raises and lowers):
  a count ("12 changes") over one row per element that changed, removals first, then the rest in the tab's reading
  order. Each row: the change's badge, the element's kind and label, and what changed in words ("Moved", "Resized",
  "Label “Pay” → “Payment”", "Restyled", "Note added"). What the CLI's diff only counts is
  named as people name it ("Table cells changed", "Chart data changed"), three names at most. Picking a row pans the picture to that element (on a phone, into
  the part the sheet leaves showing) and selects it:
  its mark thickens and draws over its neighbours inside a faint outer ring, and the row reads as selected. The arrow
  keys, Home and End move through the rows.
- **Read-only.** The view changes nothing; the canvas under it is untouched and keeps saving and receiving edits.
- **Revert This Change**: when From is a change, the list's head offers it to anyone who may edit the tab. It is
  that change's Revert, the same call the changeset toast's Undo makes, asked first in the shared confirm popover
  ("Revert this change?" over "Elements changed since stay as they are."); afterwards Now has moved and the view
  shows what is left. A Viewer or a Participant sees the list alone.
- **States.** Loading: the picture as a skeleton. A point that could not be read: the reason in the error
  words with Try Again. Two points the same: "No differences" in the list's place.

## How a change is drawn

Every kind has its own colour, its own badge glyph and its own line, so colour is never the only signal. The colours
are chosen by the paper the tab is drawn on (a light paper takes the deep shade, a dark one the light shade), each
mark sits on a halo of the paper's colour so it reads over any element, and the shades differ in lightness as well as
hue.

| Change     | On the picture                                                                                                                                          | Light paper | Dark paper | Badge |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------- | ----- |
| Added      | A solid ring round the element                                                                                                                          | `#15803d`   | `#4ade80`  | +     |
| Removed    | A ghost: the element as From had it, faint, under a dashed ring                                                                                         | `#991b1b`   | `#f87171`  | −     |
| Moved      | A faint dashed outline where it was and a faint trail from its edge to the edge of where it is, ending in an arrowhead (no trail where the two overlap) | `#1d4ed8`   | `#93c5fd`  | ↗     |
| Resized    | A ring                                                                                                                                                  | `#92400e`   | `#fcd34d`  | ⤡     |
| Relabelled | A ring                                                                                                                                                  | `#6d28d9`   | `#c4b5fd`  | T     |
| Restyled   | A ring                                                                                                                                                  | `#be185d`   | `#f9a8d4`  | ◐     |
| Changed    | Anything else (a note, contents, a field, rotation, an arrow's ends): a ring                                                                            | `#334155`   | `#cbd5e1`  | •     |

A ring goes round the element as it is drawn, so round a turned element's corners. An element with several changes (moved and relabelled) wears one ring in its first kind's colour and every badge. An
arrow's mark follows its line rather than a box.

## Share roles

[Share roles](share-roles.md): comparing is looking, so Editors, Participants and Viewers may all compare what they
can already see. Points follow their sources' gates: changes for anyone who may read the tab, snapshots for an Editor
of the whole canvas. A link confined to one tab ([Tab-scoped share links](tab-scoped-share-links.md)) compares that
tab only: its changes are that tab's alone and it has no snapshots. Revert This Change is offered only to a session
that may edit the tab, and the api refuses anyone else.

## One diff

The view's differences come from the CLI's tab diff model: `tabChanges(before, after)` in
`@livediagram/document-views` compares by element id and names each change's fields, and `diffView` (the CLI's
`tab diff`) prints the same entries. The editor classifies its entries into the kinds above; nothing is computed
twice or copied.

**A comment thread has changed** when someone changed it: a comment added, deleted or edited, a reaction, a request for
a response answered, or the thread resolved or opened again. Who a comment is credited to is no change: a snapshot, a
tab read and a comment that arrived live carry the author's id differently for each reader
([Snapshots](snapshots.md) "Whose ids a reader sees"), so ids and the server's own stamps are never compared.

## Speed

A 500-element tab diffs and draws inside one frame's budget twice over (a test keeps a CPU budget). The picture is one
SVG drawn once per pair of points (and again when Now changes, after the edit settles), the marks a second SVG over
it, and ghosts are part of that drawing, never live elements; pan and zoom move a transform. The view's code loads
when it first opens.

## Telemetry

`UI · Opened · CompareVersions` as the view opens (from any entry point), and `UI · Reverted · CompareVersions` when
Revert This Change is used ([Telemetry](../017-telemetry/telemetry.md)). Never a label, a point or which change.
