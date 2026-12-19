# Find & Replace

Derived from [Find & Replace](../find-and-replace.md) (Work Tracker 1930). The spec decides what the tool is; this
records how it is built.

## Domain and naming

- **Find & Replace**: the tool. Id `find-replace` (`FIND_REPLACE_TOOL_ID`), telemetry type `FindReplace`, help
  article key `findAndReplace` (path `canvas/find-and-replace`), code folder `apps/editor/components/find-replace/`.
  Never "search" (that is the universal Search) and never "find bar" (livedocuments' and liveknowledge's).
- **Query**: what the Find field holds. **Replacement**: what the Replace field holds.
- **Options**: `FindOptions` (`matchCase`, `wholeWord`) from the shared matcher, and **scope**: `'tab' | 'all'`.
- **Target**: one searched text of one element (`FindReplaceTarget`): its tab, element, `field`
  (`FindReplaceField`: `label`, `pageTitle`, `pageSubtitle`, `cell`, `code`, `note`), the cell's row and column for
  a `cell`, the plain `text`, the `kind` word the list shows, and `held` (`null`, `'locked'`, `'linked'`).
- **Match**: one occurrence (`FindReplaceMatch`): its target and `start`, `end` in the target's text.
- **Current match**: the match in hand, kept as a `MatchKey` (tab, element, field, cell, start) so it survives the
  matches being found again.
- **Held**: a match Replace passes over, with the reason.
- **Peek**: on a phone, Tools stepped aside to show the canvas, with the peek bar at the foot.

## Behaviour and state

- `targetsOfTab(tab)` reads a tab's targets in element order then field order (`pageTitle`, `pageSubtitle`,
  `label`, `cell` row by row, `code`, `note`), memoised in a `WeakMap<Tab, FindReplaceTarget[]>`: tabs are immutable,
  so a tab not changed since the last search costs a map lookup.
  - `label` is read when `elementSupportsText(el)` (shapes but self-drawing data shapes, text, sticky, freehand,
    arrow) and the label is a non-empty string. Images, link cards, tables and annotations carry no searched label.
  - `pageTitle`, `pageSubtitle` on a shape; `cells` on a table; `code` on a shape; `note` on any element.
  - `held`: `'locked'` for a locked tab, a locked element or an element on a locked layer (`lockedElementIds`);
    `'linked'` for a table with `chartSheetSource`; else `null`.
- `findReplaceMatches(tabs, query, opts, cap)` walks the tabs given (the scope's, in the tab bar's order), runs
  `findInText` on each target with the room left under `cap` plus one, and returns `{ matches, capped }`.
- The panel keeps, in `useFindReplaceSession` state that outlives the view (a module store, `find-replace-state.ts`):
  the query, replacement, options and scope, so closing and opening Tools keeps them for the editor's life.
- The panel's own state: the current `MatchKey | null`, the last `Replaced` report, whether All tabs is loading.
- Stepping: `stepMatch(index, count, by)` round at the ends; with no current match Next starts at
  `firstMatchOnTab(matches, activeTabId)`. After the matches are found again the current one is re-found by
  `sameMatchAgain(key, matches)`: same key, else the first after it in order, else none.
- Going to a match (`goTo`): when its tab is not the active one, `skipTabFitRef.current = tabId` then `selectTab(tabId)`;
  then `setSelectedId(elementId)`; then the viewport's `fitToBounds` of `contentBounds([el], undefined, tab.elements)` (at least 1 px each way), `maxZoom: 1`, padded by `fitPadding`, `clearOf` the panel holding `[data-find-replace]` (`toolPanelBox` in `lib/reveal-frame.ts`; none on a phone's sheet).
  In the sheet (phone) it also sets the peek.
- Replace: with no current match, goes to the first (as Next). With a held current match it says why. Else
  `replaceMatches(tabs, [current], replacement, refit)` in one `commitTabs`, then makes the next match current.
- Replace All: `replaceMatches(tabs, allMatchesInScope, replacement, refit)` in one `commitTabs`; the outcome
  (`count`, `tabs`, `held`) is captured in a ref inside the commit's updater and reported from an effect after the
  render lands (the commit's updater runs as React renders it), as `useApplyStyleToAllTabs` does.
- Scope All tabs: on choosing it (and on opening with it chosen) `loadAllTabs()` runs once; `loading` is true until it
  settles. A tab is searched only when it is loaded or already carries elements (`isTabLoaded`), so a placeholder is
  never searched or written; the count of tabs left out is reported.
- Invariants: a Replace All of N matches is exactly one `commitTabs` call (one undo step). Replacing never changes an
  element that holds no replaced match; never a field not in `FindReplaceField`.

## Interfaces and contracts

- `@liveworkspace/workbench/lib/find/replace-text`: `replaceInRuns(runs, ranges, by)` and
  `replaceInString(text, ranges, by)`, moved here from `livedocuments/apps/editor/lib/find/find-replace.ts` and `liveknowledge/apps/editor/lib/find/find-replace.ts`
  (both import it now), and `matchContext(text, start, end, radius)` returning `{ before, match, after, cutStart,
cutEnd }` with line breaks as spaces and cuts at a word within 8 characters of the radius.
- `components/find-replace/find-replace-targets.ts`: `FindReplaceField`, `FindReplaceTarget`, `targetsOfTab(tab)`,
  `fieldWord(el, field)`.
- `components/find-replace/find-replace-search.ts`: `FindReplaceMatch`, `MatchKey`, `matchKey`, `findReplaceMatches`,
  `stepMatch`, `sameMatchAgain`, `firstMatchOnTab`, `groupByTab`, `FIND_REPLACE_MATCHES_MAX`.
- `components/find-replace/find-replace-apply.ts`: `replaceInElement(el, edits, by)` and
  `replaceMatches(tabs, matches, by, refit)` returning `{ tabs, count, tabsChanged, held }`; the same `tabs` array (by
  identity) when nothing changed, and untouched tabs and elements keep their identity.
- `components/find-replace/find-replace-words.ts`: `matchesSummary`, `replacedSummary`, `rowName`, `emptyLine`.
- `components/find-replace/find-replace-shortcut.ts`: `isFindReplaceChord(e)`: `altKey && shiftKey && code === 'KeyF'`,
  no Meta, no Ctrl, not AltGraph. Cmd/Ctrl+F is `isFindKey(e, apple)` (Work Tracker 1969), the one matcher livedocuments and
  liveknowledge use too (Work Tracker 1972), in `packages/workbench/src/hooks/editor/find-shortcut.ts`: no Shift,
  then `isCommandLetter(e, 'f', apple)`: no Alt, Meta without Ctrl when `apple`, Ctrl without Meta otherwise, and
  `key` is `f` or `F`, or `code === 'KeyF'` when `key` is no Latin letter. `apple` is `isApplePlatform()` from
  `@liveworkspace/workbench/lib/key-label` (the one Mac test the key labels use).
- `components/find-replace/useFindReplaceTool.tsx`: `useFindReplaceTool({ offered, canReplace, shortcuts, presenting })`
  publishes the row (find-only when `canReplace` is false: the line "Find text on this tab or every tab.", the panel
  given `findOnly`) and listens in the capture phase (so the canvas's own key handler, which skips a key already
  claimed, never types the composed character into a selected label). Cmd/Ctrl+F: whenever `offered`, from any
  target, always `preventDefault`; opens when not `presenting` and no modal is open. Alt+Shift+F: only
  with `shortcuts` (Keyboard Shortcuts on) and not `presenting`, never from another text field, a menu or a dialog.
  Opening sets `focusAsk + 1`, ends a peek, and calls `openToolFromTools('find-replace')`.
- `FindReplacePanel({ sheet, findOnly })`: with `findOnly`, `replace` and `replaceAll` return at once (the guard
  under the view), and `FindReplaceView` gets `findOnly`, which drops the Replace field, the Replace and Replace All
  buttons and Alt+Enter, and cuts the line under a cut list to "Showing the first 300."
- `components/find-replace/FindReplacePanel.tsx` (editor-bound) and `FindReplaceView.tsx` (props only, tested alone),
  `FindReplacePeekBar.tsx`.
- Rejections: a query longer than `FIND_QUERY_MAX` is cut by the field's `maxLength`; an empty query yields no matches;
  Replace with nothing found is disabled; a held match is never written.

## Data and persistence

- Nothing new is stored. The query, replacement, options and scope live in memory for the editor's life, never saved,
  synced or sent. Replacements are ordinary element edits, saved and synced by the existing autosave and room diff.
- Rich text: `richText` / `noteRich` keep their runs, `replaceInRuns` then `normalizeRuns`; `label` / `note` are set to
  `runsPlainText` of the new runs; runs left with no formatting (`hasRichFormatting` false) are dropped, as
  `commitLabel` does. A rich field whose runs do not spell its plain text (a malformed save) is replaced in the plain
  text and its runs dropped.
- Arrows: an arrow label emptied by a replace drops the `label` field, as `commitLabel` does. A boxed label emptied
  stays `''`; a `note` emptied drops `note` and `noteRich`, as `setNote` does.

## Errors and edge cases

- Overlapping matches cannot occur (the matcher skips past each). Several matches in one text are replaced in one pass.
- A match spanning runs: the runs it covers lose the covered text, the replacement lands in the first.
- An element deleted, or its text changed, between finding and replacing: the commit's updater re-finds matches on the
  tabs it is handed (`ts`), so it replaces what is there now; a current match whose text moved is not replaced and the
  list is found again.
- A tab that failed to load: left out, `tabsLeftOut` reported in the summary.
- The active tab switched by someone else: This tab follows the tab on show.
- An empty diagram, a tab with only images, a tab still loading: the empty line, no list.
- A held current match: Replace says "This match is locked." (or "This table comes from a Sheet.") and does nothing.

## Security and trust

- Only an Editor can replace (find-only for the rest, and the panel refuses a replace without `canReplace`); the room and api already refuse an element write a session may not make, so the
  gate in the editor is a convenience and never the only guard.
- The query never reaches a `RegExp` (CodeQL ReDoS): `findInText` is a plain scanner. Context snippets render as text,
  never HTML.

## Performance and limits

- Worst case: 10 tabs of 1,000 elements, each with a label, a note and a two-line card: about 30,000 targets. Reading
  targets is O(elements) once per tab version; a search is one linear `findInText` scan per target, about 600,000
  code units. `find-replace-performance.test.ts` holds a full search over that diagram under `cpuBudgetMs(50)` and a
  Replace All under `cpuBudgetMs(150)`, both measured with `cpuMsOf`.
- `FIND_REPLACE_MATCHES_MAX = 5000` matches found at most; `FIND_REPLACE_ROWS_MAX = 300` rows drawn. The list is plain
  buttons, no virtualisation.
- Typing: the panel searches on `useDeferredValue(query)`, so the field never waits on the list.

## Presentation and UX

- Layout inside Tools (440 px, a phone's drawer full width): the Find field (search glyph, clear button), the Replace
  field (replace glyph); one row of two toggle chips (Match case `Aa`, Whole word `ab`) and the This tab / All tabs
  segmented radio at the right (hidden for a one-tab link); the summary line with Previous / Next; the list (max height
  so Tools' own cap holds, scrolling inside); the footer with Replace and Replace All.
- Rows: 12 px kind word in slate-500 over the context line (13 px), the match in `font-semibold` on `bg-brand-100`
  (dark: `bg-brand-500/30`); a held row adds a lock glyph and its reason; the current row has a 2 px brand left edge
  and `bg-brand-50` (dark `bg-brand-500/10`).
- Copy is the spec's, word for word.

## Accessibility

- Fields are labelled ("Find", "Replace with"); options are buttons with `aria-pressed` and full names ("Match case",
  "Whole word"); the scope is the shared `SegmentedRadio` (a radio group named "Where to look").
- The list: one `role="group"` per tab, named "Payments, 3 matches" (its visible "Payments · 3" heading is hidden from a screen reader, which would read it run together); rows are buttons whose accessible name is
  `rowName` ("Square on Payments: …Payment Service…, locked"); Up / Down / Home / End move focus between rows.
- The summary is a `role="status"` polite region. Contrast of the match tint holds 4.5:1 for slate-900 text in light
  and slate-50 in dark. Touch targets 44 px under a coarse pointer.

## Observability

- `debugLog('[find-replace] …')` on: tool opened, scope loaded (tabs left out), replaced (count, tabs, held), a
  replace refused as held. No query or text in any log.
- Telemetry per the spec: `UI/Opened/FindReplace`, `UI/Used/FindReplace`, `UI/Used/FindReplaceAll`.

## Testing

| Spec rule                                                          | Test                                                      |
| ------------------------------------------------------------------ | --------------------------------------------------------- |
| Each element kind's fields are found; never comments, alt, names   | `find-replace-targets.test.ts`                            |
| Match case, Whole word, This tab / All tabs, cap, order            | `find-replace-search.test.ts`                             |
| Replace keeps formatting, spans runs, held passed over, one result | `find-replace-apply.test.ts`, `replace-text.test.ts`      |
| Summary and row words                                              | `find-replace-words.test.ts`                              |
| The chords: Alt+Shift+F, Cmd+F on a Mac, Ctrl+F elsewhere          | `find-replace-shortcut.test.ts`                           |
| Cmd/Ctrl+F on the canvas, in a text field, per role; find-only     | `useFindReplaceTool.test.tsx`, `FindReplaceView.test.tsx` |
| States, keyboard, list, Replace and Replace All, one commit        | `FindReplaceView.test.tsx`, `FindReplacePanel.test.tsx`   |
| 10 tabs of 1,000 elements                                          | `find-replace-performance.test.ts`                        |
| Listed in Settings > Keyboard                                      | `shortcut-sections.test.ts`                               |

## Constants and configuration

| Constant                   | Value | Why                                                                                |
| -------------------------- | ----- | ---------------------------------------------------------------------------------- |
| `FIND_QUERY_MAX`           | 500   | The shared matcher's field cap (livedocuments' Find bar)                           |
| `FIND_REPLACE_MATCHES_MAX` | 5000  | livedocuments' `FIND_MATCHES_MAX`: past it a count is no longer read, only "a lot" |
| `FIND_REPLACE_ROWS_MAX`    | 300   | Rows drawn: about 30 screens of Tools; buttons past that cost layout for no reader |
| `FIND_CONTEXT_CHARS`       | 32    | Characters each side of a match: one 440 px row at 13 px holds about 70            |
| `FIND_REPLACE_TOOL_RANK`   | -1    | After Search (-2), before Ask AI (0)                                               |

## Defaults ledger

D70 to D76 in [DEFAULTS.md](DEFAULTS.md).
