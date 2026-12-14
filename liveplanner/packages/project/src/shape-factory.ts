// How a shape of kind K is born: the factory that turns a kind into a
// ShapeElement with that kind's own starting content, at its default size
// (./shape-default-size). Lifted out of ./factories, which had reached 719 lines holding this
// alongside the factories for every OTHER element type; those stayed behind.
//
// Runtime constants come from the LEAF modules ('./data-shapes',
// './behaviour-config', './collab-shapes'), NOT from './index':
// a runtime read through the index cycle at module init TDZ-crashes plain-Node ESM consumers. Only TYPES
// come from './index', and those are erased at build.
import { presetSetup } from '@liveplanner/items';
import {
  DEFAULT_PICKER_SOURCE,
  DEFAULT_SESSION_TOOL,
  DEFAULT_TIMER_MINUTES,
} from './behaviour-config';
import {
  LINE_DEFAULT_CATEGORIES,
  LINE_DEFAULT_SERIES,
  PIE_DEFAULT_SLICES,
} from '@liveworkspace/element-model/data-shapes';
import type { ShapeElement, ShapeKind } from './index';
import { SHAPE_DEFAULT_SIZE } from './shape-default-size';

// The default size table lives in ./shape-default-size; re-exported so callers' imports stay as they were.
export { SHAPE_DEFAULT_SIZE } from './shape-default-size';

// New boxed elements default to Medium text size per spec 09 ("Text size").
export function createShape(kind: ShapeKind, x: number, y: number): ShapeElement {
  const { width, height } = SHAPE_DEFAULT_SIZE[kind];
  const base: ShapeElement = {
    id: crypto.randomUUID(),
    type: 'shape',
    shape: kind,
    x,
    y,
    width,
    height,
    textSize: 'md',
  };
  // Session button (docs/specs/012-collaboration/session-button.md): looks like a button, with a default
  // five-minute timer so a fresh one already does something.
  if (kind === 'session-button') {
    return {
      ...base,
      session: { tool: DEFAULT_SESSION_TOOL, minutes: DEFAULT_TIMER_MINUTES },
      // A button has to look pressable BEFORE anyone styles it, so it ships with a real UI button's lift off the
      // canvas (docs/specs/008-canvas/element-shadows.md). The skin is NOT stored: it is the kind's default per
      // surface (behaviourSkin in colors.ts), so an unstyled button follows light / dark and the tab theme.
      shadow: { offsetX: 0, offsetY: 2, blur: 6, opacity: 0.24 },
      borderRadius: 'lg',
      textSize: 'sm',
      textBold: true,
    };
  }
  // Picker (docs/specs/012-collaboration/picker.md): a plain card — the result is the content, so it gets
  // the room by default rather than a written list.
  if (kind === 'picker') {
    return {
      ...base,
      pickerSource: DEFAULT_PICKER_SOURCE,
      shadow: { offsetX: 0, offsetY: 2, blur: 6, opacity: 0.2 },
      borderRadius: 'lg',
      textSize: 'sm',
    };
  }
  if (kind === 'comment-pin') {
    return {
      ...base,
      // No label: the panel's content IS the thread, and a caption above it
      // would be a title for a conversation nobody has had yet.
      label: '',
    };
  }
  if (kind === 'action-card') {
    return {
      ...base,
      // No label: the Assign Action dialog prefills the action's NAME from the
      // element's label (docs/specs/012-collaboration/assigned-actions.md §2), so a default caption here would become
      // every new action's name.
      label: '',
    };
  }
  // The actor is a figure with its label beneath the legs, not text
  // inside a box. Lock the aspect ratio so resizing never warps the
  // stickman, and default the label to the bottom band.
  if (kind === 'actor') {
    return { ...base, aspectLocked: true, textAlignY: 'bottom' };
  }
  // Icons: aspect-locked so the glyph never warps, label sits beneath
  // the glyph (the icon fills the box, text below reads as a caption).
  if (kind === 'icon') {
    return { ...base, aspectLocked: true, textAlignY: 'bottom' };
  }
  // Stickers (docs/specs/010-palette/stickers.md): aspect-locked, because the plate + its content are
  // one drawn object and stretching it is never what anyone wants. No label
  // at all — a sticker says what it says in its own art, and the caption band
  // an icon carries would undo the die-cut look.
  if (kind === 'sticker') {
    return { ...base, aspectLocked: true };
  }
  // Frame: a container drawn around other elements. Its label sits in the
  // top-right (like a section title) rather than centred, and the body is
  // transparent by default (defaultFillColor) so content shows through.
  if (kind === 'frame') {
    // Frames start with a "Frame" section title in the top-right, padded in
    // off the border so it doesn't touch the outline, so they read as a
    // labelled container the moment they're dropped.
    return { ...base, label: 'Frame', textAlignY: 'top', textAlignX: 'right', padding: 'lg' };
  }
  // Pie + bar charts: start with three sample data points; edit from the menu.
  // See docs/specs/009-elements/pie-chart.md.
  if (kind === 'pie-chart' || kind === 'bar-chart') {
    return { ...base, pieSlices: PIE_DEFAULT_SLICES.map((s) => ({ ...s })) };
  }
  // Line chart: shared categories + a couple of sample series (CSV-importable).
  if (kind === 'line-chart') {
    return {
      ...base,
      lineCategories: [...LINE_DEFAULT_CATEGORIES],
      lineSeries: LINE_DEFAULT_SERIES.map((s) => ({ ...s, values: [...s.values] })),
    };
  }
  // Plan board: the blank preset's set-up; a palette tile or template swaps in its own
  // (docs/specs/026-plan/plan-mode.md). Plan card: its caller names the item.
  if (kind === 'plan-board') return { ...base, planBoard: presetSetup('blank') };
  if (kind === 'plan-card') return { ...base, planCard: { itemId: '' } };
  // Plan view: Cards by Field unless its caller names the view.
  if (kind === 'plan-view') return { ...base, planView: { view: 'workload' } };
  // Sheet: its caller makes the sheet in the store and names it.
  if (kind === 'plan-sheet') return { ...base, planSheet: { sheetId: '' } };
  return base;
}
