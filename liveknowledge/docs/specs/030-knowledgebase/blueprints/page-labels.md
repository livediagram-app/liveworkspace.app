# Page labels blueprint

Derived from [The page surface](../page-surface.md) "Page labels" and [Search and Ask](../search-and-ask.md) "By label",
"Answer From". **Built.**

## Domain and naming

| Term                       | Identifier                                                                                                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a label                    | `KnowledgeLabel` (`packages/document/src/page-labels.ts`): `{ id, name, colour }`                                                                                                              |
| its id                     | `isLabelId`: 1 to 40 of `A-Z a-z 0-9 _ -`; made by `newLabelId()` (`lbl_` and 10 random base-36 characters)                                                                                    |
| its name                   | `labelName(raw)`: NFC, trimmed, runs of white space made one, 1 to `LABEL_NAME_MAX` (40), no control character; else undefined. Compared by `labelKey(name)` (lower case)                      |
| its colour                 | `LabelColour`: a standard colour's name (`STANDARD_COLOUR_NAMES`, drawn per appearance by `penColourHex`) or a custom `#rrggbb`; `isLabelColour`                                               |
| the knowledgebase's labels | `KnowledgeSettings.labels` (`knowledge-settings.ts`), read by `parseKnowledgeLabels`: valid entries only, the first of a repeated id or name kept, at most `MAX_KNOWLEDGEBASE_LABELS` (100)    |
| a page's labels            | `Tab.labels?: string[]` (ids), read by `parseTabLabels`: ids only, no repeat, at most `MAX_PAGE_LABELS` (10); settled on every read by `withSettledLabels` (`stored-tab.ts`)                   |
| shown labels               | `pageLabelsOf(ids, labels)`: the page's labels that exist, in the page's order                                                                                                                 |
| a change                   | `LabelChange`: `add` (`id`, `name`, `colour`), `rename` (`id`, `name`), `recolour` (`id`, `colour`), `delete` (`id`); `applyLabelChange(labels, change)` answers `{ labels }` or `{ refusal }` |
| refusals                   | `LabelRefusal`: `invalid_label_id`, `invalid_label_name`, `invalid_label_colour`, `label_name_taken`, `label_limit`, `unknown_label`                                                           |
| use counts                 | `labelPageCounts(pages)`: id to pages carrying it; `labelsByUse(labels, counts)`: most used first, then by name                                                                                |
| a scope                    | `resolveLabels(labels, values)`: each value an id or a name (ignoring case), `{ ids }` or `{ unknown }`; `pagesLabelled(pages, ids)`: the pages carrying any                                   |
| the next colour            | `nextLabelColour(labels)`: the first of `LABEL_COLOUR_ORDER` (blue, green, orange, violet, teal, pink, red, yellow, grey) no label has, else round again                                       |
| a page's edit by name      | `PageLabelEdit` `{ add?, remove? }` (names or ids); `applyPageLabelEdit(labels, pageIds, edit)` answers `{ labels, made, ids }` or `{ refusal, name? }`, `page_label_limit` past 10            |
| who changes labels         | `labelsPages(grant)` (`apps/api/src/routes/context.ts`): a role of `participate` or `edit` after the token's scopes, so a Participant's or Editor's person or `suggest` token                  |

## Data and persistence

- **No schema step.** The labels ride the `document.knowledge_settings` JSON column the Review Period is in:
  `storedKnowledgeSettings` keeps `labels` when there are any and is null only for the default period with none.
  A page's ids ride the tab's body (`tabs.data`, `$.labels`) as its icon does.
- **Summaries.** `readDocumentOutline` reads `json_extract(t.data, '$.labels')` beside the icon; `rowToTabSummary`
  answers it as `TabSummary.labels` (`labelsField`, through `parseTabLabels`); `placeholdersFromSummaries` carries it
  onto the placeholder tab, so the tree filters before any body loads, and the api's search and Ask scope from the
  same summaries with no body read.
- **Sync.** A page's labels change is the editor's own tab change (`useLabelActions().toggle`, one `commitTabs`), sent as a
  `tab-meta` patch (`labels`, or `clear: ['labels']`) and saved by the whole-tab save. A label change (add, rename,
  recolour, delete) is one REST write that the api tells every open editor in `document-meta` (`knowledgeSettings`,
  with the labels), as the Review Period is; the room strips `knowledgeSettings` from a socket's `document-meta`, so
  no session writes them by the room.
- **Copies, files, snapshots.** The settings travel whole (`copyDocument` keeps them, the envelope's `fileSettings`
  keeps `labels`), and the ids are in the tab bodies. A copy keeps the same ids, so nothing is remapped.
- **Offline.** `offlineSaveDocumentMeta` merges `knowledgeSettings` into the stored record; the editor applies the
  change with `applyLabelChange` and saves it there.

## Interfaces and contracts

- `GET /api/documents/<id>/labels`: `{ labels: [{ id, name, colour, pages }] }`, every role, most used first.
- `PUT pages/<page>/labels` `{ add?: string[], remove?: string[] }` (Work Tracker 1679, for agents and any caller):
  each a label's name or id, at most 100 a list, one at least. `applyPageLabelEdit` over the stored labels and the
  page's ids: removes first, then adds, an `add` the knowledgebase lacks made with `newLabelId()` and the next colour.
  Refusals, nothing written: `400 invalid_body`, `400 invalid_label_name` and `404 unknown_label` (each naming the
  label), `409 label_limit`, `409 page_label_limit` ("A page carries at most 10 labels. ..."). Answers `{ page: { id,
title }, labels: [names on the page], made: [labels made] }`. Any made label is written first
  (`changeKnowledgeLabels`, relayed in `document-meta`), then the page's ids (`writeTabAtRev`, no changeset: the
  elements do not change; a lost race reads again, up to `SUBMIT_ATTEMPTS`), relayed as a `tab-meta` `labels` patch.
- `POST /documents` takes `knowledgeSettings.labels` with the tabs' `labels` (`carriedKnowledgeSettings` keeps them),
  so `create_document` makes the labels and its pages in one request.
- `POST labels` `{ name, colour?, id? }`: `201 { label, labels }`. No colour: `nextLabelColour`. No id: `newLabelId()`.
- `PUT labels/<label>` `{ name?, colour? }`: `{ label, labels }`; nothing to change is `400 invalid_body`.
- `DELETE labels/<label>`: `{ labels }`.
- Writes are a labeller's (`labelsPages`): an Editor or a Participant, in person or through a full token (`suggest`
  is enough: labelling is no page writing, at every AI Editing level); a read-only token, a Viewer, a Viewer's token
  and a link visitor are `403`. A refusal is
  `400` (`invalid_*`), `404 unknown_label`, or `409` (`label_name_taken`, `label_limit`), each with words.
- `GET search?q=&labels=a,b`: `labels` split on commas, each trimmed, at most `MAX_KNOWLEDGEBASE_LABELS`;
  `resolveLabels` over the stored labels, `400 unknown_label` ("No label is called X. Labels here: A, B.").
- `POST ask` `{ ..., labels?: string[] }`: the same resolution and refusal.
- The search SQL takes `onlyTabs` (`SearchOptions`): `p.tab IN (SELECT value FROM json_each(?))`, one bound
  parameter whatever the count, so the index answers its twenty from those pages. An empty scope skips the read.
- MCP `search_pages` `labels?: string[]` (names); `list_pages` `labels?: string[]` filters its rows; rows and
  `read_page` carry `labels` (names) when a page has any (`KnowledgeTreeRow.labels`, `KnowledgePageRead.labels`).
- MCP `list_labels` (one `GET labels`), `change_labels` (`changes`, each `{ make, colour? }`, `{ rename, to }`,
  `{ recolour, colour }` or `{ delete }`, names resolved against one `GET labels`, then one request a change, stopping
  at the first refusal and saying which changes were made), `label_page` (one `PUT pages/<page>/labels`), and
  `labels` on `create_page` and `write_page` (that `PUT` after the write; `write_page` with `labels` alone makes only
  it) and on `create_document`'s pages (built into the create, `pageLabelIdsFor` in apps/mcp `create-tool.ts`).
  CLI: `labels`, `label`, `new --labels` (packages/agent-verbs `verbs/labels.ts`).

## Behaviour and state (editor)

| Piece                                           | File                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| the knowledgebase's labels, outside React       | `lib/knowledge-settings/knowledge-settings-store.ts` (`labelsOf`, `setLabels`)        |
| the tree's filter and Ask's Answer From         | `lib/page-labels/label-selection-store.ts` (`labelFilterStore`, `askLabelScopeStore`) |
| making, renaming, recolouring, deleting         | `lib/page-labels/label-writes.ts` (`changeLabels`)                                    |
| the api client                                  | `lib/api/knowledge-labels.ts`                                                         |
| a page's labels, counts, who may change, writes | `components/page-labels/page-labels-state.ts`                                         |
| the dot and pill look                           | `components/page-labels/LabelPill.tsx`                                                |
| the meta row's pills, Add Label, Edit Labels    | `components/page-labels/PageLabelsNote.tsx`                                           |
| the picker and its edit view                    | `components/page-labels/LabelPicker.tsx`, `LabelEditView.tsx`                         |
| the tree's heading, button, bar and menu        | `components/page-labels/LabelFilterHeading.tsx`, `LabelChecklist.tsx`                 |
| the filter read by the tree, reveal             | `components/page-labels/useLabelFilter.ts`                                            |
| Ask's Answer From, and the answer's line        | `components/page-labels/AskLabelScope.tsx`                                            |

- The labels live in `knowledgeSettingsStore` beside the Review Period: its `take` (the document's read and every
  `document-meta` op with settings) sets both, so the labels arrive wherever the period does. Each list is held as
  one frozen array until it changes, so a reader re-renders only on a real change.
- Both choices come from one `createLabelSelectionStore()`: `idsOf`, `set(documentId, ids, reveal?)`, `toggle`,
  `clear`, `reset`, and `revealCount`. They are held in memory for the browser tab only: a reload starts unfiltered.
- **Optimistic writes.** `changeLabels` applies the change to the store at once, then writes it (the api, or the
  offline record) and takes the api's answer; on a refusal the labels go back to what they were unless something
  newer was set since, and the words are thrown for a toast. Creating from the picker also puts the label on the page
  in the same turn.
- **The filter** (`labelFilterStore`): a pill's press sets it with `reveal`, which bumps `revealCount`;
  `useLabelFilterReveal` in `usePageTreeChrome` unfolds the tree and in `PageTreeSheet` opens the sheet. Ids no label
  has any more are dropped as it is read (`chosenOf`).
- **The tree.** `usePageTreeModel` works out `pagesLabelled(tabs, filter)` once per change of the pages or the filter
  and hands it to `PageTree` as `only`; `visiblePageRows(tabs, closed, activeId, only)` keeps the matching pages and
  their ancestors, opens the ancestors, counts `subpages`, `position` and `siblings` among the rows kept, and marks an
  ancestor that does not match `context: true` (a plain field, so a row renders only when it changes). An empty
  match draws `LabelFilterHeading`'s empty line, with Clear Filter. With no editor around it (a preview), the
  heading is the plain Pages heading.
- **The phone sheet's button.** `LabelFilterHeading` is built of two parts, exported for the sheet:
  `LabelFilterButton` (the button, its count and its menu; `inField` sizes it to sit inside the Search field, its
  count badge inside the button's own corner) and `LabelFilterBar` (Labelled with its pills and Clear, and the empty
  line). `PageTreeSheet` hands the button to `SearchField` as its `trailing` slot and draws the bar under the head;
  the heading row is not drawn there. With no editor around them both render nothing.
- **Search.** `useThisKnowledgebaseSearch` reads the filter: the api is asked with `labels`, the Offline search and
  the recent pages are cut to `pagesLabelled`, and the group carries `filter: { text, onClear }`, drawn by
  `SearchPanel` in the group's heading.
- **Ask.** `createAskConversation` takes a `labels` getter (`askSessionStore` reads `askLabelScopeStore` through
  `chosenOf`); each turn keeps the ids it was asked under (`AskTurnView.labels`), sends them, and Ask Again reuses
  them. The answer card says "From pages labelled X" under its trust line (`AnsweredFromLabels`).

## Security and trust

- The room relays a `tab-meta` op only from an edit-role session (`room-op-gate.ts`): a Viewer's labels never land.
  A label write is `writesPages`. Names are text: drawn as characters, never HTML. A peer's `labels` patch is
  settled by `parseTabLabels` on read and by the store's `pageLabelsOf`, so a forged id draws nothing.
- Ask and search scope by ids resolved on the server from the stored labels: a caller cannot widen a scope past the
  pages it may read (the tab scope still applies after).

## Errors and edge cases

- A page's id whose label was deleted reads as none and is dropped on its next labels write.
- A rename to the same name (ignoring case) of the same label is taken (a case change); to another label's name is
  `label_name_taken`.
- A filter whose labels are all deleted is cleared; a search scoped to no page answers no result without a read.
- Two people adding labels at once both land: the api applies each change to the labels as stored when it writes
  (`changeKnowledgeLabels` reads the row again and writes it with no await on anything outside the room's storage
  between, so the room's input gate keeps any other request out), never to the copy read when the request began.
- A label change on a knowledgebase not yet saved (a fresh `/new`) waits for none: the offline record or the api
  write is the same call as any settings write.

## Performance and limits

- The filter: `pagesLabelled` and `visiblePageRows` are one pass each over at most 500 pages, run when the pages or
  the filter change, never per keystroke (a typing commit leaves `sameTabsForBar` equal). Measured in
  `page-tree-view.test.ts`: 500 pages under the filter, within a 50 ms CPU budget (`cpuBudgetMs`).
- A rename: one `UPDATE` and one relayed op, whatever the pages carrying it.
- Search and Ask: one bound parameter for the scope; the index's own LIMIT stands.
- The picker draws only while open; a pill is a plain button; a page with no labels renders no note.

## Presentation and UX, Accessibility

- A pill (`LABEL_PILL`): 24 px tall (36 px on a phone), `rounded-full`, a white ground with a slate-200 border
  (slate-900 and slate-700 in dark), an 8 px dot ringed `ring-black/10` (`ring-white/15` in dark) so a pale colour
  still shows, 12 px text slate-700 (slate-200 in dark). Hover: slate-50 ground; focus: `outline-brand-600`.
- The picker: `ResponsivePopover` 320 px (a sheet on a phone); its rows a `role="group"` of buttons, each
  `aria-pressed` and named with its page count ("Engineering, 2 pages"), each with an "Edit Label X" pencil; Arrow Down
  from the field walks the rows, Arrow Up from the first returns, Enter does the first row. The edit view under
  `BackBar`, the Name field refusing a taken name inline (`role="alert"`), the standard strong colours in
  `ColourPicker`, Delete Label confirmed.
- The tree bar: `role="group"` `aria-label="Label Filter"`; each remove button names its label; Clear. The menus
  (Filter by Label, Answer From) are `role="menu"` of `menuitemcheckbox`, walked with the arrow keys round their ends.

## Web Experience

- Nothing at page load: the labels ride the outline and settings already read; the picker and menus mount only while
  open, and no new dependency is added. On a phone (390 px) the pills wrap in the meta row, the picker and menus are
  sheets, and every control is at least 36 px tall (44 px for the menus' rows).

## Observability

- Telemetry: `Element` `Added` `Label` (a label put on a page, or made), `Element` `Deleted` `Label` (taken off a
  page), `Element` `Changed` `Label` (a rename or recolour), `UI` `Used` `LabelFilter` (a pill pressed or a label
  added to the filter). The site's telemetry catalogue charts filters set under Page Navigation. A label deleted from
  the knowledgebase records nothing more than the confirm.

## Testing

| Rule                                                                       | Test                                                                         |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Names, colours, ids; read forgivingly; changes and refusals; counts; scope | `packages/document/src/page-labels.test.ts`                                  |
| Settings keep labels; stored; envelope carries them                        | `knowledge-settings.test.ts`, `document-envelope.test.ts`                    |
| Summaries carry labels                                                     | `apps/api/src/tab-row.test.ts`                                               |
| The label routes, by role; relay                                           | `apps/api/src/routes/knowledge-label-routes.test.ts`                         |
| Search and Ask scoped by label                                             | `packages/knowledge/src/sql/search.test.ts`, `knowledge-label-scope.test.ts` |
| MCP `search_pages`, `list_pages`, `read_page`                              | `apps/mcp/src/knowledge-tools.test.ts`                                       |
| A page's edit by name: make, apply, remove, the limits                     | `packages/document/src/page-labels.test.ts`                                  |
| `PUT pages/<page>/labels` by role and AI Editing level; refusals; merge    | `apps/api/src/routes/knowledge-label-routes.test.ts`                         |
| MCP `list_labels`, `change_labels`, `label_page`, `labels` on the writes   | `apps/mcp/src/knowledge-tools.test.ts`                                       |
| The rows a filter keeps                                                    | `components/page-tree/page-tree-view.test.ts`                                |
| Stores, writes and rollback                                                | `lib/page-labels/*.test.ts`                                                  |
| Pills, picker, filter bar, Ask's Answer From, by role                      | `components/page-labels/*.test.tsx`                                          |

## Constants and configuration

| Constant                   | Value | Why                                             |
| -------------------------- | ----- | ----------------------------------------------- |
| `LABEL_NAME_MAX`           | 40    | a pill stays one short line; safe 24 to 64      |
| `MAX_KNOWLEDGEBASE_LABELS` | 100   | the settings row stays a few KB; safe 50 to 200 |
| `MAX_PAGE_LABELS`          | 10    | the meta row stays readable; safe 5 to 20       |

## Defaults ledger

- The filter matches **any** of its labels (the spec says so); not kept across reloads.
- A new label's colour is the next unused of `LABEL_COLOUR_ORDER`.
