# Data-linked shapes

Status: **built** (Work Tracker 1638): a shape (or every shape on a tab, by a key column) linked to a liveplanner Sheet
row or Board card, rules that colour it and a label and badge that show its values, kept live, with the no-access
state, the Link to Data and Data Rules dialogs, help articles in both products and telemetry.

## Why

Lucid's data linking (shapes bound to spreadsheet rows, coloured and labelled by their values) is a large part of why
teams buy it. A livediagram shape held only what was typed into it, while the data a status diagram needs already
lives in liveplanner Sheets and cards. Linking across the two products is something no single-product tool offers.

## What

- A shape follows one **record** of a plan ([plan records](../../../../liveworkspace/docs/specs/004-index/plan-records.md)):
  a Sheet **row** or a Board **card**.
- Its **rules** colour it from the record's values: "When Status is Down, Rose, thick border". The first rule that
  matches styles it; with none matching the shape keeps its own style.
- **Label shows** puts one field's value under the shape's own words; **Badge shows** puts one field's value in a pill
  on its bottom-right corner, its dot in the matched rule's colour.
- Clicking a linked shape shows its record (the row card) and opens it in liveplanner.
- Changes in the plan show on the diagram live, without a reload.

## The link

`dataLink` on a `ShapeElement`, `ShapeDataLink`:

- `plan`: the plan's item id.
- `source`, one of:
  - `{kind: 'row', sheetId, row}`: one Sheet row by its stable row id (One Row or Card).
  - `{kind: 'key', sheetId, column, value}`: the first row whose `column` (the header's name) holds `value` (Many
    Shapes by Key; `value` is the shape's words when it was linked).
  - `{kind: 'card', boardId, card}`: one card of a Board tab.
- `rules`: at most 12, in order, each `{field, op, value?, look}`:
  - `field`: a field's name as the plan names it (a Sheet's header, or Title, Status, Priority, Assignee, Labels, Due).
  - `op`: `is`, `isNot`, `contains`, `above`, `below`, `empty` or `filled`. Text compares trimmed and case aside;
    `above` and `below` read the leading number of both sides ("940 ms" is 940) and never match a value with none.
  - `look`: any of `fill` and `stroke` (colours as a fill or border stores them) and `thick` (a thick border).
- `label?`, `badge?`: the fields Label shows and Badge shows.
- `base`: the shape's own `fillColor`, `strokeColor` and `strokeWidth` when it was linked (each absent when it had
  none), so no rule matching puts it back.
- `shown?`: the index of the rule whose look the shape's own colours carry now; absent means its own (`base`).

The link holds no values: no label, no badge word, no row. Everything a person without access to the plan reads from
the diagram is the shape's colours, and the rules the Editor wrote.

Validation (`isShapeDataLink`, the tab save, the room and the API alike): ids at most 64 characters, field names and
values at most 200, colours at most 32 characters of `#`, letters, digits and `-`, at most 12 rules, `shown` an index
of one of them. A malformed link is an invalid element naming `dataLink`.

## How it is drawn

- **The colours are the shape's own.** When a person who may edit the diagram has it open and can read the plan, the
  matched rule's look is written into the shape's `fillColor`, `strokeColor` and `strokeWidth` quietly (no undo step),
  and `shown` says which rule that was. A rule with a fill also writes `textColor`, the ink that reads on that fill
  (near-black or white, `inkOn`), so a pale Status Colours tint keeps readable text in the dark appearance and in a
  dark export, where an unset text colour is light; `base` keeps the shape's own `textColor` for when no rule matches. When no rule matches, `base` is written back. A colour is only written when
  the matched rule changes, so a person who restyles a linked shape by hand keeps their colour until the data moves.
- **Live for every reader with access.** A Participant or Viewer who can read the plan sees the matched rule's look
  drawn over the stored colours at once, before any Editor saves it.
- **The label** is a second line under the name, in the shape's text colour, small (12px at 100%), truncated to the
  shape's width, shown only on a shape at least 48px tall: the name is laid out in the shape above a 24px band at its
  foot (`DATA_LABEL_ROOM`), and the label sits in that band, clear of the badge's overhang.
- **The badge** is Live Status's pill ([live-status.md](live-status.md) "The badge"): on the bottom-right corner,
  overhanging it by 10px to the side and half its height below, a dot
  in the matched look's border colour (else its fill, else grey) and the value. A shape that also has a Live Status
  badge shows the data badge at its bottom-left. Both hide below `ADORNMENT_MIN_ZOOM`.
- **The indicator** (indicator option A, approved 2026-12-09): a **table glyph** among the shape's
  [element indicators](../008-canvas/element-indicators.md), after the link and before the note; it turns into a
  **lock** for a reader who cannot open the plan. Its hover card says "Linked to <plan> · row 4" (or "Linked to a plan
  you can't open"); pressing it opens the row card.
- **The corner badge**: while any shape on the open tab is linked, the editor's corner card leads with "<plan> · live"
  (a sky dot), or "<plan> · paused" (a grey dot) while the plan cannot be reached; a phone shows its glyph alone.

## The row card

Selecting one linked shape (not while its words are edited, a drag runs, its context menu is open, or Link to Data or
Data Rules is open) shows its card beside it, to its right, kept on screen; a phone shows it as a bottom sheet instead.
The card comes back as a tap on the shape lifts, so the click the browser sends after a finger's lift is swallowed and
never presses a row of the sheet that has just opened under it.
It steps aside for the dialogs and the context menu so it never covers their buttons or rows, and comes back when
they close.

- Header: the matched look's dot, the shape's words, and where it comes from ("Row 4 · Services", "WI-12 · Roadmap").
- Each field and its value, in the plan's order (at most 12, the rest counted), then "Updated 12 seconds ago".
- "Rule matched: Status is Down", or "No rule matches: it keeps its own style".
- **Open in liveplanner** (a card opens at `#item=<card>`, a row at its Sheet's tab `#t=<tab>`), **Rules** (an Editor's)
  and, on a phone, **Change Row** (an Editor's).
- **Reading**: a skeleton line while the first read is on its way.
- **Missing**: "This row is no longer in Services" (or "This card is no longer on Roadmap"); the shape keeps its last look.
- **No access**: "Linked to a plan you can't open. This shape shows how it last looked. Its values stay in the plan."
  with **Request Access** for a signed-in account (`requestAccess` on the plan, [request-access.md](../../../../liveworkspace/docs/specs/004-index/request-access.md)), then "Asked. You'll hear when it's shared with you.". No values, no plan name.
- **Paused**: "Can't reach the plan right now. Trying again when it changes or when you reopen the canvas."

## Link to Data

The element menu's **Resources** offers **Link to Data…** after Live Status and before Send to Plan, to an Editor on an
unlocked shape that takes a badge (not a self-drawing kind), signed in, not offline, an embed or a Community post. It
opens the **Link to Data** dialog:

- **One Row or Card** / **Many Shapes by Key** tabs.
- A plan picker (the person's plans, most recent first, with a search), then the plan's Sheets and Boards as one list.
- **One Row or Card**: the rows (or cards) with a search, each a radio row showing its first three fields; the row
  whose key matches the shape's words is picked first. **Link Row** (or **Link Card**).
- **Many Shapes by Key** (Sheets only): the key column (the first column by default), and a note "Each shape on this
  tab whose words match a <Service> follows that row. 4 of 5 rows match, and 1 shape has no row." Shapes match by their
  words, trimmed and case aside, and must take a badge and not be locked. **Link 4 Shapes**.
- Linking writes every link in one undo step, carrying the rules, label and badge already set (a first link gets
  **Status Colours** for a field named Status when it has one, Label shows nothing and Badge shows that field), then
  opens Data Rules.
- An Editor whose plan cannot be read sees why ("Couldn't open this plan") and can pick another.

## Data Rules

**Rules…** on the card, or **Link to Data…** on a linked shape, opens **Data Rules**:

- "Payments follows Services, row 4. The first rule that matches styles it." (for a key link: "4 shapes follow
  Services by Service.").
- One row per rule as a sentence: **When** [field] [op] [value] **→** [fill] [border] [Thick], with a remove button;
  the rule that matches now is marked "Matches now". Rows reorder by drag, or by Move Up and Move Down for the
  keyboard. The value is a dropdown of the field's choices when the plan gives them, else a text field; `empty` and
  `filled` take none.
- **Add Rule** (at most 12) and **Status Colours**: one rule per choice of the picked field in its own colour (the
  choice's colour as the border, a soft tint as the fill), or, with no choices, the usual three: Up green, Degraded
  amber, Down red, thick.
- **Label shows** and **Badge shows**: a field, or Nothing.
- A live preview of the shape with the current record.
- **Save** writes the link's rules, label and badge (on every shape a key link joined, when the link is one) and the
  matched look, in one undo step. **Unlink** (and **Unlink All** for a key link) removes the link and keeps the shape
  exactly as it looks now. Cancel and Escape change nothing.
- Without access to the plan, the dialog says so and offers only Unlink.

Colours are picked with the one colour picker's swatch button ([colour-picker.md](../004-interface-design/colour-picker.md)).

## Keeping in step

`useDataLinks` (the editor): every distinct record source on the open tab (`plan` and Sheet, or `plan` and Board) is
read once with the person's own token and the diagram's grant as the watch, never per shape. The room's
`source-changed` frame re-reads each source it names (a Sheet's id, or `cards` for a Board). No polling. A source read
is `live`, `locked` (404: the person cannot open the plan, or the Sheet or Board is gone from their reach), `paused`
(any other failure) or `reading`. The first read waits for sign-in and the document, as linked charts do.

## Who may

| Role            | What it may do                                                                                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Editor**      | Link, change rules, label and badge, unlink; its open session saves the matched look quietly.                                                                           |
| **Participant** | Sees the styling, and the values and Open in liveplanner if they can open the plan. Never links: `dataLink` is kept as stored on its updates and dropped from its adds. |
| **Viewer**      | As a Participant, read-only, in the editor, a share link and Present.                                                                                                   |

Access to the values follows each reader's own access to the plan, never the diagram's.

## Copies, exports and templates

- **Duplicate, copy and paste** keep the link, as live data does.
- **Exports** (PNG, SVG, PDF, Mermaid, the tab's JSON, Excalidraw) draw the shapes as the exporter sees them (the
  live look when they can read the plan, else the last saved), with the matched look's text ink, and carry **no link
  and no values**: no label, no badge, no `dataLink`. Mermaid writes the colours as `style` lines
  ([mermaid.md](../020-import-export/mermaid.md) "Colours").
- **Save to Library** and a **Community** post or copy drop the link and keep the colours.

## Telemetry

`Element·Linked·DataLink` (a link made, once per Link press), `Element·Changed·DataRules` (Data Rules saved) and
`Element·Cleared·DataLink` (unlinked), charted as **Data Links** on the liveworkspace telemetry page. Never a plan,
field or value.

## Help

[Link Shapes to Plan Data](/help/canvas/links/data-links/) in livediagram's help, under Links beside Live Service
Status; liveplanner's help has [Show a Plan on a Diagram](/help/plan/diagram-links/) under Sheets.

## Performance

- One read and one watch per record source per open diagram, however many shapes follow it; a frame re-reads only
  the sources it names.
- A read answers at most 500 records; each shape finds its record through one map lookup per read (rows by id, keys by
  `column|value`, cards by id).
- Each shape's view (`DataLinkView`) is kept in a store and handed out per shape, so a read re-renders only the shapes
  whose look, label or badge changed.
- The quiet save is one tick for every shape whose matched rule changed, none when nothing did.
- Measured: 300 linked shapes on one Sheet re-evaluate in well under a frame (`data-link-view.test.ts`).

## Errors and edge cases

- A row deleted, or a key no row holds: the card says so; the shape keeps its last look.
- A field renamed in the plan: a rule naming the old name stops matching; Data Rules shows the field as "(missing)".
- A plan deleted or the access lost: locked, last look kept, no values; Unlink keeps the look.
- Offline or the plan's app down: paused; last look kept.
- A linked shape locked: it keeps following; only its link and rules wait for it to be unlocked.
