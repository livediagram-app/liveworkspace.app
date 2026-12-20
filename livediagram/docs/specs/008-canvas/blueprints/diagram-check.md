# Diagram Check: blueprint

Derived from [Diagram Check](../diagram-check.md). The spec decides; this file only adds engineering precision.
Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file:

| File                                                                          | Role                                                                                           |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `packages/diagram-lint/src/explain.ts`                                        | `explainFindings`, `nameOf`, `fixOf`: each lint finding in plain words, with its one-press fix |
| `packages/diagram-lint/src/check.ts`                                          | `checkTab`, `problemCount`, `isFileNameAlt`: the lint plus the alt-text checks, sorted         |
| `packages/diagram-lint/src/finding-groups.ts`                                 | `groupFindings`, `canFixAll`, `CHECK_KIND_TITLES`, `CHECK_GROUP_SHOWN`: findings by kind       |
| `packages/document/src/tab-description.ts`                                    | `TAB_DESCRIPTION_MAX`, `cleanTabDescription`, `withTabDescription`                             |
| `packages/api-schema/src/ai-alt-text.ts`                                      | The Write with AI wire: request, response, refusal codes, fixed words, `altTextOf`             |
| `apps/api/src/routes/ai-alt-text.ts`                                          | `POST /api/documents/:id/tabs/:tabId/ai-alt-text`, on Ask's rules                              |
| `apps/editor/components/diagram-check/useDiagramCheckTool.tsx`                | The Tools row, its count, its lazy view; mounts the runner                                     |
| `apps/editor/components/diagram-check/diagram-check-store.ts`                 | The latest check, the settle-and-idle runner, `recheckNow`                                     |
| `apps/editor/components/diagram-check/diagram-check-engine.ts`                | The lazy chunk: `checkTab`, `applyFixLine` and `applyFixLines` (the edit engine)               |
| `apps/editor/components/diagram-check/DiagramCheckPanel.tsx`                  | Binds the view to the editor context                                                           |
| `apps/editor/components/diagram-check/DiagramCheckTool.tsx`                   | The view: tiles, Looks good, groups, fixes, Fix All, saves; `fixToastWords`                    |
| `apps/editor/components/diagram-check/CheckFindingRow.tsx`, `AltTextForm.tsx` | `SeverityMark`, one row, one group; the description field                                      |
| `apps/editor/components/diagram-check/CheckPeekBar.tsx`                       | A phone's peek: the finding and Show List                                                      |
| `apps/editor/lib/view-band.ts`                                                | `bandBeside`: the strip of the canvas a panel leaves free                                      |
| `../packages/workbench/src/components/chrome/ChromeToolsMenu.tsx`             | `hug`: a tool only its body's height in a phone's drawer                                       |
| `apps/editor/components/diagram-check/alt-text-client.ts`                     | The picture scaled to a JPEG, and the api call                                                 |
| `apps/editor/hooks/canvas/useTabCanvas.ts`                                    | `setTabDescription`: one `commitTabs` step                                                     |
| `apps/editor/components/canvas/Canvas.tsx`                                    | The canvas region's `aria-description` from `Tab.description`                                  |
| `apps/editor/app/document/[id]/EditorView.tsx`                                | The offered gate                                                                               |

## Domain and naming

| Term       | Identifier                                                                              | Meaning                                     |
| ---------- | --------------------------------------------------------------------------------------- | ------------------------------------------- |
| Check      | `DiagramCheck = { empty, problems, suggestions }`                                       | One look at a tab                           |
| Finding    | `CheckFinding = { key, kind, severity, text, subject, advice?, elementIds, fix, alt? }` | One row                                     |
| Kind       | `CheckKind`: a `LintCode`, `'image-alt'` or `'tab-description'`                         | What a group gathers                        |
| Subject    | `CheckFinding.subject`                                                                  | What a row names inside its group           |
| Group      | `CheckGroup = { key, kind, title, severity, findings, lines, actions }`                 | The findings of one kind on one tile        |
| Problem    | a finding of severity `error` or `warning`                                              | Counted on the icon                         |
| Suggestion | a finding of severity `info`                                                            | On its own tile; never counted              |
| Fix        | `CheckFix`: `{ kind: 'edit', action, line, subject }` or `{ kind: 'tidy' }`             | An edit-operation line, or Tidy Up          |
| Tool id    | `DIAGRAM_CHECK_TOOL_ID = 'diagram-check'`                                               | Its Tools item, group `'canvas'` (Organise) |

## Behaviour and state

- **Offered** when, together: a document, the app's chrome, not the Community, no one-tab scope,
  `can.level === 'edit'`, not `isReadOnly`, and `editorMode.mode === 'diagram'`. Not offered: the item is not
  published and the runner is handed `null`, which empties the store.
- **Runner** (`useDiagramCheckRunner(tab)`): an effect on the tab object. Each new tab object (every edit, every
  remote op) clears the pending wait and starts `CHECK_SETTLE_MS`; then `requestIdleCallback` with
  `CHECK_IDLE_TIMEOUT_MS` (a 0 ms timeout where the browser has none); then the engine chunk is imported and
  `checkTab(tab)` published as `{ tabId, check }`. A check that lands after its effect is gone is dropped.
  `recheckNow()` skips both waits for the mounted runner (after a fix, a save, and as the view opens).
- **Count**: `problems.length` of the published check when its `tabId` is the open tab's; otherwise 0 (D136).
- **checkTab**: the elements on visible layers only; the lint with a silent log; then pictures (`image` elements)
  with no alt text or with `isFileNameAlt(alt)`; problems are errors, then warnings, then pictures; suggestions are
  the info findings, then `tab-description` when the tab has something on it and no description.
- **Fix** (`edit`): `applyFixLine(tab, line)` parses and applies on the tab as it is now; `null` (parse failure, an
  element gone, a lock) shows `CHANGED_NOTICE` and re-checks; otherwise `commitElements(() => next)` is the one undo
  step, and `UI·Used·DiagramCheckFix.<Action>` is tracked.
- **Fix** feedback: after a commit `fixed(fixToastWords(...))` shows the shared toast with Undo (the editor's `undo`).
  A row's button reads "Fixing…" while its fix runs; every fix waits while one runs (`busy`).
- **Fix All**: `groupFindings` gathers each one-press edit's `line` in the group's order; `applyFixLines(tab, lines)`
  applies them one by one on the tab each leaves, skipping a line that no longer parses or applies, and returns
  `{ elements, applied }`, or `null` when none applied (then `CHANGED_NOTICE` and a re-check). One `commitElements` is
  the one undo step; `UI·Used·DiagramCheckFix.<Action>` is tracked once per distinct action in `group.actions`.
- **Groups**: `groupFindings` keys by `kind`, ranks error, warning, info (a group's worst), then size, then first
  appearance. A group of one renders as a plain row; two or more as a group row (`canFixAll` when two or more lines),
  closed until pressed, showing `CHECK_GROUP_SHOWN` rows and "Show N more".
- **View state**: `tab` (`'problems'`), `openGroups`, `describing`, `notice`, `shown` (the key last pressed),
  `busy`, `sawProblems` (true once a check with problems showed, so an empty list reads All fixed).
- **Fix** (`tidy`): `requestToolsView('tidy-up')`, which swaps Tools to Tidy Up.
- **fixOf** whitelist: `set X line=…` Reroute, `labelOffset=` Move Label, `textAlignY=bottom` Move Name, `width=` Widen,
  `height=` Make Taller, `text=sm` Smaller Text, `fill=`/`stroke=` alone Use Theme; `move X by=` Move, `right-of:`/
  `below:` Move Apart, `inside:` Move Inside; `rm X` only for `arrow-dangling` Delete; `layout …` Tidy Up. A line with
  `<`, `, or ` or `; ` needs a person's words: no button, the advice line instead. `edge-crossings` with no
  mechanical line gets Tidy Up.
- **Showing a row**: `reveal(bounds, finding)` centres with `scrollIntoView(..., { center: true, avoid })`. On a wide
  screen `avoid` is the Tools panel's rect (`[data-tools-popover]`) and the band is `bandBeside`'s largest free strip.
  On a phone the panel first sets the peek (`setDiagramCheckPeek(key)`), the item republishes with `stepAside`, Tools
  hides, `CheckPeekBar` shows at the foot, and `avoid` is the foot's `PEEK_ROOM_PX`. Show List or Escape clears the peek;
  leaving the tool or a wide screen clears it too.
- **Describe**: one form open at a time (`describing` key). Save on a picture is one `commitElements` setting
  `cleanImageAlt(text)` (removing `alt` when empty); on the tab, `setTabDescription(text)`.

## Interfaces and contracts

- `useDiagramCheckTool({ offered, tab })`: publishes one `ChromeToolsItem` with `count: { value, one: 'drawing
problem', many: 'drawing problems', tone: 'amber' }`, `keepOpen`, `help` → `diagramCheck`.
- `DiagramCheckActions`: `{ tab, blocked, commitElements, setTabDescription, select, reveal, applyFix, applyFixes,
fixed, writeWithAi }`;
  the view takes nothing else from the editor, so it is tested with plain functions.
- `writeAltText(who, { kind: 'tab' } | { kind: 'image', imageId })` → the words, or throws an `AiRefusal` with the
  api's fixed words, or an `Error`.
- Api: request `{ target: 'tab' | 'image', picture?, teamId?, ai? }`; response `{ text, provider }`. The picture is a
  `data:image/jpeg;base64,` URL of at most `ALT_PICTURE_MAX_BYTES`.

## Data and persistence

- `Tab.description?: string`: optional, at most `TAB_DESCRIPTION_MAX` (250), cleaned as `cleanImageAlt`. It travels in
  the tab's meta as any optional tab field (the tab-meta patch), so it syncs and is undone with no new op.
- Nothing about a check is stored: it is worked out again whenever the tool is offered.

## Errors and edge cases

- A tab switched mid-check: the published `tabId` differs, the view shows its skeleton and the count reads 0 until the
  new tab's check lands.
- A row whose elements are all gone selects nothing; a stale fix says so and re-checks.
- A locked tab: Fix and Describe are disabled with the title "This tab is locked."; Tidy Up still opens (it shows its
  own locked note).
- A locked element (its own lock or its layer's): a fix whose `CheckFix.elementId` is locked, and a locked picture's
  Describe, are disabled with the title "This element is locked." (`fixBlocked`); Fix All leaves those fixes out, and is
  disabled when every one of its fixes is held.
- The engine chunk failing to load (offline): the last check stands; the next edit tries again.
- The picture cannot be read (no access, a decode failure, a browser that encodes PNG): Write with AI fails with
  `AI_ALT_TEXT_WORDS.offline`; the field is kept.

## Security and trust

- The route answers an Editor of the whole canvas only: a token caller is 403 `alt_text_forbidden`; a guest is asked to sign
  in; a Viewer or Participant share code is refused by `gateEdit`; a one-tab link is refused 403 (`forbidden`) after
  it, by its grant's `tabScope`, as the tab-name route refuses one (a link scoped to another tab stays a 404).
- The body is bounded before it is read; the picture is checked character by character as base64, with no pattern
  that can backtrack. The answer is cut at `AI_ALT_TEXT_MAX` and stripped of wrapping quotes.
- No picture, outline or answer is logged: the log line carries the target, provider, a status word and the time.

## Performance and limits

- The check runs only when the tab has been still `CHECK_SETTLE_MS` (600) and the browser is idle, so a drag or typing
  never waits on it.
- `CHECK_BUDGET_CPU_MS = 70`: one check (lint and words) of a 600-element tab (300 boxes, 300 arrows) stays under it
  (`packages/diagram-lint/src/performance.test.ts`). Measured about 10 ms of CPU at 300 and at 600 elements.
- The lint and edit engine are a chunk of their own, loaded on the first check; the Tools row costs the page only the
  store and the row.

## Presentation and UX

- Tiles: two equal tiles, Problems and Suggestions, each a big count over a line ("1 error, 2 warnings", "all clear",
  "to tidy"); the chosen one on the brand tint (D137). Problems is red with an error, amber with warnings.
- Marks: `SeverityMark`, a 20 px tinted `IconSlot` holding a lucide circle alert (red), triangle alert (amber) or
  light bulb (sky); the phone's peek shows the same mark.
- Rows: the mark, the sentence as a text button (two lines at most), any advice in small slate text, and the Fix
  (secondary, `xs`) on the right; Tidy Up carries the Tidy Up glyph. The row last pressed sits on the brand tint.
- Groups: the mark, the title, "N suggestions" with an inline chevron, and Fix All on the right; open, the rows are
  indented under it, each naming its subject with its own Fix.
- Empty list: `IconSlot` round emerald tick, "Looks good" / "All fixed" / "Nothing to suggest", and on Problems a
  "Review N suggestions" link; an empty tab is `CompactEmptyState` "Nothing to check yet".
- One scroll area: the list scrolls inside Tools' own scroller; the view sets no height or overflow of its own.

## Accessibility

- The summary (hidden, read aloud) and Looks good are a polite `status`. The tiles are a `tablist` of `tab`s
  (`aria-selected`, roving `tabIndex`, Left, Right, Home and End), the list a `tabpanel` labelled by its tile.
  Rows are `li` in a `ul` named Problems or Suggestions; a row's text button is named "Problem: …" or
  "Suggestion: …"; a Fix button "<Action> <subject>"; Tidy Up "Open Tidy Up". A group's title button carries
  `aria-expanded` and is named "<title>, N problems"; Fix All "<Action> on all N". The pressed row has `aria-current`.
- Up and Down move between rows' text buttons, Home and End to the ends; arrow keys on a Fix button are left alone.
- The description field takes focus when opened; Escape closes it (not Tools), except while an input method composes.

## Web Experience

- Fits Tools' panel on a phone sheet and on desktop; every control is at least the `xs` button height.

## Observability

- `UI·Opened·DiagramCheck`; `UI·Used·DiagramCheckFix.<Action>` (`TidyUp` included); `UI·Used·DiagramCheckAltText`
  (both saves); the api's `UI·Ran·DiagramCheckAltTextAi`. Charts: `DIAGRAM_CHECK_*` in the site's features catalogue.

## Testing

- `explain.test.ts`: every lint code's words, fix, kind and subject; `check.test.ts`: sorting, pictures, the tab
  suggestion; `finding-groups.test.ts`: grouping, ranking, Fix All's lines, titles, a 5,000-finding budget.
- `performance.test.ts`: the check's CPU budget on a 600-element tab.
- Editor: the view (states, rows, fixes, Tidy Up, keyboard, describe, AI), the runner (settle, idle, recheck), the
  Tools row and its count, the panel's actions, the engine on a real overlap, `setTabDescription`.
- Api: the route's roles, pictures, outline, empty answer, limit and body bound.

## Constants and configuration

| Constant                | Value | Where                           |
| ----------------------- | ----- | ------------------------------- |
| `CHECK_SETTLE_MS`       | 600   | `diagram-check-store.ts`        |
| `CHECK_IDLE_TIMEOUT_MS` | 1000  | `diagram-check-store.ts`        |
| `CHECK_BUDGET_CPU_MS`   | 70    | `performance.test.ts`           |
| `PEEK_ROOM_PX`          | 168   | `CheckPeekBar.tsx`              |
| `CHECK_NAME_MAX`        | 32    | `explain.ts`                    |
| `CHECK_GROUP_SHOWN`     | 8     | `finding-groups.ts`             |
| `TAB_DESCRIPTION_MAX`   | 250   | `tab-description.ts`            |
| `ALT_PICTURE_MAX_EDGE`  | 768   | `api-schema/src/ai-alt-text.ts` |
| `AI_ALT_TEXT_MAX`       | 250   | `api-schema/src/ai-alt-text.ts` |

## Defaults ledger

D136 and D137 in [DEFAULTS.md](DEFAULTS.md).
