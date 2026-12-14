# Elements blueprint defaults

One row per default applied where a spec is silent or qualitative.

| #    | Blueprint       | Spec silence                              | Default applied                                                                                                                           |
| ---- | --------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| D76  | rich-text-notes | Whitespace around a note                  | `canonicalNote` trims on the runs (`trimRuns`); empty after trim = no note                                                                |
| D77  | rich-text-notes | Clicking outside the popover              | Commits (editable) and closes; read-only just closes                                                                                      |
| D78  | rich-text-notes | Paste                                     | `text/plain` only, inserted at the caret                                                                                                  |
| D79  | rich-text-notes | Caret on open                             | Editor focused, caret at the end, runs painted                                                                                            |
| D80  | rich-text-notes | Note size of heading 3                    | 13.5px / 600                                                                                                                              |
| D81  | rich-text-notes | How a link looks                          | `var(--note-link-color)` (brand-700, dark brand-200), underlined                                                                          |
| D82  | rich-text-notes | Refused address                           | Field `aria-invalid` with a rose border; nothing stored                                                                                   |
| D83  | rich-text-notes | Delete note with nothing to delete        | Disabled while no stored note and no typed text                                                                                           |
| D84  | rich-text-notes | Label heading sizes                       | `1.7em`/700, `1.35em`/700, `1.15em`/600, line-height 1.25                                                                                 |
| D85  | rich-text-notes | Heading and list both set (legacy)        | `blockTypeOf` reports the list                                                                                                            |
| D86  | rich-text-notes | Menu dismissal                            | Closes on option click and on outside `pointerdown` (capture)                                                                             |
| D87  | annotations     | Hover preview placement and size          | Above the marker, below when `rect.top - 10 < 120`; max 280px wide, 15rem tall, clipped                                                   |
| D88  | annotations     | Export look                               | Ellipse with fill + stroke, no glyph, no note                                                                                             |
| D89  | annotations     | Default colours                           | Light fill `#e0f2fe`, stroke `#0ea5e9`; dark fill `DARK_INK.annotationFill` `#1c2533`, stroke `DARK_INK.stroke` `#64748b`; padding `none` |
| D90  | annotations     | Quick-connect                             | No plus on an annotation                                                                                                                  |
| D101 | data-charts     | A chart with no data                      | Empty `pieSlices` (or line arrays) render the sample data                                                                                 |
| D102 | data-charts     | Minimum rows in the menu / dialog editors | Remove is disabled at one row (slices, categories, series)                                                                                |
| D104 | shape-markers   | Accessible meaning of a marker            | Glyph `aria-hidden`; circles differ by colour only                                                                                        |
| D106 | data-charts     | Readout copy                              | `label: value` (blank label shows an em dash glyph); line `category · series: value`                                                      |
| D107 | data-charts     | Key strip when too small                  | Not rendered below 48 px wide (side) or 18 px tall (band)                                                                                 |
