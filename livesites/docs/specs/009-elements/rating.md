# Rating

A **Rating** element is a row of five stars showing a 1–5 score. Drag it in from
the palette (Data category, by the progress elements), set the score, and optionally
give it a star-specific animation, the same shape of feature as the progress
elements ([Progress elements](progress.md)).

## Behaviour

- Drops as five stars, **three filled** by default, in an amber accent.
- It's a normal boxed element otherwise (move / resize / rotate / select /
  lock / theme-colour). Its accent (stroke colour) tints the filled
  stars; the wrapper draws no box border.

## Model

Rating is a `ShapeKind` `'rating'` (like the progress elements), not a new
top-level type, so it inherits boxed-element behaviour with no new
render/copy/export branches.

- `ShapeElement.rating?` (0..`RATING_MAX` = 5), `ratingAnim?` (`RatingAnim`),
  `ratingAnimSpeed?`, `ratingAnimRepeat?`. The `RatingAnim` union +
  `RATING_ANIMS` + `clampRating()` + `isRatingShape()` live in
  `@livesites/design` (`../packages/element-model/src/data-shapes.ts`).
- Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)): `track('Element', 'Added', 'Rating')` on create,
  `track('Element', 'Changed', 'Rating' | 'RatingAnim')` on edits.

Follows the composite-component pattern established by the timeline rail
([Timeline rail](timeline-rail.md)): a dedicated `ShapeKind` + small `ShapeElement` fields + a bespoke
`*View` + a borderless variant + a context-menu category.
