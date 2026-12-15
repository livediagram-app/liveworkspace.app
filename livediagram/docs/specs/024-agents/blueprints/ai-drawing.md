# AI drawing: blueprint

Derived from [AI drawing](../ai-drawing.md), with the changeset pipeline of [Agent changesets](../agent-changesets.md),
the operations of [Edit operations](../edit-operations.md), the outline of [Document views](../document-views.md), the
findings of [Diagram lint](../diagram-lint.md), the presence of [Agent presence](../agent-presence.md), and the
platform's AI rules: [Ask AI](../../../../../liveworkspace/docs/specs/020-ask/ask.md) (which AI answers, the day's count),
[AI keys](../../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md) and
[Subscription](../../../../../liveworkspace/docs/specs/019-subscription/subscription.md) (AI credits). The spec decides;
this file only adds engineering precision. Defaults applied where the spec is silent are ledgered in
[DEFAULTS.md](DEFAULTS.md) and cited as `ADn`.

It builds on what these provide, by these names:

| Provided by          | Name used here                                                                            | What it is                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `@liveworkspace/ask` | `openAiDraft(door, opts)`, `askCreditsOf`, `spendAsk`                                     | Ask's choice of AI (key, team key, built-in), the day's count and Pro's credits, refusals |
| `@liveworkspace/ai`  | `callModel`, `ModelRequest`                                                               | The one model call (built-in Workers AI, Anthropic, OpenAI); the eval's recorder uses it  |
| agent-changesets     | `submitChangeset`, `parseChangesetRequest`, `readStoredTab`, `authorOf`, the revert route | The write: base check, held check, rebase, one changeset, relay, history, revert          |
| edit-operations      | `parseEditOperations`, `applyEditOperations`, `formatRejections`                          | The line form, the dry apply the planner runs, and the engine's rejection text            |
| document             | `buildGraphTab`, `resolveGraphInput`, `untangleGraph`, `isBoxed`                          | A create's graph laid out in the tab's theme, and the engine's untangle repair            |
| document-views       | `renderView({ view: 'outline', style: true })`, `buildViewModel(tab).refs`                | What the AI reads, and the refs it names elements by                                      |
| diagram-lint         | `lintTab`                                                                                 | The findings the gate compares                                                            |
| agent-presence       | `putAgentPresence`, `deleteAgentPresence`                                                 | "Drawing with AI" on the tab while a plan runs                                            |
| workbench            | `usePublishToolsItems`, `requestToolsView`, the selection store                           | The Tools row, the ways in, the scope                                                     |

Scope, by file:

| File                                                                                                             | Role                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `packages/api-schema/src/ai-draw.ts`                                                                             | The wire, the bounds, the codes, every refusal's words, `aiDrawEmptyFrame`, the Changes lines' cut      |
| `packages/subscription/src/ai-costs.ts` (repo root)                                                              | `AI_CREDIT_COSTS.diagramDraw` = 2                                                                       |
| `apps/api/src/ai-draw/ask.ts`                                                                                    | `AI_DRAW_SYSTEM`, the message, `aiDrawRequest` (first ask and repair asks)                              |
| `apps/api/src/ai-draw/reader.ts`                                                                                 | `readAiDrawReply`: the one JSON object, strictly read                                                   |
| `apps/api/src/ai-draw/place.ts`                                                                                  | `placeGraph`: a create laid out, moved to its area, ids made free, as `add` operations                  |
| `apps/api/src/ai-draw/gate.ts`                                                                                   | `gateFindings`: what a draft brings in that the tab did not have; `overlapPairs`                        |
| `apps/api/src/ai-draw/measure.ts`                                                                                | `measureLayout`: crossings, border runs, lines through frames and shapes, merges; `measureAdded`        |
| `apps/api/src/ai-draw/reroute.ts`                                                                                | `rerouteLines`, `rerouteOperations`: flagged elbows sent round by the detour router                     |
| `apps/api/src/ai-draw/lines.ts`                                                                                  | `changeLines`: the Changes box's words                                                                  |
| `apps/api/src/ai-draw/title.ts`                                                                                  | `drawingTitle`: a create's title, from the answer or its most prominent label                           |
| `apps/api/src/ai-draw/plan.ts`                                                                                   | `planAiDraw`: ask, read, compile, place, gate, repair, at most three asks                               |
| `apps/api/src/ai-draw/replay.ts`                                                                                 | Local replay of the eval's recorded answers                                                             |
| `apps/api/src/ai-draw/eval/`                                                                                     | `cases.json` (the prompts and recorded answers), `baseline.json`, `score.ts`, the CI test, the recorder |
| `apps/api/src/routes/ai-draw.ts`                                                                                 | `POST …/tabs/:tabId/ai-draw` (plan) and `…/ai-draw/apply` (write)                                       |
| `apps/editor/components/ai-draw/`                                                                                | The client, the thread and outcomes, the run, the tool, the preview, the Tools row and `openAiDraw`     |
| `apps/editor/components/ai-draw/ai-draw-names.ts`                                                                | `namesToGive`, `namesToRestore`, `namedLines`: the canvas and tab names a written create gives          |
| `apps/editor/components/start/StartFromTemplates.tsx`                                                            | Draw with AI at the start's foot                                                                        |
| `apps/editor/components/canvas/SelectionPopover.tsx`, `MultiSelectionToolbar.tsx`, `CanvasSelectionToolbars.tsx` | Edit with AI on the selection's bars                                                                    |
| `packages/ask/src/ui/AiTurn.tsx`, `AiTryList.tsx` (repo root)                                                    | `working` and `extra` on a turn, `title` on the try list                                                |

## Domain

A **turn** is one prompt. Its **plan** is the api's work: read the tab from the store, ask, read the answer, compile it
into operations, dry-apply them, gate the result, repair, and answer a **draft**: the operations, the base (the tab's
`rev` and the fingerprint of every element the dry apply targeted), the result tab for the preview, the touched ids,
the counts and the lines. **Apply** sends the draft's operations, base and summary back; the api writes them as a
changeset. A create is never special at the write: `placeGraph` turns it into `add` operations of whole elements
(AD1), so it rides the same base check, history and revert as an edit.

## Behaviour

### The plan (`planAiDraw`)

1. `empty` = the tab holds nothing. The frame = `aiDrawEmptyFrame(elements, selection)`: one selected `frame` or
   `lane` whose box holds no other box's centre.
2. The ask: the outline (`renderView` outline with styles, within `AI_DRAW_VIEW_BUDGET`, `rev` and the selection
   passed so the view marks them); the selection as outline refs (none when drawing into the frame); the frame's ref;
   the prompt; the turns, each turn's ids mapped to outline refs.
3. Up to `AI_DRAW_ASKS_MAX` asks. Each ask after the first carries the previous answer and its problem
   (`aiDrawRequest(ask, maxTokens, previous)`): the reader's words, `formatRejections` of the engine's refusal, the
   redraw words, or `findingsText` of the gate's findings with each finding's fix.
4. An answer reads as one of: `graph` (create), `ops` (edit), or nothing to change (`{reply}` only; answered as
   `draft: null`). A graph on a tab with content is placed beside it; ops on an empty tab are refused as unreadable.
5. A graph is laid out with `buildGraphTab` in the tab's theme and line style; when `untangleGraph` finds a clearly
   better layout it is used before the gate (AD2). `placeGraph` moves it to the area and renames clashing ids
   (`-2`, `-3`…), rewriting arrows' ends and groups, never words (`WORD_FIELDS`).
   Each node's `icon` is read through `iconOf`: kept when `isIconId`, else the first non-emoji `iconsLike` hit, else
   dropped. A node's `fields` (an entity's rows) are read by `fieldsOf`: at most `ENTITY_MAX_FIELDS` records with a
   string `name`, each `name` and `type` cleaned and cut at `ENTITY_MAX_TEXT`, a `key` kept only when one of
   `ENTITY_KEYS`; a row without a name is dropped, and a `fields` that is not an array is no field at all.
6. Ops are parsed (`parseEditOperations`) and dry-applied (`applyEditOperations` with the selection as `selected`).
   An edit removing `AI_DRAW_REDRAW_SHARE` or more of a tab of `AI_DRAW_REDRAW_MIN_ELEMENTS` or more is a redraw.
   Then, for a create's `add`s and an edit's ops alike, `rerouteOperations(before, result, touched)` (below) appends a
   `set` of `from`, `to`, `arrowStyle`, `curvePoints`, `exactStart`, `exactEnd` per rerouted line, and the whole is
   dry-applied again; when that refuses, the first result stands.

   **Re-placing** (`replaceAdded`), for an edit whose gated result fails: the boxes its `add <kind>` operations made
   (in order, at most `AI_DRAW_REPLACE_BOXES_MAX`), each joined by a pinned arrow to an element the tab held, are each
   tried with a `move <box> <rel>:<that element>` after the answer's operations, `rel` in right-of, below, left-of,
   above. An `add` with no `id` is given a fresh one first (the id the engine would make), so the `move` names it on
   every apply. Each try runs the same reroute, dry apply and gate; the try with the fewest findings is kept, on a tie
   the one whose box's centre is nearest the element's, and only when it has fewer findings than the answer. The draft
   is then `repaired`.

7. The gate (below). Passing, the draft is answered: `large` when a create or `added + changed + removed >=
AI_DRAW_PREVIEW_MIN_CHANGES`. A create's draft carries `title` = `drawingTitle(answer, elementOps)`: the answer's
   `title`, else the graph's `title`, else `summaryName(summary)` (the summary less a leading "Draw" and an article
   after it), else the label of the largest added box with words (area, then the first), `headlineCase`d with each
   hyphenated part raised, whitespace collapsed, cut at `AI_DRAW_TITLE_MAX`; left out when none has words (AD9). An edit's
   draft has no `title`.
8. Out of asks, the turn fails with the last problem's code: `ai_draw_unreadable`, `ai_draw_redraw` or
   `ai_draw_unclean`; a model that answered nothing at all is `ai_draw_failed`.
9. Every answer that could not be used is kept as an `AiDrawRefusal`, `{ ask, stage, codes }`, on every outcome
   (`refusals`): `stage` `read` (the reader's `code`, or `parseEditOperations`' rejection codes), `compile`
   (`applyEditOperations`' rejection codes), `redraw` (`['redraw']`) or `gate` (the findings' codes). An engine code is
   written `code@op` when the rejection names one of `EDIT_OPERATION_NAMES`, else bare (an unknown word the answer
   wrote is never logged). The reader's codes: `not_json`, `graph_and_ops`, `no_answer`, `ops_on_empty`,
   `graph_nodes`, `graph_node_id`, `graph_bpmn`, `graph_edge`, `graph_group`, `graph_engine`, `ops_not_text`,
   `ops_none`.

### The gate (`gateFindings(before, after, touched)`)

A finding counts when it is new (not in the tab's lint before, by rule and element ids) and either touches an element
the draft added or changed, or is the tab-wide `edge-crossings` warning. Blocking: every `error`, and the warnings
`label-overflow`, `text-overflow`, `label-collision`, `arrow-behind-box`, `edge-overlap`, `edge-crossings`
(`AI_DRAW_BLOCKING_WARNINGS`). On top of the lint, `overlapPairs` finds any touched box overlapping another box by more
than 4 px on both axes, connected or not, except a box wholly inside the other and frames, lanes and boundaries (AD3).
And `measureAdded(measureLayout(before), measureLayout(after))` (an empty measure for an empty tab) adds a finding for
each new key, refs as the outline prints them: a crossing pair (or a pair crossing more often) as `edge-crossings`, a
merge or a border run as `edge-overlap`, a line through a frame or shape as `arrow-behind-box`. Each fix names only
operations the vocabulary has: a crossing's `move one end of a with a placement, or set a line=angled`; a merge's
`connect a into another side`; a border run's and a line through a box's `move the box a joins that the change added
with a placement, or set a line=angled so it routes round` (never `route`, which is no operation).

### The measure (`measureLayout`)

Over every line that is not a rule (free ends) and not drawn over on purpose (`routeBehind: false`), on its drawn path
(`arrowRoutePoints`):

- `crossings`: per pair of lines (ids sorted), the proper intersections of their segments, less those within 3 px of
  any of the four ends;
- `borderRuns`: a line and a frame, lane or boundary it does not end on, when its axis-aligned segments lie within
  `MEASURE_CLEARANCE_PX` (12) of the container's border for `MEASURE_RUN_MIN_PX` (12) or more in all;
- `throughFrames`: a line and a container neither of whose ends' centres it holds, when a segment passes its box
  shrunk by 12 px;
- `throughShapes`: a line and a box (not a container, not text) it does not end on and that holds neither end's
  centre, when a segment passes the box grown by `MEASURE_SHAPE_CLEARANCE_PX` (12);
- `merges`: a pair of lines not out of one box whose axis-aligned segments share 12 px or more of one line.

`measureTotal` sums them. Pure; a 50-element tab measures in a few ms.

### Routing round (`rerouteLines(elements, movable)`)

Up to three passes while the total is above zero: the lines the measure names, most-named first (at most 24 a pass),
that `movable` allows, pinned at both ends to two different boxes, and drawn as elbows (or straight on a tab whose
most common line style is angled), are each searched by `bestRoute` (the graph look's detour router) with every
non-container box solid, every container holding neither end, and its heading, a wall, and every other line's runs
plus every container's four borders as runs to share or cross at a price. A route is kept, its anchors and bends
written with `through`, only when the whole drawing then measures lower; one shared `ROUTER_BUDGET` bounds the work.
`rerouteOperations` allows a create's every line, an edit's added or changed lines, and the lines `measureAdded`
names (a line the person drew that the edit set something down on).

### The route

- `POST /api/documents/:id/tabs/:tabId/ai-draw`: a person only (`403 ai_draw_forbidden` for an API token, AD4;
  `403 ai_draw_needs_account` for a guest); `gateEdit` on the document and tab; body ≤ `AI_DRAW_BODY_MAX`, prompt
  1..`AI_DRAW_PROMPT_MAX`, selection ≤ `AI_DRAW_SELECTION_MAX` ids; the tab from `readStoredTab` (never the
  request); `413 ai_draw_too_big` past `AI_DRAW_TAB_MAX_ELEMENTS`. Then `openAiDraft` (Ask's choice of AI, the day's
  count on built-in AI, Pro's credit check). Presence set for the plan (`AI_DRAW_PRESENCE_STATUS`, focus = the
  selected ids the tab holds, ttl two minutes, AD5) and deleted in `finally`. On a draft, `charge(diagramDraw)`
  (Pro on, built-in AI only, inside `openAiDraft`); a failure charges nothing.
- `POST …/ai-draw/apply`: the same gates; only `operations`, `base`, `summary` (a `replace` or `style` is refused);
  `submitChangeset` with `tokenId = ai:<accountId>`, `tokenName = agentName = AI_DRAW_AGENT_NAME`, front door
  `Editor`, `mayCreateTab: false`. `409 changeset_conflict` and `tab_busy` answer `ai_draw_conflict`,
  `elements_held` answers `ai_draw_held`, everything else is the changeset route's answer.

### Replay

With `AI_DRAW_REPLAY=1` and `APP_BASE_URL` on `localhost` or `127.0.0.1`, `aiFor` answers from `replayAsker(prompt)`:
the case in `cases.json` whose prompt matches (lowercase, spaces collapsed), its answers in order; any other prompt is
answered with words naming a known prompt. Provider `replay`, nothing counted or charged. The fixture is imported
only when replay is on.

### The editor

- `useAiDrawTool({ offered, signedIn, sync })` publishes the row (`ai-draw`, group `automate`, `keepOpen`, badge
  `Sign In` for a guest) and the offered flag the selection bars read (`useAiDrawOffered`). EditorView offers it for
  a document with app chrome, not the Community, not a one-tab link, and for a guest or an Editor not read-only.
- `openAiDraw()` = `requestToolsView('ai-draw')`: the start's foot entry (diagram mode, where Import is offered; it
  closes the start first) and Edit with AI on the single and multi selection bars (not read-only).
- `AiDrawTool`: signed out → `AiSignedOut`; Offline → the Callout with Sync; not an Editor → the Callout with
  `AI_DRAW_WORDS.forbidden`; else the session: scope line (`aiDrawScope`), try list (`AI_DRAW_SUGGESTIONS` by scope),
  turns (`AiTurn` with `working="Drawing…"` and the preview or the discarded line as `extra`), the box with its pill,
  "Built-In AI · 2 credits" (`AnswerWith` `credits`) when Pro is on and built-in AI answers.
- `useAiDrawRun`: `ask` posts the prompt, the selection on the tab, the last `AI_DRAW_TURNS_MAX` written, not undone
  turns (prompt, summary, touched ids); a small draft is applied at once, a large one kept as `preview`. A follow-up
  while the newest turn's preview waits discards it and sends `<earlier>\n<new>` (cut to the prompt cap) with the new
  prompt shown. `accept` applies; `discard` drops it and its lines; `tryAgain` discards and re-sends the same prompt;
  `undo` (newest turn, written, not undone) posts the changeset revert; `stop` aborts the plan; `clear` empties the
  tab's thread when nothing runs. After a write, `revealInView(tabId, touched)` (the room's `revealChangesetRef`, the
  toast's Show) frames the result, once one touched id is on the tab or after `REVEAL_WAIT_MS` (2 s). The reveal
  passes `clearOf: aiDrawPanelBox(canvas)` to `fitToBounds` (lib/reveal-frame.ts: Tools' popover or the phone's drawer
  that holds `[data-ai-draw-tool]`, null while closed), and `revealFrame` fits through `fitClearOfPanel`, the Map's
  inset, so the result lands left of the panel or above the sheet; a clear frame under `REVEAL_CLEAR_MIN_SHARE` (0.5) of the plain fit's zoom gives way to the plain fit, padded by `fitPadding` as Fit is.
- Naming (spec "Naming"): `useAiDrawRun` takes `naming` (`documentName()`, `tabName(tabId)` null for a missing or
  connected tab, `nameDocument(name)`, `nameTab(tabId, name)`). After a create's write, `namesToGive({ title,
documentName, tabName })` names the canvas when `isUntitledName(documentName)` and the tab when its name matches
  `^Tab \d+$`, each `truncateName(title)`, and keeps `{ from, to }` of each on the outcome (`named`); the turn's lines
  gain `namedLines(named)`. The tool passes the context's `documentName`, `nameDocument` (the header's rename) and
  `nameTabQuietly` (useEditorTabs: `tickTabs` + `patchTab`, so no Cmd/Ctrl+Z step, as a first label's naming, AD10).
  The turn's Undo, once the revert answers, calls `namesToRestore(named, now)`: each name whose current value is still
  its `to` goes back to its `from`.
- The row's icon, and the start's entry's, is `AiDrawIcon` (Lucide `wand-sparkles`), never Ask AI's `SparkleIcon`.
- Outcomes (`preview`, `applying`, `applied`, `discarded`, with the changeset id) live beside the shared thread
  store, keyed by tab and turn, never saved.

## Interfaces

The wire is `packages/api-schema/src/ai-draw.ts`: `AiDrawRequest`, `AiDrawDraft`, `AiDrawResponse`,
`AiDrawApplyRequest`, `AI_DRAW_ERRORS`, `AI_DRAW_WORDS`. Apply answers `ChangesetResponse`. Refusals are
`{ error, message, aiKey? }` read by `aiRefusalOf`.

## Data

Nothing new is stored. A written draft is a changeset row (the agent changesets table) with the person as author and
`ai:<account>` as token, kept `CHANGESET_RETENTION_DAYS`. The thread is the page's.

## Errors

| Code                                                                                                       | Status | When                                                        |
| ---------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------- |
| `ai_draw_needs_account`                                                                                    | 403    | Not signed in                                               |
| `ai_draw_forbidden`                                                                                        | 403    | Not an Editor, or an API token                              |
| `ai_draw_invalid`                                                                                          | 400    | Body unreadable or past its bound, prompt empty or too long |
| `ai_draw_too_big`                                                                                          | 413    | Tab past `AI_DRAW_TAB_MAX_ELEMENTS`                         |
| `ai_draw_unavailable`, `ai_draw_built_in_limit`, `ai_key_failed`, `ai_credits_used`, `ask_by_others_limit` | Ask's  | Ask's own refusals, Ask's words                             |
| `ai_draw_failed`                                                                                           | 502    | The model failed or answered nothing                        |
| `ai_draw_unreadable`                                                                                       | 422    | No answer read or compiled within the asks                  |
| `ai_draw_redraw`                                                                                           | 422    | Every answer was a redraw                                   |
| `ai_draw_unclean`                                                                                          | 422    | The gate refused the last answer                            |
| `ai_draw_conflict`                                                                                         | 409    | The base changed (or the tab was busy) at apply             |
| `ai_draw_held`                                                                                             | 409    | Someone else holds a targeted element                       |

## Security

- The api reads the tab from its store and gates on the index's grant; the request names only a prompt, a selection
  and turns. The outline and the prompt go to the model fenced as material (`<` and `>` escaped), never as
  instructions; the reply is read as one JSON object of known fields, its words shown as text.
- The draft round-trips through the editor, so apply re-runs every check: the edit gate, the operations' own parse
  and validation, the base and held checks. A tampered draft can do no more than the person could by hand.
- Logs carry counts, the outcome, the provider and timings, never the prompt, the tab or the reply.
- Replay is honoured on a localhost origin only.

## Performance

At most three model asks a turn; each is bounded by `AI_DRAW_MAX_TOKENS` on a key (built-in AI keeps its own 2,000)
and by `AI_DRAW_BUILT_IN_TIMEOUT_MS` or the keyed timeout. Lint, layout and the dry apply are the engine's,
milliseconds for a 600-element tab. The tool's view is a lazy chunk; nothing loads until Tools opens it.

## Presentation

As the spec's "The tool". The preview is the export renderer's SVG (`renderTabToSvg`) of the draft's result tab,
sanitised, in a 224 px frame, each touched box outlined dashed in the brand colour.

## Accessibility

The preview is one `role="img"` with a name ("The new drawing, as it would land" / "This tab with the change, the
changed elements outlined"). Accept, Try Again and Discard are buttons in reading order; while a draft is written
they are disabled and Accept reads "Applying…". The working and failure states are said in a polite status.

## Observability

Telemetry as the spec's list; the site catalogue charts each (Dialogs & Panels). The api logs `[ai-draw] planned` and
`[ai-draw] applied` with the outcome, and `[ai-draw] refused` once per `AiDrawRefusal` (`ask`, `stage`, `codes`,
`provider`), before `planned`, on success and failure alike.

## Testing

- `apps/api/src/ai-draw/*.test.ts`: reader (entity `fields`, the codes), ask (the entity vocabulary), place, gate (fixes
  name real operations), lines, title, plan (repair paths, redraw, frame, kept ids, a create's title and an edit's
  none, re-placing a class added beside the UML class template's enumeration, the refusals' codes).
- `apps/api/src/routes/ai-draw.test.ts`: gates, bounds, Ask's choice and credits, presence, replay, apply's mapping.
- `apps/api/src/ai-draw/eval/eval.test.ts`: the eval in CI (below). `score.test.ts` the scoring.
- `apps/editor/components/ai-draw/*.test.tsx`: scope words, the flows (small, large, follow-up, Try Again, Discard,
  Undo, refusals), the client, the row; `ai-draw-names.test.ts` the naming rules, and the flow naming a default
  canvas and tab on Accept, leaving named ones, and putting the names back on Undo.

### The eval

`cases.json`: cases over nine families (`class` the ninth: UML class and ER diagrams), each create and edit, edits
starting from an earlier case's result (one of 52 elements) or from `template:<kind>` (`templateTab`: the template
built at a fixed centre, every id renamed `<kind>-<n>` in order so recorded answers may name refs). `runCase` plans with `recordedAsker(answers)` and re-applies the draft as apply would, then scores:
passed, asks, elements, added, changed, removed, lint errors and warnings, overlaps, crossings, arrows behind boxes,
the measure's `lineCrossings`, `borderRuns`, `throughFrames`, `throughShapes` and `merges`, kept ids, lost ids,
disturbed (kept elements that moved or restyled). `regressions(now, baseline)` fails a case that stops passing, loses
ids, or gains errors, overlaps, crossings, arrows behind boxes, disturbed elements or any measure count, or keeps
fewer ids. `AI_DRAW_EVAL_UPDATE=1` rewrites the baseline. `ai-draw:record` re-records answers against a real model
(`ANTHROPIC_API_KEY`, `AI_DRAW_RECORD_MODEL` optional), skipped otherwise.

## Constants

As the spec's Limits table, in `packages/api-schema/src/ai-draw.ts`, plus `AI_DRAW_REDRAW_MIN_ELEMENTS` (4),
`AI_DRAW_TURN_REFS_MAX` (60), `AI_DRAW_REPLACE_BOXES_MAX` (2), `AI_DRAW_REPLY_MAX` (600), `AI_DRAW_TITLE_MAX` (40), `AI_DRAW_LINES_MAX` (12) and `AI_CREDIT_COSTS.diagramDraw`
(2).
