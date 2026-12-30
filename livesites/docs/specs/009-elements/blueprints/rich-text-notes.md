# Rich-text notes: blueprint

Derived from [Rich-text notes](../rich-text-notes.md). The spec decides; this file only adds engineering
precision. Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and
cited as `Dn`.

Scope, by file:

| File                                      | Role                                                                |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `../packages/model-core/src/rich-text.ts` | `TextRun`, `RunHeading`, list / heading / trim algebra, `ATTR_KEYS` |
| `packages/design/src/element-types.ts`    | `note?` + `noteRich?` on every boxed element                        |

## Domain and naming

| Term          | Identifier                                       | Meaning                                            |
| ------------- | ------------------------------------------------ | -------------------------------------------------- |
| Note          | `note?: string`                                  | The plain-text mirror, trimmed; `'' ` never stored |
| Note runs     | `noteRich?: TextRun[]`                           | The formatting; absent when the note carries none  |
| Run           | `TextRun`                                        | `{ text, …deltas }`, one flat slice                |
| Heading level | `RunHeading` (`1 \| 2 \| 3`)                     | Line-level emphasis written across whole lines     |
| Link          | `TextRun.link`                                   | An address that passed `normaliseUrl`              |
| List style    | `ListStyle` (`'bullet' \| 'numbered' \| 'none'`) | Literal line prefix `• ` / `N. `, not a node       |

Banned synonyms: "rich note" as a type, "description", "memo" in code, "block node" for a heading or list (both are run attributes / prefix text),
"HTML" for anything stored.

## Data and persistence

- **Persisted:** `note`, `noteRich` on the element, in the tab JSON (the site's Durable Object or IndexedDB), through the
  normal tab sync.
- **Snapshot / restore:** history snapshots carry both fields; undo restores the pair together.

## Errors and edge cases

| #   | Case                           | Handling                                         |
| --- | ------------------------------ | ------------------------------------------------ |
| E7  | Heading on an empty line       | `applyHeadingToLines` returns the runs unchanged |
| E11 | Malformed `noteRich` in a tab  | Rejected by `isValidElement` [QD2]               |
| E12 | `note` and `noteRich` disagree | Rejected by `isValidElement` [QD2]               |

## Security and trust

- **Size.** A note is bounded only by `MAX_TAB_BYTES` (just under 2 MB, a Durable Object SQLite row's cap) at the api.

## Testing

| Rule                                           | Test                                        | File                                           |
| ---------------------------------------------- | ------------------------------------------- | ---------------------------------------------- |
| `link` / `heading` split, merge, count as rich | link + heading run attributes               | `../packages/model-core/src/rich-text.test.ts` |
| Heading spans whole lines                      | `expandRangeToLines`, `applyHeadingToLines` | `../packages/model-core/src/rich-text.test.ts` |
| Lists are prefix text, scoped to touched lines | `applyListStyle / stripListPrefixes`        | `../packages/model-core/src/rich-text.test.ts` |
