# Element animations blueprint

Derived from [Element animations](../element-animations.md). Defaults applied where the spec is silent are rows
EA1 onwards in [DEFAULTS.md](DEFAULTS.md).

## Domain and naming

| Spec term                | Identifier                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------- |
| animation set            | `AnimationSetId` = `'shape' \| 'sticky' \| 'drawing' \| 'media' \| 'table' \| 'text'`   |
| body set                 | `BodyAnimationSet` = `Exclude<AnimationSetId, 'text'>`                                  |
| the set of an element    | `bodyAnimationSetOf(el): BodyAnimationSet \| undefined`                                 |
| carries words            | `carriesWords(el): boolean`                                                             |
| a category acts on it    | `inAnimationSet(set, el): boolean`                                                      |
| Shape set values         | `ShapeAnimation`, `SHAPE_ANIMATIONS`                                                    |
| Shape motions            | `SHAPE_MOTIONS` (Blink, Heartbeat, Breathe, Bounce, Wobble, Shake, Jelly, Float, Swing) |
| takes the motions        | `takesShapeMotions(el): boolean`                                                        |
| the section of a value   | `animationSectionOf(el, value): BodyAnimationSet \| undefined`                          |
| Sticky set values        | `StickyAnimation`, `STICKY_ANIMATIONS`                                                  |
| Drawing set values       | `DrawingAnimation`, `DRAWING_ANIMATIONS`                                                |
| Media set values         | `MediaAnimation`, `MEDIA_ANIMATIONS`                                                    |
| Table set values         | `TableAnimation`, `TABLE_ANIMATIONS`                                                    |
| Text set values          | `TextAnimation`, `TEXT_ANIMATIONS`, `isTextAnimation`                                   |
| a set's offered values   | `ANIMATION_SET_VALUES: Record<AnimationSetId, readonly string[]>`, `isAnimationInSet`   |
| reveal                   | `isRevealAnimation(set, value)`                                                         |
| a value kept from before | `keptAnimation(set, value)`: the value when the set does not offer it, else undefined   |
| the body value union     | `ElementAnimation` = the union of the five body sets' values                            |
| section name             | `ANIMATION_SET_NAME[set]`: `'Shape'`, … `'Text'`; the parent row is `Animation`         |
| tile label               | `animationLabel(value)`: `Ken Burns` for `kenburns`, else the capitalised value         |
| telemetry type           | `ANIMATION_SET_TELEMETRY_TYPE[set]`                                                     |

`ElementAnimation` keeps its name: it is the type of the stored `animation` field. `ELEMENT_ANIMATIONS` became
`SHAPE_ANIMATIONS` (its values were exactly the Shape set).

## Modules

| Module                                         | Holds                                                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `../packages/model-core/src/animation-sets.ts` | the six catalogues, reveals, titles, labels, telemetry types, kept values; a leaf                                                          |
| `../packages/model-core/src/animation.ts`      | speed, `animLoops`, icon and progress sets; re-exports `animation-sets`                                                                    |
| `packages/design/src/animation-membership.ts`  | `bodyAnimationSetOf`, `takesShapeMotions`, `shapeAnimationsFor`, `animationSectionOf`, `carriesWords`, `inAnimationSet`, `animationSetsOf` |
| `apps/live/app/motion-<set>.css`               | each set's keyframes (`shape`, `text`, `sticky`, `drawing`, `media`, `table`)                                                              |

`canvas-motion.css` keeps arrow, icon, progress, rating and chart animations and the legacy text-native and
sticker classes a kept Shape value still draws.

## Membership

`bodyAnimationSetOf(el)`:

| Element                                            | Set                  |
| -------------------------------------------------- | -------------------- |
| `sticky`                                           | `sticky`             |
| `freehand`, `path`                                 | `drawing`            |
| `image`, `video`                                   | `media`              |
| `table`                                            | `table`              |
| `text`                                             | undefined            |
| `shape` that is an icon, chart, progress or rating | undefined (own sets) |
| `shape` that is a concept graphic (words: Text)    | undefined (own sets) |
| any other `shape` (stickers too), `link-card`      | `shape`              |

`takesShapeMotions(el)` is true for `sticky`, `freehand`, `path`, `image`, `video`, `table`, and a `shape` with a set
of its own (`hasOwnShapeSet` or `hasOwnBodySet`) other than `icon`. `inAnimationSet('shape', el)` is
`bodyAnimationSetOf(el) === 'shape' || takesShapeMotions(el)`, and `animationSetsOf` adds `shape` for such an element.
`shapeAnimationsFor(el)` is `SHAPE_ANIMATIONS` for a Shape member,
`SHAPE_MOTIONS` for an element that takes the motions, else `[]`.

`animationSectionOf(el, value)` is `shape` when the element takes the motions and the value is a motion, or when it
has no body set and no `hasOwnBodySet` (a chart's older Shape value, shown as the Shape section's kept tile); else
`bodyAnimationSetOf(el)`.

`carriesWords(el)`: `text`, `sticky` and `table` are true; a `shape` is true when `takesTypedLabel(el)`, not
`selfLabelled(el)`, not icon / chart / progress / rating, and not `sticker`, `badge` or `step`; everything else is false.

## Data and persistence

New optional fields on `ShapeElement`, `TextElement`, `StickyElement`, `TableElement`: `textAnimation?:
TextAnimation`, `textAnimationSpeed?: AnimationSpeed`, `textAnimationRepeat?: boolean` (Text plays once by default: stored only when true; `setRepeats(set, stored)` reads either default). They
are listed in `ELEMENT_FIELD_NAMES`, mapped to the format painter's `effects` group (`../packages/workbench/src/lib/format-config.ts`),
projected by `paintableBoxedFields` for a word-carrying source, and in the OpenAPI design (regenerated with
`node scripts/gen-openapi-schemas.mjs` in `apps/api`). Validation stays lenient.

## Behaviour and state

### Writing

Each write maps the selection and returns any element outside the set unchanged (the same reference):

- `withSetAnimation(el, set, v)` writes only a value `offers(set, el, v)` (`shapeAnimationsFor` for `shape`, the
  set's catalogue otherwise), and `null` clears `animation` only when `animationSectionOf(el, animation) === set`, so
  a Media None leaves a Bounce in place;

## Security and trust

The fields are cosmetic and closed-set; validation stays lenient. Stand-in glyphs come from a fixed alphabet and
live only in pseudo-element `content`, so a label can never inject markup.

## Testing

| Rule                                                             | Test                                               |
| ---------------------------------------------------------------- | -------------------------------------------------- |
| Membership, Shape motions, carries words, set order, kept values | `packages/design/src/animation-membership.test.ts` |
| New stylesheets kept out of the chrome motion budget             | `apps/live/motion-budget.test.ts`                  |

## Constants and configuration

| Constant         | Value           | Provenance                                  | Safe range |
| ---------------- | --------------- | ------------------------------------------- | ---------- |
| Reveal share     | 0.45            | reveal reads as a gesture, not a wait (EA2) | 0.3–0.6    |
| Hold end / faded | 0.86 / 0.93     | long enough to read; a short clear          | 0.7–0.95   |
| Boil             | 8 fps, 3 frames | classic hand-drawn boil (EA9)               | 6–12 fps   |
| Trace samples    | 96              | sub-pixel accurate on any outline           | 32–256     |

## Assets and external resources

No new assets.

## Defaults ledger

See [DEFAULTS.md](DEFAULTS.md).
