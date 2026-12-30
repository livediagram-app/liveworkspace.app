# Rating: blueprint

Derived from [Rating](../rating.md). The spec decides; this file only adds engineering precision.
Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as
`Dn`.

Scope, by file:

| File                                               | Role                                                                                                                 |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `../packages/element-model/src/data-shapes.ts`     | `RATING_MAX`, `RATING_DEFAULT`, `RatingAnim`, `RATING_ANIMS`, `RATING_LOOPING_ANIMS`, `isRatingShape`, `clampRating` |
| `packages/design/src/element-types.ts`             | `rating`, `ratingAnim`, `ratingAnimSpeed`, `ratingAnimRepeat`                                                        |
| `../packages/design-model/src/shape-factory.ts`    | Size 200 × 44; seeds `rating` and the amber stroke                                                                   |
| `../packages/design-model/src/colors.ts`           | `SELF_PAINTING_SHAPES` membership                                                                                    |
| `../packages/element-model/src/svg-render-data.ts` | `svgRating`: the export body                                                                                         |
| `../packages/design-model/src/svg-render-body.ts`  | `svgElementBody`: routes `'rating'` to `svgRating` with the resolved stroke                                          |

## Domain and naming

| Term           | Identifier                              | Meaning                                                    |
| -------------- | --------------------------------------- | ---------------------------------------------------------- |
| Rating         | `ShapeKind` `'rating'`, `isRatingShape` | A row of `RATING_MAX` stars                                |
| Score          | `ShapeElement.rating`                   | Filled star count, whole number in `[0, RATING_MAX]` [QE1] |
| Star animation | `ShapeElement.ratingAnim: RatingAnim`   | `'pop' \| 'twinkle' \| 'pulse' \| 'rock'`                  |
| Speed / repeat | `ratingAnimSpeed`, `ratingAnimRepeat`   | The shared speed set and loop override                     |
| Accent         | the element's stroke colour             | Tints the filled stars                                     |

Banned synonyms: "stars value", "score animation" (say star animation), "review".

## Behaviour and state

### Create

`createShape('rating', x, y)` seeds `rating: RATING_DEFAULT` (3) and `strokeColor: '#f59e0b'`
(amber-500); size 200 × 44.

## Interfaces and contracts

```ts
export const RATING_MAX = 5;
export const RATING_DEFAULT = 3;
export type RatingAnim = 'pop' | 'twinkle' | 'pulse' | 'rock';
export const RATING_ANIMS: readonly RatingAnim[] = ['pop', 'twinkle', 'pulse', 'rock'];
export const RATING_LOOPING_ANIMS: readonly RatingAnim[] = ['twinkle', 'pulse'];
export function isRatingShape(kind: ShapeKind): boolean;
export function clampRating(value: number): number; // round, clamp to [0, RATING_MAX]
export function svgRating(el: Data, accent: string): string;
```

`validate.ts` does not check the four fields [GE5]; the export clamps the score.

## Data and persistence

All four fields are persisted and optional. Absent `rating` renders 3; absent speed is `'slow'`;
absent repeat follows the loop rule. No migration.

## Errors and edge cases

| #   | Case                       | Handling                                                                                                   |
| --- | -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| E1  | `rating` 0                 | Five empty stars; [QE1]                                                                                    |
| E2  | `rating` > 5, < 0, decimal | `clampRating` rounds and clamps                                                                            |
| E4  | Very narrow or short box   | Star floor 12 px; stars overflow the box, unclipped                                                        |
| E5  | Theme switch               | `switchThemeElement` keeps the seeded amber (it is not the old theme's stroke); Reset to Theme replaces it |

## Security and trust

Values reach a numeric clamp and a class-name suffix; nothing from the element is written into
markup except the accent colour attribute, escaped by `xmlEscape` in the export [GE5].

## Testing

| Rule                                    | Test                                               | File                                                      |
| --------------------------------------- | -------------------------------------------------- | --------------------------------------------------------- |
| `isRatingShape` matches only `'rating'` | rating matches only its own kind                   | `../packages/design-model/src/data-shapes.test.ts`        |
| Export draws stars                      | draws more than a box and a label for each of them | `../packages/design-model/src/export-consistency.test.ts` |

## Constants and configuration

| Name             | Value                                         | Provenance / safe range                      |
| ---------------- | --------------------------------------------- | -------------------------------------------- |
| `RATING_MAX`     | 5                                             | Spec                                         |
| `RATING_DEFAULT` | 3                                             | Spec                                         |
| Default accent   | `#f59e0b`                                     | Spec "amber accent"; seeded in `createShape` |
| Star sizing      | floor 12, `h * 0.8`, `w / 5 * 0.86`, gap 0.16 | Duplicated in view and `svgRating` [GE13]    |
| Size             | 200 × 44                                      | `SHAPE_DEFAULT_SIZE`                         |
