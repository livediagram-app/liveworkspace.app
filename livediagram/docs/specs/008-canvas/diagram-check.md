# Diagram Check

**Status: built, on trial** (Work Tracker 1928). Thomas, 2026-12-18: "Add a work item for that, but keep it not-ready
for my review so I can review it once built to decide whether to keep it." Its PR carries a Before merging step for him
to try it and keep or drop it.

livediagram already checks how a tab is drawn: the [diagram lint](../024-agents/diagram-lint.md) finds overlapping
boxes, arrows behind boxes, crossings, doubled lines, labels that collide or overflow and more. Until now only agents
read it (the CLI's `tab lint`, the api's `?view=lint`, the MCP's write results). **Diagram Check** shows it to people:
a tool in the footer's Tools that checks the tab on show, says what is wrong in plain words, and fixes what it can in
one press.

## Where it sits

- A tool in the footer's **Tools**, category **Organise**
  ([footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md) "The grid, in four
  categories"), after Tidy Up and Layers, named **Diagram Check**, its line "Find and fix drawing problems." (one line
  beside the Help and close pill, as the other tools' lines are). Its glyph is a clipboard with a tick. It is not pinned by default; it can be pinned like any tool.
- **Diagram mode only**, as Tidy Up is ([Layout cleanup](layout-cleanup.md) "The Tidy Up button"): Draw's sketches and
  Workshop's boards are shaped by their design, not by a graph's rules.
- **An Editor's only.** A Participant, a Viewer, a Community visitor, an embed and a one-tab link's frame never see it,
  in Tools or the pinned bar (share roles below).
- It opens **inside Tools** like every tool there, its body drawn by the editor, so the canvas's own state (the tab, the
  selection, undo) is the one it reads and writes.

## The count on its icon

- Its icon wears the shared count badge (footer-tools-menu.md "Marks on an icon"): the number of **problems** on the
  tab on show, errors and warnings together, amber. None at 0. Suggestions never count.
- Its spoken label names what it counts: "1 drawing problem", "4 drawing problems".
- The count is worked out in the browser from the tab the editor holds, so it fetches nothing.

## How it checks

- It runs the diagram lint (`lintTab`, `@livediagram/diagram-lint`) on the tab on show, **in the browser**, with no api
  call, plus the alt-text checks below.
- **It re-checks as the tab changes**, open or shut (the count needs it): after the tab has been still for
  `CHECK_SETTLE_MS` (600 ms), when the browser is idle (`requestIdleCallback`, at most `CHECK_IDLE_TIMEOUT_MS` later),
  never during a drag or while typing goes on, so a check never stands between a key and its letter. Switching tabs
  checks the new tab the same way.
- Its code loads only once it is offered (the lint and the fixes are a chunk of their own), so a visit that never
  reaches Diagram mode as an Editor pays nothing for it.
- A large tab stays fast: the lint skips its pairwise checks past 300 arrows (its own `LINT_MAX_ARROWS`) and costs about
  50 ms at that size, once per pause.

## What it shows

From top to bottom, under Tools' band (its title **Diagram Check**, its line the tool's line):

1. **The summary line.** "2 problems, 3 suggestions", in words that count ("1 problem", "No problems, 2
   suggestions"). A tab with no problems shows the **Looks good** state instead: a green tick in a soft circle,
   **Looks good**, and under it "Nothing on this tab needs fixing." (or "Nothing to check yet." on an empty tab, with
   no tick). Suggestions, when there are any, still follow it.
2. **Problems**, errors first, then warnings, in the lint's order. Each is a row:
   - a small severity mark (a red dot for an error, amber for a warning),
   - **one sentence in people's words**, naming elements by their labels in quotes, so a label reads as a name and not
     as words of the sentence ("The arrow from "Orders" to "Bus passes" passes behind "Payments"."), never a lint code,
     a ref or an id. An element with no label is named by its kind ("an unnamed
     square"); a long label is cut to `CHECK_NAME_MAX` (32) characters with an ellipsis,
   - on the right, its **Fix** button when the finding has a mechanical fix (below), or **Tidy Up** for a tangle.
     Pressing the row's text selects the elements it names and centres them in the part of the canvas in sight: beside
     the Tools panel on a wide screen, never under it.
   - **On a phone** Tools hugs its list (it takes only the height it needs, footer-tools-menu.md "Hugging its body on a
     phone"), and pressing a row's text steps Tools aside to a **peek**: a bar at the foot with the finding's sentence
     and **Show List**, the elements centred in the canvas above it. Show List (or Escape) brings the list back.
3. **Suggestions**, the lint's info findings (a duplicate label, an arrow against the flow, a drawing far wider than
   tall, a colour off the theme, a frame whose arrows mostly cross it) and the tab description below: one collapsed
   group, **Suggestions (3)**, under the problems. It opens in place; its rows work as problems' do.

Nothing is drawn on the canvas (Thomas's decision, through the card): no live marks, no outlines, so the canvas stays
quiet. Pressing a row is the way to see what it means.

## Fixes

A finding's fix in the lint is an edit operation ([Edit operations](../024-agents/edit-operations.md)). Diagram Check
offers a **Fix** button only where that operation is mechanical and safe to run as it stands:

| Finding                                | Fix button       | What it does                                                     |
| -------------------------------------- | ---------------- | ---------------------------------------------------------------- |
| An arrow behind a box, doubled lines   | **Reroute**      | Sets the arrow's line style to the one the lint found clears it  |
| An arrow behind a box, doubled lines   | **Move**         | Moves the box by the distance the lint gives, where no style did |
| A label struck through by a line       | **Move Label**   | Moves the label along its own line to the clear spot named       |
| An actor's name over its figure        | **Move Name**    | Sets the name under the figure                                   |
| A word, heading or card title cut      | **Widen**        | Sets the box's width to the one the lint gives                   |
| A card's description cut at its foot   | **Make Taller**  | Sets the card's height to the one the lint gives                 |
| A label needing more lines than it has | **Smaller Text** | Sets the box's text one size smaller, where the lint says so     |
| Two boxes overlapping                  | **Move Apart**   | Moves the second box beside the first                            |
| Text printed over text                 | **Move Apart**   | Moves the second text below the first                            |
| A member outside its frame             | **Move Inside**  | Moves it inside its frame                                        |
| An arrow pinned to a missing element   | **Delete**       | Deletes the broken arrow                                         |
| A colour off the theme                 | **Use Theme**    | Clears the colour so the theme paints it                         |
| Crossings, an extreme shape            | **Tidy Up**      | Opens Tidy Up in Tools, to pick a layout with its preview        |

- A fix that needs words only a person can choose (a shorter label, a new name, a new arrow) has no button: the
  sentence says what to do ("Shorten its label to 12 characters or fewer.").
- **Each fix is one undo step**, through the editor's own history-aware commit, and **syncs to everyone on the tab**
  as any edit does. The operation runs on the tab as it is at the press, through the agents' own engine
  (`applyEditOperations`); if it no longer applies (someone moved or deleted what it names), nothing changes and a
  notice says "That problem has changed. Diagram Check has looked again." A locked tab or a locked element offers no
  Fix: the button is disabled with its reason ("This tab is locked.").
- After a fix the tool checks again at once, so the fixed row goes and any new finding shows.
- Tidy Up closes Diagram Check and opens Tidy Up in Tools, whose previews show what each layout would do.

## Alt text

Diagram Check also finds what a screen reader cannot read:

- **A picture with no alt text**, or whose alt text is only its file name ("IMG_2041.jpg"): a problem (it counts).
- **The tab with no description**: a suggestion, shown only on a tab that holds something. A tab's description
  (`Tab.description`, one line, at most `TAB_DESCRIPTION_MAX` 250 characters, cleaned as an image's alt text is) is the
  tab's alt text: the canvas region's accessible description, read by a screen reader when the canvas takes focus.

Each such row has a **Describe** button that opens a field in place: **Describe this picture** (or **Describe this tab**), a text field with Save,
and **Write with AI** beside it, which fills the field with a sentence AI wrote, for the person to read, change and
Save. Nothing is written until Save; Save is one undo step and syncs.

- **Write with AI** is hidden while the person has **No AI** on (liveworkspace `ai-keys.md` "No AI"), signed out, and
  on a canvas kept Offline (the api reads the tab). It asks the api
  (`POST /api/documents/:id/tabs/:tabId/ai-alt-text`), on Ask's rules for which AI answers, its day and its credit
  (`AI_CREDIT_COSTS.diagramAltText`, 1, spent only once the words are in hand): for a picture the browser sends the
  picture scaled to at most `ALT_PICTURE_MAX_EDGE` (768 px) as a JPEG; for the tab the api reads the stored tab's
  outline. The answer is one or two plain sentences, at most 250 characters. Only an Editor of the canvas is answered;
  nothing asked or answered is logged.
- While it works the button reads "Writing…" and the field waits; a refusal says its fixed words under the field
  (No AI, today's limit, credits used, a key that failed, AI not set up).

## Share roles

- **Editor**: everything above.
- **Participant**, **Viewer**, a Community visitor, an embed, a one-tab link's frame: not offered (the tool, its count
  and its pinned button). The api's alt-text route answers an Editor of the canvas only (403 otherwise).

## Keyboard and screen readers

- The tool's list is a `list` of findings. Tab moves through the rows' text buttons and their Fix buttons in reading
  order; Up and Down move between rows' text buttons; Home and End go to the first and last. The Suggestions toggle is
  a button with `aria-expanded`.
- Each row's text button is named by its sentence, with its severity first ("Problem: the arrow from "Orders" to
  "Bus" passes behind "Payments"."); a Fix button by its action and what it acts on ("Reroute the arrow from "Orders"
  to "Bus"").
- The summary line is a polite live region: a change in the counts while the tool is open is read out.

## Telemetry

- `UI · Opened · DiagramCheck` when the tool opens.
- `UI · Used · DiagramCheckFix.<Action>` for each fix (`Reroute`, `Move`, `MoveLabel`, `MoveName`, `Widen`,
  `MakeTaller`, `SmallerText`, `MoveApart`, `MoveInside`, `Delete`, `UseTheme`, `TidyUp`).
- `UI · Used · DiagramCheckAltText` when a description is saved, `UI · Ran · DiagramCheckAltTextAi` when AI writes one.

Never a label, a finding's words or a description.

Engineering detail: [blueprints/diagram-check.md](blueprints/diagram-check.md).
