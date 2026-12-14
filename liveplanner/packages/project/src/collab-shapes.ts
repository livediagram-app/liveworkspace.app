// The collaboration family's face predicates: which kinds draw their own face in place of the plain label, and
// what that means for the inline label editor, text alignment and markers. The temperature check and the decision
// record are kinds Plan has no (docs/specs/009-elements/retired-kinds.md).
//
// A LEAF module (types only) for the same reason data-shapes.ts is one:
// factories.ts reads these at module-init time, and importing them from
// './index' would put a runtime read inside the index ⇄ factories cycle.
// Everything here is re-exported from './index'.

import type { ShapeKind } from './index';
import { isSelfDrawingShape } from '@liveworkspace/element-model/data-shapes';

// --- The family ------------------------------------------------------------

// Kinds whose resting face draws its own layout and shows the label as a
// plain title (the session tools, the comment and action panels): the editor's ElementFaceRouter hands them
// the label string, never the aligned label node, so text alignment has
// nothing to move on them. Kept here, beside the kind predicates, so the
// router's list and the text-align gate below can't drift apart.
export function hasOwnFace(kind: ShapeKind): boolean {
  return (
    kind === 'session-button' ||
    kind === 'picker' ||
    kind === 'comment-pin' ||
    kind === 'action-card'
  );
}

// Whether double-click, Space or typing opens the inline label editor on this
// kind. Not on a self-drawing kind (it has no label).
export function opensInlineLabelEditor(kind: ShapeKind): boolean {
  return !isSelfDrawingShape(kind);
}

// Whether text alignment does anything on this kind: not a self-drawing kind
// (no label at all) and not one with its own face (the label is a fixed
// title). An icon keeps it: its alignment places the caption above, below or
// beside the glyph, and the glyph moves to make room
// (docs/specs/010-palette/technology-icons.md "caption's alignment"); left out, an
// icon's caption could never be moved. The one gate for both the context menu
// and the quick style panel.
export function supportsTextAlign(kind: ShapeKind): boolean {
  return !isSelfDrawingShape(kind) && !hasOwnFace(kind);
}

// Whether shape markers (docs/specs/009-elements/shape-markers.md) do anything on this kind: a marker
// decorates the label, so not on a self-drawing kind (no label) and not on one
// with its own face (the label is a fixed title the face draws, and a marker
// never shows on it). The one gate for the single-element and multi-selection
// menus.
export function supportsMarkers(kind: ShapeKind): boolean {
  return !isSelfDrawingShape(kind) && !hasOwnFace(kind);
}
