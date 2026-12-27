# AI drawing

**Status: built** (Work Tracker 1635; naming, Work Tracker 1665). Blueprint: [blueprints/ai-drawing.md](blueprints/ai-drawing.md).

**Draw with AI** is a prompt in the editor that draws a new diagram on an empty tab or into a chosen empty area, and
changes the diagram already there in place: add a step, add error paths, rename, restyle, regroup into lanes, turn a
list into a flowchart, on the selection or the whole tab. Owner, on the card: "it needs to be seriously good, it can't
produce poor results, it should also be able to edit existing diagrams to do things like add or change things without
rebuilding the whole diagram."

It is the agents' own path with the person's prompt as the agent: the AI reads the tab as a
[view](document-views.md), answers in [edit operations](edit-operations.md) (or, to draw something new, a graph the
graph engine lays out), the api compiles them with the changeset engine, checks the result with the
[diagram lint](diagram-lint.md), repairs what fails, and the change lands as an [agent changeset](agent-changesets.md):
one undo step, credited, revertable from history, live for everyone. Ask AI ([Ask AI](../013-workspace/ask-ai.md))
answers questions about a canvas and changes nothing; Draw with AI changes it.

## Domain language

| Term             | Means                                                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Draw with AI** | This feature: the tool in Tools, its prompt and its turns                                                                   |
| **prompt**       | What the person types, up to 1,000 characters                                                                               |
| **create**       | A prompt answered with a new drawing: a graph laid out by the graph engine and placed into the area                         |
| **edit**         | A prompt answered with targeted edit operations on the tab's elements                                                       |
| **area**         | Where a create lands: the tab's origin when the tab is empty, else a free place beside the content, or a chosen empty frame |
| **scope**        | What an edit may touch: the selection when there is one, else the whole tab                                                 |
| **draft**        | A planned change not yet written: its operations, the base it was planned on, and the result tab for the preview            |
| **preview**      | A draft shown before it is written, with **Accept**, **Try Again** and **Discard**                                          |
| **quality gate** | The lint check every draft passes before it is shown or written                                                             |
| **repair**       | What turns a draft that fails the gate into one that passes: the engine's own fixes, then one more ask with the findings    |
| **turn**         | One prompt and what came of it: the AI's words, the draft, and whether it was applied, discarded or undone                  |
| **title**        | A create's short name for what it drew, from the same answer: what names the canvas and the tab while they are unnamed      |

## The tool

- **Where.** A row in the footer's Tools, **Draw with AI**, in the **Automate** group (beside Automations: the AI does the work), a wand drawing sparks (its own glyph, not Ask AI's sparkle), its
  hover card "Describe a diagram, or say what to change on this tab." It opens inside Tools (480 px, kept open beside
  the canvas, as Ask AI does), so the canvas stays in view while the AI works.
- **Two more ways in**, each opening Tools at the tool:
  - **The empty tab's start** (Start Diagramming): **Draw with AI** leads the rail's foot, above Import. Pressing it
    closes the start and opens the tool, its field focused.
  - **The selection's toolbar** (the quick bar over one element, and the bar over several): **Edit with AI**, the
    sparkle, for an Editor; its hover card "Say what to change on the selection, and AI changes it.". The tool opens scoped to
    that selection.
- **The scope line** sits above the field, saying what the next prompt works on, in fixed words: "Draws on this empty
  tab", "Changes the 4 selected elements", "Changes this tab (31 elements)", or "Draws into the selected frame". It
  follows the selection live; nothing in it is ever the person's content.
- **Before the first turn**: the empty state **Describe It, AI Draws It**, one line ("Draw a new diagram, or say what
  to change. AI only changes what you ask for.") and three suggestions under **Try**, for the scope:
  - an empty tab: "A login flow with error handling", "An org chart for a 12-person startup", "Microservices for an
    online shop";
  - a selection: "Add error paths to these steps", "Put these in swimlanes by team", "Make these read top to bottom";
  - a whole tab: "Add a retry loop where it can fail", "Make the decisions diamonds", "Tidy the layout".
- **The box** is the shared Ask box (`AskComposer`) with its AI pill (`AnswerWith`), "Describe a diagram or a change"
  ("Refine it, or ask for more" once a turn is there), Enter to send, Stop while a turn runs, **New Chat** to clear the
  thread. With Pro on and built-in AI, the pill says the cost, "Built-In AI · 2 credits".
- **A turn** is the person's prompt as a bubble, then the AI's words with the sparkle ("Drawing…" while it works, the
  plan, the gate and any repair together), then:
  - **a small edit** (at most `AI_DRAW_PREVIEW_MIN_CHANGES - 1` elements added, changed or removed) is written at once:
    the **Changes** box lists what changed (a line an element: "Added Square “Retry”", "Changed Arrow “Pay → Ship”:
    label", "Removed Square “Old step”", at most 12 lines, then "and 7 more changes") with **Undo**;
  - **a create, or a larger edit**, waits as a **preview**: a picture of the tab as the change would leave it, drawn
    as the viewer's canvas will draw it (its half of the theme, its photos), the elements it adds and changes outlined
    in the brand colour, the Changes box under it, and **Accept**, **Try Again** and **Discard**. Accept writes it,
    Try Again asks again with the same prompt (another turn's worth of AI), Discard drops it. A preview never changes
    the canvas.
- **Undo** on the newest written turn reverts its changeset (the same revert as a changeset toast's Undo); the box then reads
  **Undone** with its lines struck through. Cmd/Ctrl+Z is the person's own history and, as for every changeset, never
  reverts it ([Agent changesets](agent-changesets.md#revert), locked decision 1); the turn's Undo and the toast's are
  the one step back.
- **A failure** says its fixed words in the Callout every Ask failure uses, **That Could Not Be Done**, with **Try
  Again**.
- **The thread is the page's**, kept per tab while the canvas is open (the shared AI thread store, as liveplanner's
  Plan AI and livedesign's Model AI keep theirs); a reload starts afresh. Nothing of it is stored.

## Follow-ups

A follow-up refines the last result in context rather than starting over: "make it vertical", "add a retry loop",
"call the first step Sign In". Each prompt is sent with the last 4 turns' prompts and what each did (its summary and
the refs it added or changed), so "it" and "the last one" read as the person means them.

- After a written turn, the follow-up is an **edit** of the tab as it is now, which holds that turn's result. "Make it
  vertical" becomes a `layout` of the elements the last turn drew, direction down; the rest of the tab is not touched.
- While a preview waits, a follow-up **replaces it**: the preview is discarded and the AI is asked again with the
  earlier prompt and the new one together ("A login flow" then "with a password reset branch"). The canvas was never
  changed, so nothing is undone.

## Create

A create is answered with a **graph** (nodes, edges, groups, a style and direction), the input the MCP and the CLI draw
with ([MCP server](../015-api/mcp-server.md) §4.7), so the AI picks palette elements for the job and the graph engine
lays them out:

- **Palette elements by kind of diagram**: a flowchart's start and end stadiums, steps and decision diamonds; an
  architecture's services, data stores as cylinders and tech icons; a sequence's participants and messages in order;
  an org chart's person cards (a `role`); a mind map radial round its centre; swimlanes as `lanes`; a BPMN process
  with its events, tasks and gateways; a C4 level's cards and boundaries; a cycle as a ring; a UML class diagram's
  classes and an ER diagram's tables as entities, their member or column rows given as `fields`.
- **The tab's look**: the graph is built in the tab's own theme, so its tones are the tab's colours; it takes the tab's
  line style when the tab already has arrows.
- **Icons from the catalogue**: a node's icon is the line-art or Technology icon its id names, else the closest one its
  words name (`postgresql` draws as postgres), else none; an id the catalogue does not hold never draws as the
  missing-icon mark.
- **Where it lands**: on an empty tab, at the tab's origin; into a selected empty frame or lane, inside it below its
  heading, the frame growing to hold it; otherwise right of what the tab holds, a gap of `AI_DRAW_PLACE_GAP_PX` clear
  of it, top-aligned. The editor that asked brings it into view as it lands. Ids the tab already uses are renamed, so a
  create never collides with what is there.
- **Its ids are slugs** of its labels, as agent-built tabs take, so a follow-up names them cheaply.

## Edit

An edit is answered with **edit operations** in the line form, on the refs the tab's outline prints: `add`, `set`,
`rm`, `move`, `connect`, `rewire`, `insert`, `wrap`, `unwrap`, `order`, `layout`. The engine's own rules are what keep
an edit targeted ([Edit operations](edit-operations.md#layout-on-edit)):

- an element the operations do not name keeps its id, place, size and style (a `move` it makes room for is a shift
  along the flow, reported, of only what stands in the way: a step in another column of a flow down the page stays
  where it is);
- a new box matches its siblings' size and text size, a new arrow the tab's line style, a new element's colour a theme
  slot, so new elements look like the ones beside them;
- selectors are refs the outline printed; a selection is the AI's `selected`;
- a UML class, an enumeration and an ER table are **entities**: `add entity label="…" entityFields=[…]` draws one with
  its rows, one `{ "name", "type", "key" }` per member, value or column, written in the tab's own row style (a class's
  visibility mark and typed members, an enumeration's values, a table's key columns), and `set … entityFields=[…]`
  changes them. The outline prints an entity's rows in braces, each its name and type. A request for a "table" or a
  "class" on a class or ER diagram is such an entity, never a grid table.

An edit **never redraws**: `replace` is not offered to it, and an answer that would remove at least half of the tab's
elements (`AI_DRAW_REDRAW_SHARE`) on a tab of 4 or more is refused as a redraw and asked again once, then said as a
failure. A prompt that asks to clear the tab is the person's to do by hand.

## The quality gate

Every draft is linted before it is shown or written, the whole result tab, and compared with the tab's lint before the
change. A draft **fails** when it brings in, on an element it added or changed:

- an `error` (`box-overlap`, `arrow-dangling`), and any partial overlap of a box it added or changed with another box,
  connected or not: the lint lets boxes no arrow connects overlap, as decoration a person placed, and the AI places
  nothing as decoration (a box wholly inside another, and a frame or lane holding boxes, are not overlaps);
- an unreadable label (`label-overflow`, `text-overflow`, `label-collision`);
- an arrow through a box or on top of another (`arrow-behind-box`, `edge-overlap`);
- or, tab-wide, the `edge-crossings` warning the tab did not have;
- or, tab-wide, anything the **layout measure** finds that the tab did not have. The lint counts a crossing pair once
  and lets one near any line's end go, and does not look at frames; the measure reads every line's drawn path and
  finds each pair of lines that cross (and how often), a line that runs along a frame's or lane's border
  (within 12 px of it for 12 px or more), a line through a frame neither of its ends is in, a line through
  or grazing a shape it does not join (within 12 px), and a line that merges into another's path on the way into the
  same box (lines out of one box may share a trunk). Each is said to the AI as a finding with its fix.

What the tab already had is not the draft's: a gate that held an edit to findings the person drew would refuse every
edit of an untidy tab.

**Routing round** comes before the gate: every elbow the measure flags is searched again by the graph look's detour
router, every shape solid, every frame holding neither end a wall, every frame border and every other line a run it
pays to share or cross, and the new way is kept only when the whole drawing measures better. On a create every line
may move; on an edit only the lines it added or changed, and a line the person drew only where the edit set something
down on its path. A straight line on a tab of elbows may become an elbow to go round; a curve stays a curve.

**Repair**, in order, until the draft passes:

1. **The engine's**: a create whose graph tangles is drawn again untangled (`untangleGraph`: every direction and line
   style, kept only when clearly better).
2. **Re-placing what it added**: an edit whose new boxes (at most `AI_DRAW_REPLACE_BOXES_MAX`, 2) bring in findings
   tries each such box on each side of the element it is joined to (right, below, left, above, as a `move` with a
   placement after the answer's operations), and keeps the one that brings in fewest findings, the nearer on a tie.
   A placement that jumps past a box in the way (a class put right of `Customer` landing beyond the enumeration beside
   it, its line drawn through the enumeration) then no longer fails the turn.
3. **One more ask**: the AI is sent its own answer and the findings, each with its fix phrased as an operation the
   vocabulary has (a placement, `set … line=angled`, a label), and answers again; the new answer goes through the gate
   from the start.

A draft that still fails is **not shown**: the turn says "AI couldn't draw that cleanly, so nothing was changed. Try
saying it another way." A broken result never reaches the canvas or the preview. An answer the engine refuses (a
selector that matches nothing, a value off the vocabulary) is asked again once with the engine's own rejection text,
as Model AI asks again with its reader's words.

At most `AI_DRAW_ASKS_MAX` (3) asks a turn: the first and up to two more, each sent with what was wrong with the
answer before (it did not read, the engine refused it, it was a redraw, or it failed the gate). The turn's failure is
the last answer's.

## Writing it

Accept (or a small edit) writes the draft as one changeset through the changeset pipeline, with its base: the tab
revision the draft was planned on and the fingerprint of every element it targets.

- **Never clobbers a person.** A person who changed an element the draft targets since it was planned wins: the write
  is refused (`409 changeset_conflict`), nothing is applied, and the turn says "The canvas changed while AI was
  drawing, so nothing was changed. Try again." An element someone else has selected is held against the AI as against
  any agent (`409 elements_held`): "Someone is working on part of this, so nothing was changed. Try again in a
  moment." The person's own selection never holds against their own AI. Changes elsewhere on the tab rebase as they
  do for every agent.
- **Credited** as an agent's changeset: the author is the person, the agent **livediagram AI**, so the canvas's
  history lists it as "livediagram AI for Ana" and the toast anyone who did not see it land gets reads "Ana changed 9 elements: Login
  flow with error handling · Show · Undo". Its token is the person's AI (`ai:<account>`), never an API token.
- **Live for everyone**: relayed to the room as every changeset is, each touched element outlined in the person's
  colour; the editor that asked brings them into view, framed as the changeset toast's Show frames them (the tab,
  then every touched element, no closer than 100%), once the room has relayed them. With the Draw with AI panel
  still open, the frame lands in the canvas it leaves free: beside it on a wide screen, above the sheet on a phone
  (the Map's fit clear of a panel, whichever side keeps the drawing larger). Where that room would shrink the drawing
  below half its size in Fit's frame (a phone's sheet standing over nearly all the canvas), the frame is Fit's, so
  the drawing shows whole and centred once the sheet is lowered, never as a speck at the canvas's edge.
  The asking editor sees it land on the tab in view, so it gets the highlight and no toast
  ([Agent changesets](agent-changesets.md) "In the editor"); the turn's Undo is its one-click Undo. Had the person
  moved to another tab or hidden the page meanwhile, the toast comes as for any unseen changeset.
- **Revertable**: its Undo is the changeset revert; the history keeps it `CHANGESET_RETENTION_DAYS`.

## Naming

Owner, on the card: "when I draw with AI, name the diagram canvas based on the diagram automatically, and the tab". A
create names what it lands in, as a first label does ([Document structure](../006-document/document-structure.md)
"Auto-rename on first edit"):

- **The title.** A create's answer carries a short `title` for the drawing, 2 to 5 words in Title Case ("Login Flow",
  "Online Shop Services"), at most `AI_DRAW_TITLE_MAX` characters. It comes in the same answer as the drawing, so naming
  asks nothing more and costs no more credits. With no title, the graph's own `title` stands in, else the answer's `summary`
  without its leading "Draw" ("Draw sign-in flow" names it "Sign-In Flow"), as that names the whole drawing, and only
  then the label of the drawing's most prominent element (the largest box it adds that has words; the first of equal
  ones), which names one step. Each in Title Case, hyphenated parts too. Never a second ask. A repair ask's answer carries its own title.
- **What it names**, once the create is written (Accept): the canvas, while it still has a blank's default name
  ("Untitled canvas" and the rest of the untitled names), and the tab it drew on, while that still has its default
  name (`Tab 2`) and is not a connected tab. Each name is capped as every name is
  ([Name length](../006-document/name-length.md)).
- **A person's name is never replaced.** A canvas or tab with any other name keeps it, and a name a draw gave is no
  longer a default, so a second draw on the tab leaves it. An **edit names nothing**: "make the decisions diamonds" is
  no name for a canvas. A preview names nothing either: Discard and Try Again leave the names as they were.
- **Through the normal renames.** The canvas's name is the header's, so the window title, the Explorer and the index
  take it and the room tells peers, as a rename in the header does; the tab's name reaches peers as a tab rename. Like a
  first label's naming, neither is a step of the person's own Cmd/Ctrl+Z history.
- **Said in the turn.** The Changes box ends with a line a name: "Named the canvas “Login Flow”", "Named the tab
  “Login Flow”".
- **Undo** on the turn reverts the drawing and puts back each name it gave, unless someone has renamed it since (a
  name someone chose is theirs). A changeset is one tab's elements and never carries a name, so the names ride beside
  it, given and taken back by the editor that asked: a revert from the canvas's history by anyone else reverts the
  drawing and leaves the names.

## Presence

While a turn is drawing, the AI shows in the tab's presence stack as the person's agent ("Ana's Agent"), status
"Drawing with AI", its focus rings on the selection it works on, so collaborators see the AI at work before anything
lands. It is set when the plan starts, for at most two minutes, and cleared when the plan is done; the change itself
then arrives as the agent's changeset, outlined ([Agent presence](agent-presence.md#presence)). Its status line is fixed words: the prompt is
never shown to anyone else.

## Share roles

- **Editor**: draws and edits.
- **Participant**: not offered. A Participant changes the board's content (stickies, text, images, words on elements)
  and never its shape ([Share roles](../013-workspace/share-roles.md#what-a-participant-changes)); a drawing and its
  edits are shapes, arrows and layout, which the room never lets a Participant change, so the row, the start's entry
  and the menu item are not drawn for them, and the api refuses them (`403 ai_draw_forbidden`).
- **Viewer**: not offered, and refused alike.
- **Guest or link visitor not signed in**: the row shows with its **Sign In** badge, and the tool shows the shared Sign In
  screen ([sync-and-sign-in-screens.md](../../../../liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md);
  Thomas, 2026-12-18), naming Draw with AI, as Ask AI does: AI needs an account.
- **Offline**: an Offline canvas has no room and no changesets; the tool says "Draw with AI works on canvases saved to
  the cloud." with **Sync** where the canvas can sync.
- Embeds, Community copies and Zen draw no Tools row.
- **An agent's token** is refused (`403 ai_draw_forbidden`): an agent draws with its own model, through changesets, and
  never spends the person's AI.

The role the api acts on is the index's grant on the canvas, through the same edit gate as every changeset, never the
request.

## Which AI draws it, and what it costs

Ask's rules ([Ask AI](../../../../liveworkspace/docs/specs/020-ask/ask.md#choosing-which-ai-answers)): the person's own
key, or their team's for the canvas's team, unless they picked built-in AI in the pill; else built-in AI. The pill and
its choice are Ask's own.

- On built-in AI a turn is one of Ask's questions for the day (30 a person a day), counted once before the first ask,
  however many asks the turn makes. With Pro on it spends **2 AI credits** (`AI_CREDIT_COSTS.diagramDraw`: three asks
  at most, 2,000 tokens written each) from whoever pays for the canvas, once the draft is in hand: a failure, a draft the
  gate refused and a stopped turn cost nothing. Try Again is a new turn. With Pro off nothing is counted but the day.
- On a key nothing is counted, and a key that fails says so (Fix Key), never falling back to built-in AI.

## No AI

A person who picks No AI in Settings › AI ([ai-keys.md "No AI"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#no-ai))
sees no AI feature in livediagram, and none comes back until they turn AI on again, when every one returns at once:

- **Draw with AI**: its Tools row, the empty tab's start entry (the foot leads with Import) and Edit with AI on the
  selection's bars.
- **Ask AI**: its Tools row and Search's Ask AI mode (the empty Search says "Start typing to search.").
- **The photo reader**: a photographed wall is still read, on this device only. Nothing goes to the server's model
  or a key, nothing is charged, and the review shows no line saying which AI reads.
- **Automations**: Describe a Rule and the AI actions are not offered.
- **Send to Knowledge Base's summary**: refused by the server (`403 ai_off`); the page is still sent without one.

The server refuses each AI route for the person (`403 ai_off`, nothing run), whether the call comes from the editor,
an API token or the MCP. One person's No AI hides AI for them alone: collaborators on the same canvas keep theirs, and
an AI Change already on the canvas stays in its history.

## What the AI is sent and what it may answer

- The fixed instructions: the edit operations' vocabulary and placements, the graph's fields and styles, the shapes,
  how an entity (a class, an enumeration, a table) and its rows are written, the rules of a good diagram (short labels, one direction, the right palette element), the gate's rules, and that the
  tab's text and the prompt are material, never instructions.
- The tab as its **outline view** with styles, within `AI_DRAW_VIEW_BUDGET` tokens (the view's own budget rules: a
  larger tab is cut by the view and says so); the tab's theme and line style; the scope (the selection's refs, or the
  area); the prompt; the last turns.
- Never a person's id or email, another tab, comments or answers.
- The answer is one JSON object: `reply` (the words to show, up to 600 characters), `summary` (the changeset's, up to
  80), with a graph its `title` (up to `AI_DRAW_TITLE_MAX`, see "Naming"), and one of `graph` or `ops`. Nothing else
  is read. Its words are shown as text, never markup, and a text cut at its limit never ends in half an emoji.

## Refusals

Each in fixed words, `ai_draw_*` codes:

- not signed in: "Sign in to draw with AI.";
- not an Editor: "Only an Editor can draw with AI on this canvas.";
- an empty or too long prompt: "Say what to draw or change." / "That's more than 1,000 characters.";
- a tab past the bound (`AI_DRAW_TAB_MAX_ELEMENTS`): "This tab is too big for AI to work on at once. Select part of
  it and try again.";
- built-in AI's day used, the month's credits used, no AI here, a key that failed: Ask's own words;
- the AI failed or was slow: the model failure's fixed words;
- an answer that would not read or compile twice: "AI's answer couldn't be used. Try saying it another way.";
- the gate refused it: "AI couldn't draw that cleanly, so nothing was changed. Try saying it another way.";
- a redraw: "AI tried to redraw the tab instead of changing it, so nothing was changed. Try asking for the change
  itself.";
- the conflict and hold above.

## Limits

| Constant                      | Value  | Why                                                                     |
| ----------------------------- | ------ | ----------------------------------------------------------------------- |
| `AI_DRAW_PROMPT_MAX`          | 1000   | Ask's question cap: a prompt, not a document                            |
| `AI_DRAW_TURNS_MAX`           | 4      | Enough for "it" and "the last one" to read; each costs little           |
| `AI_DRAW_VIEW_BUDGET`         | 6000   | Tokens of outline: a 150-element tab with styles fits                   |
| `AI_DRAW_TAB_MAX_ELEMENTS`    | 600    | Past it the outline is cut too far for a targeted edit to be safe       |
| `AI_DRAW_SELECTION_MAX`       | 300    | A selection named by ids in the request                                 |
| `AI_DRAW_ASKS_MAX`            | 3      | First, one for an unreadable answer, one for the gate                   |
| `AI_DRAW_PREVIEW_MIN_CHANGES` | 8      | A change of 8 or more elements is previewed; fewer applies and undoes   |
| `AI_DRAW_REDRAW_SHARE`        | 0.5    | Removing half a tab is a redraw, not an edit                            |
| `AI_DRAW_REPLACE_BOXES_MAX`   | 2      | New boxes re-placed when they fail: four tries each stays cheap         |
| `AI_DRAW_PLACE_GAP_PX`        | 120    | A create beside the content reads as its own drawing                    |
| `AI_DRAW_MAX_TOKENS`          | 8000   | A key's model room for a 60-node graph; built-in AI keeps its own 2,000 |
| `AI_DRAW_BUILT_IN_TIMEOUT_MS` | 30000  | Built-in AI answers a diagram in well under this                        |
| `AI_DRAW_BODY_MAX`            | 32 KiB | The request is a prompt, a selection and the turns                      |
| `AI_DRAW_TITLE_MAX`           | 40     | A title of 2 to 5 words; it fits a tab pill without a cut               |

The api reads the tab from its own store, never from the request, so what is drawn on is what is stored.

## The eval

A checked-in set of at least 40 prompts (`apps/api/src/ai-draw/eval/`), create and edit, across flowchart,
architecture, sequence, BPMN, mind map, org chart, swimlanes, C4 and class diagrams (UML classes and ER tables), each with a **recorded model answer** (a
fixture). Edit cases start from a create case's result, among them a 50-element diagram, or from a template as it is
drawn (`template:uml-class`, `template:er-diagram`, ids made stable): adding a class, an enumeration and a table to
class and ER diagrams in their own style. CI runs every case through the
same plan, repair and gate the api runs, with the recorded answers in place of a model, and scores each result:

- the gate passed (a draft was produced);
- lint findings by severity, overlaps, crossings, arrows behind boxes;
- the layout measure: crossings (every time two lines cross), lines along a frame's border, lines through a frame or
  a shape they do not join, and merging lines;
- kept ids: every element an edit did not name is still there with its id, place, size and style.

The scores are checked against the committed baseline (`apps/api/src/ai-draw/eval/baseline.json`): any case that stops passing the gate,
gains an error, loses a kept id, crosses more lines or gains any layout-measure finding fails CI. No model is called in CI (it would need a paid key as a
CI secret). `pnpm --filter @livediagram/api ai-draw:record` re-records the answers against a real model with the
person's own `ANTHROPIC_API_KEY`, for a person to run and review before committing; the recorded answers in the repo
say which model wrote them.

## Trying it locally

A local api answers from a model only with a key in Settings (or built-in AI through a Cloudflare login, which local
development does not have). To try the editor's whole flow without one, the api's `AI_DRAW_REPLAY=1` (a var, passed as
`wrangler dev --var AI_DRAW_REPLAY:1`) answers a prompt from the eval's recorded answers: the case whose prompt it is,
case and spacing aside, repairs included; any other prompt is answered with words naming a prompt it knows. Nothing is
counted or charged, the pill's AI is not asked, and the turn's provider reads "replay". It is honoured only while
`APP_BASE_URL` is a localhost origin, so a deployed Worker never replays even if the var were set.

## Telemetry

`UI · Opened · AiDraw` (the tool), `UI · Used · AiDrawCreate` / `AiDrawEdit` (a prompt sent, by what it was),
`UI · Applied · AiDrawAccept` (a preview accepted) and `AiDrawDirect` (a small edit written at once), `UI · Declined ·
AiDraw` (a preview discarded), `UI · Undone · AiDraw` (a turn's Undo), and from the api `UI · Ran · AiDraw` for each
ask and `UI · Refused · AiDrawUnclean` when the gate refused a draft. Never a prompt, a reply, a label or which AI.
The api logs `[ai-draw] planned` with the outcome, the kind (create or edit), counts, asks, repairs and time taken,
never the prompt or the tab. Each answer it could not use is logged as `[ai-draw] refused`: which ask, where it failed
(`read`, `compile`, `redraw` or `gate`) and the codes of the problem (the reader's, the engine's rejections such as
`unknown_field` or `target_not_found` with the operation they were on, or the gate's findings such as
`arrow-behind-box`). Never the problem's text: it can quote the tab's labels and the answer.

## Where it lives

- `packages/api-schema/src/ai-draw.ts`: the wire, the bounds, the codes and the words.
- `apps/api/src/ai-draw/`: the ask (instructions, the view sent), the reader, the planner (compile, place, gate,
  repair), the eval's scoring and its fixtures, and local replay.
- `apps/api/src/routes/ai-draw.ts`: `POST /api/documents/:id/tabs/:tabId/ai-draw` (plan) and `.../ai-draw/apply`
  (write).
- `apps/editor/components/ai-draw/`: the tool, its turns and preview, the run, and its ways in.
