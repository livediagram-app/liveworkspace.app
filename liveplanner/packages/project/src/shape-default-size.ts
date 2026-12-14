// The default box of every shape kind: the size a shape is born at (createShape in ./shape-factory) and the
// proportion "reset to default aspect ratio" restores. A plain table with no runtime imports, so any module
// may read it at init time; only a TYPE comes from './index', erased at build. Re-exported from
// ./shape-factory.
import type { ShapeKind } from './index';

// Default size per shape kind. Uniform 120 for square / circle / diamond,
// natural aspect ratios for the flowchart-vocabulary shapes (cylinder
// taller than wide, parallelogram + hexagon + project wider than tall).
// Exported so the editor can offer "reset to default aspect ratio": the
// width:height proportion here is each shape's canonical look.
export const SHAPE_DEFAULT_SIZE: Record<ShapeKind, { width: number; height: number }> = {
  square: { width: 120, height: 120 },
  circle: { width: 120, height: 120 },
  diamond: { width: 120, height: 120 },
  cylinder: { width: 100, height: 140 },
  parallelogram: { width: 160, height: 100 },
  hexagon: { width: 140, height: 120 },
  document: { width: 140, height: 110 },
  // Comment panel (docs/specs/012-collaboration/comment-pin.md "The look"): a card sized for a short
  // conversation (three or four bubbles) above the composer. It reflows, so a
  // resize makes room for more of the thread.
  'comment-pin': { width: 300, height: 320 },
  // Action panel (docs/specs/012-collaboration/action-panel.md): sized for a few actions above the Add
  // Action bar. It reflows, so a resize makes room for more actions.
  'action-card': { width: 300, height: 300 },
  // Stadium / pill: the conventional flowchart "Start / End" terminator
  // shape. Wider than tall by default; the CSS `border-radius: 9999px`
  // render path means the ends stay perfectly semicircular at any
  // aspect ratio the user resizes to.
  stadium: { width: 160, height: 64 },
  // Actor (UML stickman): line-art figure with its label below. Taller
  // than wide and aspect-locked on create so the figure never distorts.
  // Default size hugs the figure tightly: earlier 90×150 left a 38-
  // unit band below the legs which read as wasted padding under bare
  // (unlabelled) stickmen. 90×130 keeps room for a short label
  // (y 112..130) without dominating the box.
  actor: { width: 90, height: 130 },
  'final-state': { width: 32, height: 32 },
  // Cloud: a container shape (networking / architecture). Stretches to
  // fit its label like the other flowchart shapes.
  cloud: { width: 180, height: 140 },
  triangle: { width: 130, height: 120 },
  trapezoid: { width: 160, height: 110 },
  star: { width: 130, height: 130 },
  // Speech bubble: wider than tall, with room for the tail beneath the body.
  'speech-bubble': { width: 180, height: 130 },
  // Frame / section: a large container drawn around content, so it starts
  // big. Transparent by default (see defaultFillColor) with a top-left label.
  frame: { width: 360, height: 260 },
  // UI device frames. Sized to evoke each device's natural aspect
  // ratio at a glance: browser + monitor land on a 4:3-ish landscape
  // (with the monitor a touch taller to leave room for its stand);
  // laptop is wider with a flatter total profile (screen + keyboard
  // base stacked); phone + tablet are portrait at typical phone /
  // tablet ratios.
  browser: { width: 240, height: 160 },
  monitor: { width: 220, height: 170 },
  laptop: { width: 240, height: 150 },
  phone: { width: 90, height: 170 },
  tablet: { width: 140, height: 180 },
  // Foldable, unfolded: the two panels side by side make a nearly square
  // inner screen, a little wider than it is tall, which is what separates it
  // at a glance from the portrait phone and tablet above.
  foldable: { width: 190, height: 170 },
  // Smartwatch: a square-ish face with bands above + below, so portrait.
  smartwatch: { width: 110, height: 150 },
  // Curated glyph. Square + aspect-locked on create (set in createShape) so
  // the line art never distorts; the label sits below. Sized generously so a
  // two-line caption (e.g. "Durable Objects") clears the glyph rather than
  // crowding it.
  icon: { width: 120, height: 120 },
  // A sticker's default is square, which is right for the emoji half; the
  // creation path widens it for a word badge off STICKER_ASPECT, since the
  // default table is per-kind and a badge and an emoji are one kind.
  sticker: { width: 104, height: 104 },
  // Plan board (docs/specs/026-plan/blueprints/DEFAULTS.md D5): room for five 220px columns and a
  // header; made Blank (no columns yet), so it starts at the empty board's height (planBoardHeightFor).
  // A literal, not PLAN_BOARD_EMPTY_HEIGHT_PX: this table is read while the module graph is still loading,
  // where the imported constant can be uninitialised; plan-shapes.test.ts keeps the two equal.
  // A Plan card is one card face at a board column's width.
  'plan-board': { width: 1120, height: 880 },
  'plan-card': { width: 240, height: 120 },
  // A plan view's own size comes from its view (planViewSize); this is a visualisation's.
  'plan-view': { width: 720, height: 400 },
  // A Sheet (docs/specs/029-sheets/sheet.md "Placing a sheet"): about nine columns by eighteen rows.
  'plan-sheet': { width: 960, height: 560 },
  // Charts default their legend BELOW the plot (docs/specs/009-elements/pie-chart.md), so the starting box
  // is squarer than it was when the legend took a side strip: the width goes to
  // the plot and the extra height carries the legend band.
  'pie-chart': { width: 260, height: 220 },
  'bar-chart': { width: 260, height: 220 },
  // Line chart: a touch wider for the x-axis labels.
  'line-chart': { width: 300, height: 240 },
  // Session button (docs/specs/012-collaboration/session-button.md): a square-ish tile, sized for an icon ABOVE its
  // label: the shape a toolbar button has.
  'session-button': { width: 104, height: 96 },
  // Picker (docs/specs/012-collaboration/picker.md): a card wide enough for a name at a readable size.
  picker: { width: 220, height: 132 },
};
