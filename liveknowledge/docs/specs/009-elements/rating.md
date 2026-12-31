# Rating

A **Rating** element is a row of five stars showing a 1–5 score, with an optional star-specific animation, the same
shape of feature as the progress elements ([Progress elements](progress.md)).

**In liveknowledge** (Work Tracker 1596): the rating is not offered. The palette holds four categories (Shapes, Write,
Concepts, Icons; [Palette top-level categories](../010-palette/palette-top-level-categories.md)) and none carries it.
One still draws and edits as this spec says when it arrives in a livedocuments JSON import.

## Behaviour

- Drops as five stars, **three filled** by default, in an amber accent.
- A **Rating** context-menu category (in the menu's Tools flyout) carries a **star picker**: click a star to set
  the score (1–5).
- The **Rating** section of the menu's **Animation** row carries the star-specific animations (None / Pop / Twinkle /
  Pulse / Rock), with a **Speed** row + **Repeat** toggle once one is picked.
  Pop / Rock play once (an entrance); Twinkle / Pulse loop by default.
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
  `@liveknowledge/document` (`../packages/element-model/src/data-shapes.ts`).
- Rendered by `RatingView` (`../packages/document-editor/src/components/canvas/RatingView.tsx`): five star
  SVGs sized to the box, filled up to the score; the filled stars carry the
  `lvd-rating-*` animation (CSS in `apps/editor/app/canvas-motion.css`, reduced-motion-safe) with
  speed / iteration from inline custom properties and a per-star stagger for
  pop / twinkle. `element-variant.ts` gives it a borderless wrapper.
- Setters in `useChartSetters.ts`, exposed through `useElementStyle.ts` (`setRatingSelected` +
  `setRatingAnim*Selected`), mirror the progress setters, gated to rating shapes.
- Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)): `track('Element', 'Added', 'Rating')` on create,
  `track('Element', 'Changed', 'Rating' | 'RatingAnim')` on edits.

Follows the composite-component pattern established by the timeline rail
([Timeline rail](timeline-rail.md)): a dedicated `ShapeKind` + small `ShapeElement` fields + a bespoke
`*View` + a borderless variant + a context-menu category.
