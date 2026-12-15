# Card conditions blueprint

Derived from [Card conditions, state names and the status track](../card-conditions.md).

## Domain and naming

| Term              | Identifier                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| condition         | `FieldCondition { field, op, value? }` (`packages/items/src/field-conditions.ts`)                                              |
| condition kind    | `ConditionKind` (`CONDITION_KINDS`): checkbox, choice, multichoice, text, number, date, person, card, status, priority, labels |
| operator          | `ConditionOp` (`CONDITION_OP_IDS`), per kind `CONDITION_OPS`, words `CONDITION_OP_WORDS`                                       |
| broken condition  | `conditionBroken(type, c)`: field gone, untestable, or operator not its kind's                                                 |
| Show When         | `ItemTypeTab.showWhen?: FieldCondition`; `tabShown`, `tabTakesCondition`, `FIXED_TAB_ID` (`t-overview`)                        |
| hidden tab fields | `hiddenTabFields(type, fields)`                                                                                                |
| Entry Rules       | `ItemTypeDef.entryConditions?: Record<statusId, FieldCondition[]>`; `entryConditionsOf`, `unmetEntryConditions`                |
| the one check     | `entryConditionsRefused(type, next, before, opts)`; write refusal `status_condition`                                           |
| refusal words     | `entryRefusalText(type, unmet, stateName?, names?)`, `conditionText`                                                           |
| state rename      | `renameStatusColumns(setup, renames)` (`packages/items/src/status-names.ts`); the editor's `renameStates` (`usePlanSlice`)     |
| visited states    | `visitedStatuses(entries, current, seen)` (`apps/editor/components/plan/card-layouts/card-layout-data.ts`)                     |
| track step        | `TrackStep { status, name, state: 'current'                                                                                    | 'visited' | 'unvisited', blocked?: string, excluded? }` |

## Behaviour and state

- `conditionMet(type, c, fields)`: true for a broken condition; else the kind's test. `ticked` holds only for `true`;
  `empty` holds for absent, null, false, a blank text and an empty list; `contains` is case-insensitive on a text;
  numbers compare as numbers (a missing number meets only `ne`); dates compare the first ten characters
  (`YYYY-MM-DD`); `is` on a Multiple Choice means it holds the option; `any_of` and `includes` compare ids or texts
  without case (a person by `id`, a card by its id).
- `tabShown`: true without `showWhen`, on `t-overview`, or for a broken condition.
- The item panel (`ItemPanel.tsx`) filters `tabsOf(type)` by `tabShown(type, t, item.fields)` before `panelTabs`; an
  effect moves the picked tab to the first shown one when the picked tab leaves the list.
- `missingRequiredFields` and `requiredCleared` (`required-fields.ts`) skip `hiddenTabFields(type, fields)`.
- `entryConditionsRefused`: [] for an undo, a card restored from the Trash into `trashedFrom`, a move into the Trash,
  no status, or the same status as before; else `unmetEntryConditions(type, status, next.fields)`.
- `writtenItemsRefusal` (`write-checks.ts`) returns `{ error: 'status_condition', id, field: 'status', message }`
  after `status_excluded`.
- The api's `entryRefused(caller, next, before, undo)` (`apps/api/src/routes/item-route-kit.ts`) answers
  `400 { error: 'status_condition', field: 'status', message }`; called in `writeItem` (`item-routes.ts`), the moves
  route and the patches route, beside `excludedStatus`. `entryRefused` (`item-route-kit.ts`) names the state only
  once a move is refused: `statusNameIn` (`db/tab-outlines.ts`) reads the first board column of that status, in tab
  order, in SQL.
- Automations: `apply` case `move` (`packages/items/src/automation/plan-actions.ts`) fails with `entryRefusalText` when unmet.
- Editor moves: `typeStatusRefusal`, `moveStatusRefusal` and `cardsMovingRefused` (`hooks/plan/status-refusal.ts`)
  take the item and add the entry check; every drag, keyboard move, menu, selection move and column removal already
  goes through them. The card menu (`PlanCardMenu.tsx`) leaves out a state the type excludes and lists one whose
  rules are unmet as a disabled row, its `why` "(needs ...)" from `blockedNeeds`.
- Status options (`status-options.ts`): `statusOptionsOf(type, statuses, status, fields?)` marks `blocked` with the
  refusal words; the Status field and the phone's pill disable those rows.
- State rename: the type editor keeps `renames: Map<statusId, name>`; on Save `PlanSheetsHost` calls
  `plan.renameStates(renames)`, which maps every tab's `plan-board` elements through `renameStatusColumns` in one
  `commitTabs` (one undo step).
- Status track (`StatusTrack.tsx`): `statusTrack(options, current, visited)`, the options from `statusOptionsOf` with
  the card's fields (so `blocked` rides on them); `visited` is `visitedStatuses(history.visited, current, left)`, the
  history from `useCardHistory` (read while the track shows) and `left` the states this screen saw the card leave, so
  a move ticks at once. `history.visited` is the history route's `visited`: `visitedStates(stored)`
  (`item-history.ts`) over the entries as kept, before `groupHistory` merges one person's quick moves (Idea, To Do,
  Doing reads as Idea to Doing) or cancels a move straight back, so a state passed through keeps its tick. Concurrent reads of one card's history (the track, a layout's chat or story, Activity) share one
  request in `fetchItemHistory`.

## Interfaces and contracts

- Stored: `tabs[].showWhen` and `entryConditions` on a card type in the catalogue (`readTabs`, `readType` in
  `type-catalogue.ts`). Read with `readFieldCondition` / `readEntryConditions`; a malformed one refuses a write
  (`types[i].tabs[j].showWhen`, `types[i].entryConditions`) and drops on a read. A `showWhen` on `t-overview` is
  dropped on read and refused on a write.
- `ITEM_TYPE_KEYS` gains `entryConditions`, `ITEM_TYPE_TAB_KEYS` gains `showWhen`; `PROJECT_FORMAT` 10.
- Inherited types copy `entryConditions` with `statuses` (`INHERITED_PARTS`); tabs carry `showWhen` with them.
- MCP (`packages/agent-verbs`): tab input `showWhen?: { field, op, value? } | null`; type input `entryRules?: [{ state,
rules: [{ field, op, value? }] }]`; listing `tabs[].showWhen { field, op, value?, text }`, `entryRules [{ state, rules,
text }]`. Fields named as people say them (`fieldKeyOf`), values for status, person and card by name, written as ids.
  Refusals: "Overview always shows: it takes no showWhen.", "{Type} cards have no "{field}".", "{field} can't be
  tested. Fields a condition can test: ...", "{field} takes {ops}.".
- `status_condition` in `ItemRejection`; `apiRefusalOf` words it with the api's `message` and the next step.

## Data and persistence

- Card types are one JSON value per project (`projects.item_types` in D1, the room, an offline record, a plan file):
  two optional keys, no migration. Older editors (format 6 to 9) keep them through a save as unknown keys.

## Errors and edge cases

- Field taken off the type: broken, ignored, flagged amber in the editor's row ("Its field was removed from this type,
  so this condition is ignored. Pick another field or remove it.").
- Choice option renamed: an `is` on the old name is simply unmet (not broken).
- A state renamed to a name another holds: marked in place, Save waits ("Give each state its own name."); a blank
  name keeps the old one.
- A state with Entry Rules turned off for the type: its rules are kept and ignored (a card can't move there anyway).
- A batch move where some cards are refused: the rest move, "N cards stayed: ...".

## Security and trust

- Only an Editor changes card types (the api's catalogue route and `change_card_types` already gate it). The entry
  check runs on the server for every caller; the editor's check is only for words.

## Performance and limits

- A condition is O(1) per card per tab; `STATE_ENTRY_CONDITIONS_MAX` 4, `CONDITION_ANY_OF_MAX` 20,
  `CONDITION_TEXT_MAX` 100. The item panel evaluates at most `ITEM_TYPE_TABS_MAX` (6) conditions per render.
- The status track reads the card's history when the card opens (one request a card; before, Command Center read it
  only on Activity). In-flight reads of one card share one request (`fetchItemHistory`), so Card Story, Work
  Conversation and Activity reading at the same moment add none.

## Presentation and UX

- Condition row (`FieldConditionRow.tsx`): field `Select`, operator `Select`, value control by kind (option `Select`,
  multi-select chips for `any_of`, number input, date input, person `Select`, status `Select`, priority `Select`, text
  input), remove button. Same row in tabs and states.
- Status track box: `flex-1 basis-0`, `min-w-[6.5rem]`, row `overflow-x-auto`; current `bg-brand-700 text-white` with a
  dot; visited `bg-brand-50 text-brand-800` with a tick; unvisited slate; blocked white with a dashed border, muted
  text and a lock. The full name (the current box: with its time; a blocked one: its refusal) on hover (`title`).

## Accessibility

- Boxes are buttons when movable, else spans with `aria-current="step"` on the current; names per the spec's list.
  Blocked boxes are `aria-disabled` buttons (focusable, so the reason is reachable) that say why in a toast when
  pressed and move nothing.
- A condition row is a `group` named for what it is ("Show POC when", "Rule 1 for Done"); its controls are "Field",
  "Test" and "Value" (or "Day", "Text", "Label", "Values").

## Observability

- `track('Plan', 'Changed', 'TabCondition')`, `track('Plan', 'Changed', 'StateEntryRule')`,
  `track('Plan', 'Renamed', 'State')`, `track('Plan', 'Refused', 'StatusFromHeader')` (an unavailable box pressed);
  the api logs `[items] items.rejected { error: 'status_condition' }`.

## Testing

- `field-conditions.test.ts`: every operator per kind, broken conditions, fixed tab, hidden tab fields, refusal words,
  the one check's exemptions.
- `type-catalogue` tests: read, refuse and drop of both keys; inheritance.
- `write-checks` test: `status_condition`.
- Agent verbs: showWhen set, kept, cleared, refused on Overview; entryRules set and listed; refusal words.
- Editor: `ItemPanel` tab hides and shows live, switches to Overview; `StatusTrack` equal boxes, no "Today", ticks from
  history, blocked step; `ItemTypeEditor.conditions` Show When, rename and rules; status refusal with rules; `card-layout-data` visited;
  `item-history` `visitedStates` and the history route's `visited` across quick moves and a cancel-out; the card menu's turned-off row.

## Constants and configuration

| Constant                     | Value        | Why                                 |
| ---------------------------- | ------------ | ----------------------------------- |
| `STATE_ENTRY_CONDITIONS_MAX` | 4            | a short checklist reads at a glance |
| `CONDITION_ANY_OF_MAX`       | 20           | a Choice field's most options       |
| `CONDITION_TEXT_MAX`         | 100          | a choice option's most characters   |
| `FIXED_TAB_ID`               | `t-overview` | the kept tab (`OVERVIEW_TAB_ID`)    |

## Defaults ledger

- Card conditions have no clock: date conditions compare fixed days (no "today"), so every viewer agrees.
- Making a card in a state is never refused by its Entry Rules, as with the states a type leaves out.
