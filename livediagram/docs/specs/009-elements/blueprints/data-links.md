# Data-linked shapes: blueprint

Derived from [Data-linked shapes](../data-links.md). The spec decides; this file only adds engineering precision. The
read is the platform's [plan records](../../../../../liveworkspace/docs/specs/004-index/blueprints/plan-records.md).

## Files

| File                                                        | Role                                                                                                                                                                                                  |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/document/src/data-link.ts`                        | `ShapeDataLink` and its parts, `isShapeDataLink`, the limits, `evaluateDataLink`, `leadingNumber`, `lookFields`, `withMatchedLook`, `statusColourRules`, `withoutDataLinks` (exports and the Library) |
| `packages/document/src/element-types.ts`                    | `ShapeElement.dataLink`                                                                                                                                                                               |
| `packages/document/src/element-fields.ts`                   | `dataLink` in the shape's field list                                                                                                                                                                  |
| `packages/document/src/validate-shape.ts`                   | The `dataLink` field check                                                                                                                                                                            |
| `packages/document/src/participant-content.ts`              | `dataLink` in `PARTICIPANT_NEVER_FIELDS`                                                                                                                                                              |
| `../packages/community/src/app/redact.ts`                   | `dataLink` dropped from a Community read or copy                                                                                                                                                      |
| `apps/editor/components/data-links/data-link-view.ts`       | The source key, `DataSourceStatus`, `DataLinkView` per shape from the statuses (pure), `seenWithLook`                                                                                                 |
| `apps/editor/components/data-links/data-link-store.ts`      | `DataLinkStore`: views by shape id, per-id subscription, stable objects                                                                                                                               |
| `apps/editor/components/data-links/useDataLinks.ts`         | `readDataSource`, distinct sources, reads on open and on `source-changed`, the quiet save                                                                                                             |
| `apps/editor/components/data-links/DataLinksHost.tsx`       | Context, the dialogs, link and unlink, the row card's open state                                                                                                                                      |
| `apps/editor/components/data-links/DataLinkChrome.tsx`      | The label line, the badge and the row card beside a selected shape                                                                                                                                    |
| `apps/editor/components/data-links/DataLinkCard.tsx`        | The row card (popover and phone sheet), its no-access, missing, paused and reading states                                                                                                             |
| `apps/editor/components/data-links/LinkDataDialog.tsx`      | Link to Data                                                                                                                                                                                          |
| `apps/editor/components/data-links/DataRulesDialog.tsx`     | Data Rules                                                                                                                                                                                            |
| `apps/editor/components/data-links/DataLinkCornerBadge.tsx` | The corner card's live or paused badge                                                                                                                                                                |
| `apps/editor/components/data-links/data-link-menu-item.tsx` | The Resources row                                                                                                                                                                                     |
| `apps/editor/components/data-links/data-link-indicator.ts`  | The table or lock indicator                                                                                                                                                                           |
| `apps/editor/components/data-links/data-link-export.ts`     | The export dialog's elements: as seen, links dropped                                                                                                                                                  |
| `apps/editor/components/canvas/BoxedElementView.tsx`        | The shape drawn as seen (`useDataLinkSeen`)                                                                                                                                                           |
| `apps/editor/components/canvas/indicator-items.ts`          | Kinds `data`, `data-locked`                                                                                                                                                                           |

## Evaluation

`evaluateDataLink(link, read)`: the record (row by id; key by the first record whose `column` field equals `value`,
trimmed, case aside; card by id), then the first rule whose `field` names a field of the read and whose test passes:

- `is` / `isNot`: equal / not equal, trimmed, lower-cased.
- `contains`: the value holds the rule's text, lower-cased; an empty rule text never matches.
- `above` / `below`: `leadingNumber` of both sides, both finite, strictly greater / less.
- `empty` / `filled`: the trimmed value is / is not empty.

`leadingNumber(text)`: a left-to-right scan (no regular expression): skip spaces, an optional `-` or `+`, digits with
`,` group marks skipped, one `.` and digits; null when no digit was read. Linear in the text, CPU-time tested on 50,000
characters.

The answer: `{record | null, matched: number (-1 none), look: DataLook | null, label: string | null, badge: string |
null}`. `label` and `badge` are the named fields' values (null when the field is not set or not in the read).

`lookFields(link, matched)`: the shape fields a match writes: the rule's `fill` → `fillColor`, `stroke` → `strokeColor`,
`thick` → `strokeWidth: 'thick'`, and what the look leaves unset taken from `base`; `-1` is `base` itself. A field
absent in the result is deleted from the shape.

## Store and render

- `DataSourceStatus`: `{state: 'reading'} | {state: 'live', read} | {state: 'locked'} | {state: 'paused'}`.
- `DataLinkView`: `{state: 'reading' | 'locked' | 'paused'} | {state: 'missing', read} | {state: 'live', read, eval}`.
- `DataLinkStore.set(views)` keeps the old object for a shape whose view signature (state, its record's values, matched rule,
  label, badge) is the same, and notifies only the ids that changed; `useDataLinkView(id)` is a
  `useSyncExternalStore` on one id.
- `seenWithLook(el, view)`: for a `live` view whose `matched` differs from `link.shown`, the shape with `lookFields`
  applied; otherwise the shape itself.

## Constants

| Name                    | Value | Provenance / safe range                            |
| ----------------------- | ----- | -------------------------------------------------- |
| `DATA_RULES_MAX`        | 12    | A legend's worth of states; 6 to 24                |
| `DATA_LINK_ID_MAX`      | 64    | The index's id cap                                 |
| `DATA_LINK_TEXT_MAX`    | 200   | `PLAN_RECORD_VALUE_MAX`                            |
| `DATA_LOOK_COLOUR_MAX`  | 32    | A stock name or a hex with alpha                   |
| `DATA_LABEL_MIN_HEIGHT` | 48    | Px a shape needs for the label line; 40 to 64      |
| `DATA_LABEL_ROOM`       | 24    | Px band at a shape's foot the label line takes     |
| `DATA_CARD_FIELDS_MAX`  | 12    | Fields the row card lists before counting the rest |

## Testing

| Rule                                                                   | File                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| The link's guard, every op, first match wins, keys, cards, look fields | `packages/document/src/data-link.test.ts`                    |
| `leadingNumber` CPU budget                                             | `packages/document/src/data-link.test.ts`                    |
| A Participant never sets `dataLink`                                    | `packages/document/src/participant-content.test.ts`          |
| Exports and the Library drop the link                                  | `packages/document/src/data-link.test.ts`                    |
| Community drops the link                                               | `../packages/community/src/app/redact.test.ts`               |
| Reads per source, frame re-reads, quiet save, roles                    | `apps/editor/components/data-links/useDataLinks.test.tsx`    |
| Views, store stability, seen colours, exports, 300 shapes              | `apps/editor/components/data-links/data-link-view.test.ts`   |
| The card's states, Request Access                                      | `apps/editor/components/data-links/DataLinkCard.test.tsx`    |
| Link One and Many by Key, the first look                               | `apps/editor/components/data-links/LinkDataDialog.test.tsx`  |
| Rules saved, Status Colours, Unlink                                    | `apps/editor/components/data-links/DataRulesDialog.test.tsx` |
