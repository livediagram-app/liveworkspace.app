import { DRAWN_GEOMETRY_KINDS } from '@liveworkspace/element-model/shape-geometry';
// The shape vocabulary: every kind a shape element can be, from the basic
// geometry through the device frames, the collaboration marks and the Plan
// kinds. The diagram kinds Plan has no (mind maps, sequence diagrams, cards,
// concept graphics and the rest) are no member: ./retired-kinds drops a stored
// one on load (docs/specs/009-elements/retired-kinds.md).
//
// Split out of index.ts the same way element-types.ts and arrow-types.ts were,
// and it is the easiest of the three to justify: one union, ~100 members, and
// it references nothing else in the package and nothing else references it by
// anything other than name. A closed vocabulary that only ever grows is
// exactly the kind of thing that should not sit in the middle of the file
// holding the package's public surface.
//
// Pure types; re-exported through index.ts so the public
// `@liveplanner/project` surface is unchanged.

export type ShapeKind =
  | 'square'
  | 'circle'
  | 'diamond'
  | 'cylinder'
  | 'parallelogram'
  | 'hexagon'
  | 'document'
  // Session button (docs/specs/012-collaboration/session-button.md): pressing it starts a session tool for the room
  // — a timer, a stopwatch or a dot vote. Which one lives in `session`.
  | 'session-button'
  // Picker (docs/specs/012-collaboration/picker.md): press it to choose a person or an option at random.
  | 'picker'
  // Comment pin (docs/specs/012-collaboration/comment-pin.md): a standalone marker whose whole job is to carry a
  // comment thread. Every element can already hold one; this one exists ONLY
  // to hold one, so a remark can be pinned to a spot on the canvas rather than
  // to whichever shape happens to be nearest.
  | 'comment-pin'
  // Action panel (docs/specs/012-collaboration/action-panel.md): the Comment panel's sibling for assigned
  // actions. A card whose whole job is to carry ONE `action` (docs/specs/012-collaboration/assigned-actions.md) and
  // show it on the canvas, so a follow-up can live where the room can read it.
  | 'action-card'
  | 'stadium'
  | 'actor'
  // UML final state (docs/specs/008-canvas/canvas-and-palette.md "UML"): a ring around a solid dot, one element, so the
  // bullseye moves, pins and lints as one stop.
  | 'final-state'
  | 'cloud'
  | 'triangle'
  | 'trapezoid'
  | 'star'
  // Speech bubble / callout: a rounded body with a tail at the bottom-left.
  | 'speech-bubble'
  // Frame / section: a transparent outlined container with its label in the
  // top-left, drawn around a cluster of elements. See docs/specs/008-canvas/canvas-and-palette.md.
  | 'frame'
  // UI device frames (wireframing). See docs/specs/008-canvas/canvas-and-palette.md "Devices" accordion.
  | 'browser'
  | 'monitor'
  | 'laptop'
  | 'phone'
  | 'tablet'
  // A book-style foldable phone, shown OPEN on its inner screen: a
  // near-square panel with the hinge crease down the middle. Folded it is
  // just `phone`, so only the unfolded state earns its own frame.
  | 'foldable'
  | 'smartwatch'
  // Pie + bar charts (docs/specs/009-elements/pie-chart.md): data charts sized by value. Share `pieSlices` /
  // `pieAnim` / `chartLegend` (below). The "Data" component family.
  | 'pie-chart'
  | 'bar-chart'
  // Line chart (docs/specs/009-elements/pie-chart.md): a 2-D chart with `lineCategories` + `lineSeries`
  // (CSV-importable). Shares `pieAnim` / `chartLegend`.
  | 'line-chart'
  // Curated single-colour glyph from the icon catalogue. Which glyph
  // is carried by `iconId` (a registry key resolved in the editor app's
  // icon catalogue, NOT a closed enum here, so adding icons is a
  // one-file change with no model migration). Tinted by `strokeColor`
  // like a line drawing; keeps aspect ratio when resized. See docs/specs/008-canvas/canvas-and-palette.md
  // "Icons" accordion.
  | 'icon'
  // Sticker (docs/specs/010-palette/stickers.md): a die-cut colour sticker you slap on the canvas — a
  // colour emoji, or a word badge like APPROVED / BLOCKED. Which one is
  // carried by `stickerId` (a catalogue key, not a closed enum here, same as
  // `iconId`). Deliberately NOT an icon: it paints its own plate + shadow,
  // is never tinted by the theme, carries no caption, and never folds into
  // another shape as an inline glyph.
  | 'sticker'
  // Plan board (docs/specs/026-plan/plan-board.md): columns of cards drawn from the project's item
  // store. Carries its set-up in `planBoard` (below); the cards are items, not elements.
  | 'plan-board'
  // Plan card (docs/specs/026-plan/plan-board.md "The Plan card"): one item placed on the canvas,
  // named by `planCard.itemId`.
  | 'plan-card'
  // Plan view (docs/specs/026-plan/plan-views.md): a metric or a visualisation of every card,
  // named by `planView.view`.
  | 'plan-view'
  // Sheet (docs/specs/029-sheets/sheet.md): a spreadsheet tab framing one sheet of the project's sheet
  // store, named by `planSheet.sheetId`.
  | 'plan-sheet';

// The kinds the shared geometry table draws (@liveworkspace/element-model/shape-geometry): this product holds every
// one.
export const SHAPE_GEOMETRY_KINDS = DRAWN_GEOMETRY_KINDS as readonly ShapeKind[];
