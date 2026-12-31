# Checklist: blueprint

Derived from [Checklist](../checklist.md), with the tick rules of
[Collaboration race hardening](../../012-collaboration/collab-race-hardening.md). The spec
decides; this file only adds engineering precision. Defaults applied where the spec is silent are
ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file:

| File                                                | Role                                                                                                        |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `../packages/element-model/src/data-shapes.ts`      | `ChecklistItem`, `CHECKLIST_MAX_ITEMS`, `CHECKLIST_MAX_TEXT`, `CHECKLIST_DEFAULT_ITEMS`, `isChecklistShape` |
| `../packages/design-model/src/shape-factory.ts`     | Size 240 × 180; seeds the three rows                                                                        |
| `../packages/design-model/src/validate.ts`          | Row count, row text and `done` type checks                                                                  |
| `../packages/design-model/src/element-deltas.ts`    | The `check` delta, `checklistDeltaFor`, `keepLocalTicks`, `mergeIncomingElement`                            |
| `../packages/design-model/src/collab-ledger.ts`     | Wire validation of an incoming `check` delta                                                                |
| `../packages/design-model/src/svg-render-shapes.ts` | `svgChecklistShape`: the headless render                                                                    |

## Domain and naming

| Term         | Identifier                                            | Meaning                                             |
| ------------ | ----------------------------------------------------- | --------------------------------------------------- |
| Checklist    | `ShapeKind` `'checklist'`                             | The to-do card                                      |
| Row          | `ChecklistItem = { text, done }`                      | One task; no id                                     |
| Tick         | `ElementDelta` `{ kind: 'check', index, text, done }` | One row's new `done` state, named by index and text |
| Footer count | `done/total`                                          | Shown when at least one row is done                 |
| Accent       | the element's stroke colour                           | Card border, box border, filled box [QE10]          |

Banned synonyms: "todo item" (say row), "check" for a row edit (a check is only a tick), "task
list".

## Behaviour and state

### Create

`createShape('checklist', x, y)`: 240 × 180 with `CHECKLIST_DEFAULT_ITEMS` (First task, Second task,
Third task, all unchecked). Telemetry `Added Checklist`.

### Render

1. Card: `rounded-lg` border in the accent, background the element fill (`defaultFillColor` when
   unset), font the tab's label font.
2. Rows stack from the top, 4 px apart, at least 24 px tall, clipped by the card; text 13 px,
   truncated to one line with an ellipsis.
3. Box: 16 px, border in the accent; done fills the accent and draws a white tick.
4. Done text: `line-through`, opacity 0.55.
5. Footer `done/total` at 10 px, opacity 0.6, bottom-right, only when `done > 0`.

### Tick (the `check` delta)

2. Guards, in order: canvas button `disabled` unless `editable` (not read-only, not user-locked,
   tab not locked); handler returns when `editsBlocked` (tab locked, read-only, tab not loaded).
   Neither path checks a locked or hidden layer, and the menu path does not check the element lock
   [GE6].
3. `checklistDeltaFor(el, index)` returns `{ kind: 'check', index, text: item.text, done: !done }`
   or null for a missing row.
4. `applyElementDelta` applies it locally and sends it; it is not pushed onto the undo stack and
   is not tracked.
5. Applying (`applyElementDelta` case `check`): use `index` when that row's text matches, else the
   first row with that text; no match, or already in the requested state → unchanged.

### Merge

`mergeIncomingElement` keeps local ticks on a peer's whole-element copy via
`keepLocalTicks(local, incoming)`: rows come from the peer, `done` from the local copy, matched by
position and text. `elementChangeIsDeltaOnly` compares rows by text only, so a tick-only change
sends no whole-element update.

## Interfaces and contracts

```ts
export type ChecklistItem = { text: string; done: boolean };
export const CHECKLIST_MAX_ITEMS = 30;
export const CHECKLIST_MAX_TEXT = 200;
export function checklistDeltaFor(el: Element, index: number): ElementDelta | null;
export function keepLocalTicks(local: ChecklistItem[], incoming: ChecklistItem[]): ChecklistItem[];
export function svgChecklistShape(
  el: BoxedElement & { type: 'shape' },
  fill: string,
  stroke: string,
  textColor: string,
): string;
```

Validation: `checklistItems` bounded to 30; each row an object with a string `text` of at most
200 and a boolean `done`, else `isValidElement` rejects. An incoming `check` delta whose `text`
exceeds 200 or whose `done` is not boolean is dropped by `collab-ledger.ts`.

## Data and persistence

`checklistItems` is persisted; absent renders an empty card. Ticks persist through the element
like any field once applied. No migration.

## Errors and edge cases

| #   | Case                                 | Handling                                                          |
| --- | ------------------------------------ | ----------------------------------------------------------------- |
| E1  | Two people tick different rows       | Both deltas land                                                  |
| E2  | Peer reordered or retitled meanwhile | Delta finds the row by text, or does nothing                      |
| E3  | Duplicate row texts                  | Index first; otherwise the first row with that text (`D103`)      |
| E4  | Peer's whole copy lacks a tick       | `keepLocalTicks` keeps ours                                       |
| E5  | More rows than fit                   | Clipped on the canvas; export draws `floor((h - 24) / 26)` rows   |
| E6  | Long row text                        | Ellipsis on the canvas; export cuts at the width in 7 px chars    |
| E8  | Exported on dark paper               | Rows in `el.textColor ?? '#1e293b'`, dark on the dark card [GE17] |

## Security and trust

Row text is untrusted: React text on the canvas, `xmlEscape` in the export. The delta is
validated at the ledger and bounded like the element. Any edit-role participant may tick.

## Performance and limits

At most 30 rows of at most 200 characters; a tick is one small delta, not a whole element.

## Observability

Ticks are deliberately untracked. Row edits track `Changed Checklist`. No log fingerprints; a
dropped delta (no match) is silent [GE12].

## Testing

| Rule                                   | Test                                                    | File                                                  |
| -------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------- |
| Guard matches only `checklist`         | checklist matches only its own kind                     | `../packages/design-model/src/data-shapes.test.ts`    |
| Bounds                                 | bounds the code block + checklist fields                | `../packages/design-model/src/validate.test.ts`       |
| Two ticks on different rows both land  | ticks different checklist rows from two people          | `../packages/design-model/src/element-deltas.test.ts` |
| Row found by text after a move         | finds a checklist row by its text when the rows moved   | `../packages/design-model/src/element-deltas.test.ts` |
| Whole-element update keeps ticks       | keeps our ticks and our comments, takes their row edits | `../packages/design-model/src/element-deltas.test.ts` |
| Tick-only change is delta-only         | is true for an answer, a tick or a comment alone        | `../packages/design-model/src/element-deltas.test.ts` |
| Export: rows, strike-through, footer   | renders a checklist as rows with ticked boxes           | `../packages/design-model/src/svg-render.test.ts`     |
| Starter rows all unchecked, no footer  | none [GE11]                                             |                                                       |
| Lock and layer gating of ticks         | none [GE6]                                              |                                                       |
| Ticks are not undoable and not tracked | none [GE11]                                             |                                                       |

## Constants and configuration

| Name                  | Value              | Provenance / safe range                     |
| --------------------- | ------------------ | ------------------------------------------- |
| `CHECKLIST_MAX_ITEMS` | 30                 | Spec                                        |
| `CHECKLIST_MAX_TEXT`  | 200                | Spec                                        |
| Size                  | 240 × 180          | Spec                                        |
| `CHECK_ROW_HEIGHT`    | 26                 | Export row pitch; canvas uses 24 + 4 [GE13] |
| `CHECK_BOX_SIZE`      | 14                 | Export box; canvas box 16 [GE13]            |
| `CHECK_PAD`           | 12                 | Matches `p-3`                               |
| Done text opacity     | 0.55               | Canvas and export                           |
| Footer                | 10 px, opacity 0.6 | Canvas and export                           |
