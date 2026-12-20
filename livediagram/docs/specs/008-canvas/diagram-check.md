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

The view is redesigned (Work Tracker 1976; Thomas, 2026-12-19: "Diagram check too looks rubbish and needs way more
amazing ui", "double scrollbar and huge list also when opening suggestions"). It shares one visual language with
[Trace](trace.md) (Work Tracker 1975): a soft card of two tiles at the top, small caps group headings with a count,
rows led by a small coloured mark, and the same row heights, type and spacing. The design and the directions weighed are
on the Design canvas linked from the PR (Option A, Grouped Problems).

From top to bottom, under Tools' band (its title **Diagram Check**, its line the tool's line):

1. **Two tiles**, **Problems** and **Suggestions**, each with its count in large figures and a line under it
   ("1 error, 3 warnings"; "worth a look"). They are the view's two tabs (a `tablist`): the chosen tile is raised and
   ringed in the brand colour, the other is a dashed outline. Problems is chosen when the view opens. With no problems
   the Problems tile turns green and reads "all clear".
2. **The chosen tab's findings, grouped by kind.** Findings of one kind (the lint's code, or a picture with no alt
   text, or the tab with no description) make one **group**. Groups are ranked so the most important reads first:
   errors, then warnings, then suggestions; within a severity, the group with more findings first; then the lint's
   order.
   - **A group of one** is a plain row: its severity mark, **one sentence in people's words** (as before: elements
     named by their labels in quotes, an unnamed one by its kind, a long label cut to `CHECK_NAME_MAX`, 32, with an
     ellipsis), any advice in a smaller line under it, and its **Fix** (or **Tidy Up**, or **Describe**) button on the
     right.
   - **A group of two or more** is one row with the kind's title ("Own colours, not the theme's", "Arrows behind
     boxes"), its count ("19 elements"), a **Fix All** button where two or more of its findings have a one-press fix,
     and a chevron. It starts folded; pressing its title opens it in place to one row per finding, each naming only
     the element it is about ("An unnamed square", "The arrow from "Checkout" to "Enter card details"") with that
     finding's own Fix button. Past `CHECK_GROUP_SHOWN` (8) rows an open group ends with **Show N more**.
   - The **severity mark** is a small rounded square holding a glyph, so colour is never the only sign: a red alert
     circle for an error, an amber triangle for a warning, a sky light bulb for a suggestion.
3. **Looks good**, in place of the findings, when the Problems tab has none: a green tick in a soft circle, **Looks
   good**, "Nothing on this tab needs fixing.", and, when there are suggestions, a **Review N suggestions** link that
   chooses that tab. When problems were fixed while the view was open and none is left, it reads **All fixed**,
   "Every problem on this tab is fixed.", instead. On a tab with nothing on it the view is the shared compact empty state, **Nothing to check yet**:
   "Draw something and Diagram Check looks at it as you go.", with no tiles.

**One scroll area.** The view scrolls only as Tools' own body scrolls: nothing inside it has a scroller of its own, so
opening Suggestions or a long group never shows a second scrollbar (Thomas's screenshot, 2026-12-19). The tiles stay
put above the list as it scrolls.

Pressing a row's text selects the elements it names and centres them in the part of the canvas in sight: beside the
Tools panel on a wide screen, never under it. The pressed row stays marked (a brand tint) until another is pressed or
it is fixed, so the list says which finding the canvas shows. **On a phone** Tools hugs its list (it takes only the
height it needs, footer-tools-menu.md "Hugging its body on a phone"), and pressing a row's text steps Tools aside to a
**peek**: a bar at the foot with the finding's mark and sentence and **Show List**, the elements centred in the canvas above it. Show List (or Escape) brings the list back.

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
  Fix: the button is disabled with its reason ("This tab is locked.", or "This element is locked." when the element
  the fix changes is locked, by its own lock or its layer's). A picture that is locked offers no Describe the same way.
- **Fix All** runs every one-press fix of the group, in the list's order, on the tab as it is at the press, each on
  the tab the one before left: **one undo step** for the lot. A fix that no longer applies by its turn (an earlier
  one in the same press moved what it names) is skipped; if none applies, the changed notice shows. A fix on a locked
  element is left out of Fix All, and Fix All is disabled when every one of its fixes is on a locked element.
- **Feedback**: each fix, and Fix All, says what it did on the shared toast at the foot, with **Undo**: "Used the
  theme on 19 elements.", "Rerouted the arrow from "Orders" to "Bus"." (`fixToastWords`). Undo there is the editor's
  own undo of that one step. While a fix runs its button reads "Fixing…" and is disabled.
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
  outline. The answer is one or two plain sentences, at most 250 characters. Only an Editor of the whole canvas is
  answered: a one-tab link is refused (403), even one that may edit its tab. Nothing asked or answered is logged.
- While it works the button reads "Writing…" and the field waits; a refusal says its fixed words under the field
  (No AI, today's limit, credits used, a key that failed, AI not set up).

## Share roles

- **Editor**: everything above.
- **Participant**, **Viewer**, a Community visitor, an embed, a one-tab link's frame: not offered (the tool, its count
  and its pinned button). The api's alt-text route answers an Editor of the whole canvas only and refuses everyone
  else (403), a one-tab link with edit rights included: hiding the tool is not the gate, the route is.

## Keyboard and screen readers

- The two tiles are a `tablist` of two `tab`s (Left and Right move between them and choose, Home and End to the
  first and last, one tab stop); the findings under them are the chosen tab's `tabpanel`, named by it.
- The findings are a `list`. Tab moves through the rows' text buttons and their Fix buttons in reading order; Up and
  Down move between rows' text buttons (a group's title button included); Home and End go to the first and last. A
  group's title button has `aria-expanded`, and is named by its title and count ("Own colours, not the theme's, 19
  suggestions"). Fix All is named by what it does ("Use Theme on all 19").
- Each row's text button is named by its sentence, with its severity first ("Problem: the arrow from "Orders" to
  "Bus" passes behind "Payments"."); a Fix button by its action and what it acts on ("Reroute the arrow from "Orders"
  to "Bus"").
- The summary line is a polite live region: a change in the counts while the tool is open is read out.

## Telemetry

- `UI · Opened · DiagramCheck` when the tool opens.
- `UI · Used · DiagramCheckFix.<Action>` for each fix (Fix All sends it once for each kind of fix it ran) (`Reroute`, `Move`, `MoveLabel`, `MoveName`, `Widen`,
  `MakeTaller`, `SmallerText`, `MoveApart`, `MoveInside`, `Delete`, `UseTheme`, `TidyUp`).
- `UI · Used · DiagramCheckAltText` when a description is saved, `UI · Ran · DiagramCheckAltTextAi` when AI writes one.

Never a label, a finding's words or a description.

Engineering detail: [blueprints/diagram-check.md](blueprints/diagram-check.md).
