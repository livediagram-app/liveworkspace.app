# Progress elements: blueprint

Derived from [Progress elements](../progress.md). The spec decides; this file only adds engineering
precision. Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and
cited as `Dn`.

Scope, by file:

| File                                                | Role                                                                         |
| --------------------------------------------------- | ---------------------------------------------------------------------------- |
| `packages/design/src/shape-kind.ts`                 | `'progress-bar'` and `'progress-ring'` in the `ShapeKind` union              |
| `packages/design/src/element-types.ts`              | `progress`, `progressAnim`, `progressAnimSpeed`, `progressAnimRepeat` fields |
| `../packages/model-core/src/animation.ts`           | `ProgressAnim`, `PROGRESS_ANIMS`, `PROGRESS_LOOPING_ANIMS`, `animLoops`      |
| `../packages/element-model/src/data-shapes.ts`      | `isProgressShape`, `clampPercent`, membership of `isSelfDrawingShape`        |
| `packages/design/src/shape-factory.ts`              | `SHAPE_DEFAULT_SIZE` rows and the `createShape` seeds                        |
| `packages/design/src/colors.ts`                     | `SELF_PAINTING_SHAPES` membership (no wrapper border, no Border controls)    |
| `../packages/element-model/src/svg-render-data.ts`  | `svgProgressBar`, `svgProgressRing`: the export body                         |
| `packages/design/src/svg-render-body.ts`            | `svgElementBody`: the export dispatch, its track from `progressTrackColour`  |
| `../packages/element-model/src/progress-colours.ts` | `PROGRESS_TRACK_DEFAULT`, `progressTrackColour`, `progressLabelInks`         |

## Domain and naming

| Term             | Identifier                                | Meaning                                                |
| ---------------- | ----------------------------------------- | ------------------------------------------------------ |
| Progress shape   | `isProgressShape(kind)`                   | A shape of kind `'progress-bar'` or `'progress-ring'`  |
| Progress bar     | `ShapeKind` `'progress-bar'`              | Horizontal pill meter                                  |
| Progress ring    | `ShapeKind` `'progress-ring'`             | Donut meter, aspect-locked                             |
| Percentage       | `ShapeElement.progress`                   | Filled share, a whole number in `[0, 100]`             |
| Fill animation   | `ShapeElement.progressAnim: ProgressAnim` | `'fill' \| 'pulse' \| 'stripes'`; absent = static fill |
| Animation speed  | `ShapeElement.progressAnimSpeed`          | `AnimationSpeed`, the shared four-step set             |
| Repeat           | `ShapeElement.progressAnimRepeat`         | Loop override; absent = the per-animation default      |
| Track            | the element's fill colour                 | The empty part of the meter                            |
| Filled portion   | the element's stroke (accent) colour      | The part sized to the percentage                       |
| Percentage label | the centred `{pct}%` text                 | Replaces the editable element label                    |

Banned synonyms: "progress value" (say percentage), "loader", "gauge", "meter animation" (say
fill animation).

## Behaviour and state

### Create

1. A palette tap or draw-to-size calls `createShape(kind, x, y)`.
2. Both kinds seed `progress: 50` and `progressAnim: 'fill'`; the ring also seeds
   `aspectLocked: true`.
3. Default size from `SHAPE_DEFAULT_SIZE`: bar 220 × 44, ring 130 × 130.

## Interfaces and contracts

```ts
export type ProgressAnim = 'fill' | 'pulse' | 'stripes';
export const PROGRESS_ANIMS: readonly ProgressAnim[] = ['fill', 'pulse', 'stripes'];
export const PROGRESS_LOOPING_ANIMS: readonly ProgressAnim[] = ['pulse', 'stripes'];
export function isProgressShape(kind: ShapeKind): boolean;
export function clampPercent(value: number): number; // Math.round, clamp to [0, 100]
export function animLoops<T>(
  anim: T | null | undefined,
  repeat: boolean | undefined,
  loopingAnims: readonly T[],
): boolean;
// ShapeElement
progress?: number;
progressAnim?: ProgressAnim;
progressAnimSpeed?: AnimationSpeed;
progressAnimRepeat?: boolean;
// apps/live
```

Validation: `validate.ts` accepts `'progress-bar'` / `'progress-ring'` in `SHAPE_KINDS` and does not
check the four fields [GE5]. The renderer absorbs bad values: a non-finite or out-of-range
`progress` clamps (`D98`), an unknown `progressAnim` gets no class and renders static.

## Data and persistence

| Field                | Class     | Default when absent                  |
| -------------------- | --------- | ------------------------------------ |
| `progress`           | persisted | 50                                   |
| `progressAnim`       | persisted | static (seeded `'fill'` on create)   |
| `progressAnimSpeed`  | persisted | `DEFAULT_ANIMATION_SPEED` (`'slow'`) |
| `progressAnimRepeat` | persisted | `animLoops` default per animation    |
| mask id, CSS vars    | derived   | recomputed every render              |

No migration: every field is optional and read with a default.

## Errors and edge cases

| #   | Case                                   | Handling                                                             |
| --- | -------------------------------------- | -------------------------------------------------------------------- |
| E1  | `progress` absent                      | 50                                                                   |
| E2  | `progress` below 0, above 100, decimal | `clampPercent` rounds and clamps                                     |
| E3  | `progress` is 0                        | Bar fill width 0; export omits the fill rect and the ring arc        |
| E4  | Unknown `progressAnim`                 | No class; static fill                                                |
| E5  | Ring resized non-square                | `aspectLocked` keeps it square; the `viewBox` letterboxes            |
| E7  | Marker set via API on a progress shape | Not drawn (`isSelfDrawingShape`)                                     |
| E8  | `fillColor` absent, light paper        | Track `#e2e8f0` on the canvas and in the export                      |
| E9  | `fillColor` absent, dark paper         | Track `defaultFillColor(el, 'dark')` on the canvas and in the export |

## Security and trust

The four fields arrive through the api like any element field. A hostile value reaches only a
number clamp, a class-name lookup that falls through, and CSS custom properties built from
`ANIMATION_SPEED_FACTOR`, so no string from the element is interpolated into markup or CSS
[GE5].

## Performance and limits

One `div` pair or two to three SVG circles per element; no measurement, no effect. The animation
is CSS only and compositor-friendly (`transform`, `opacity`, `stroke-dashoffset`,
`background-position`).

## Presentation and UX

- Colours: fill colour is the track, stroke colour the filled portion, text colour the label.
- The label reads `{pct}%`; there is no empty, loading or error state.

## Testing

| Rule                                              | Test                                                                                                       | File                                             |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `isProgressShape` is exactly the two kinds        | progress covers both the bar and the ring                                                                  | `packages/design/src/data-shapes.test.ts`        |
| Self-drawing: no editable label                   | is false for the self-drawing data shapes                                                                  | `packages/design/src/element-has-text.test.ts`   |
| No Border controls                                | offers no border controls for any shape that draws its own body                                            | `packages/design/src/border.test.ts`             |
| Export draws the body, rasterised in PNG          | draws more than a box and a label for each of them; rasterises every kind whose body the SVG emitter draws | `packages/design/src/export-consistency.test.ts` |
| Export on dark paper paints no light track        | paints no element kind on a light base unless the element stores that fill                                 | `packages/design/src/svg-render-surface.test.ts` |
| Track follows the paper; label AA on both parts   | `progressTrackColour`, `progressLabelInks`, `svgProgressBar label` cases                                   | `packages/design/src/progress-colours.test.ts`   |
| Fill colour supported                             | stays on for the shapes that do paint one                                                                  | `packages/design/src/colors.test.ts`             |
| Seeds `progress: 50`, `progressAnim: 'fill'`      | none [GE11]                                                                                                |                                                  |
| `clampPercent` rounds and clamps                  | none [GE11]                                                                                                |                                                  |
| Fill once, pulse / stripes loop, repeat overrides | none (`animLoops`) [GE11]                                                                                  |                                                  |
| Ring starts at twelve and sweeps clockwise        | none [GE11]                                                                                                |                                                  |
| Reduced motion freezes the fill                   | none [GE11]                                                                                                |                                                  |

## Constants and configuration

| Name                      | Value                                 | Provenance / safe range                               |
| ------------------------- | ------------------------------------- | ----------------------------------------------------- |
| `PROGRESS_ANIMS`          | `['fill', 'pulse', 'stripes']`        | Spec; closed set                                      |
| `PROGRESS_LOOPING_ANIMS`  | `['pulse', 'stripes']`                | Spec: continuous by nature                            |
| `ANIMATION_SPEED_FACTOR`  | slowest 4, slow 2, normal 1, fast 0.5 | Shared with every element animation                   |
| `DEFAULT_ANIMATION_SPEED` | `'slow'`                              | Canvas and palette spec                               |
| `SHAPE_DEFAULT_SIZE`      | bar 220 × 44, ring 130 × 130          | Spec                                                  |
| Default percentage        | 50                                    | Spec; inline literal in view, export and setter       |
| Ring `STROKE`             | 13 (of a 100 viewBox)                 | Inline in `ProgressView` and `svgProgressRing` [GE13] |
| `PROGRESS_TRACK_DEFAULT`  | `#e2e8f0` (slate-200)                 | `progress-colours.ts`; canvas and export share it     |
| `PROGRESS_LABEL_PX`       | 14 px, weight 600; the ring's floor   | `model-core/progress-label`; canvas and export        |
| Ring label share, ceiling | 0.2 of the diameter, 64 px            | `progressRingLabelPx`; canvas and export              |
