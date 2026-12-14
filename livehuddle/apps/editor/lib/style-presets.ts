// Pure element transforms for the one-click style presets (livediagram/docs/specs/010-palette/style-presets.md). Kept
// separate from both the commit setters (`hooks/useElementStyle.ts`) and the
// hover-preview hook (`hooks/useStylePreview.ts`) so the two share ONE
// definition of what each preset does to an element — the preview a user sees
// on hover is byte-for-byte the change a click commits.
//
// Colour presets also stamp the preset's stable id onto the shape's
// `colorPreset` so a later theme change can re-derive the variant (see
// `rederiveColorPresetForTheme` in lib/themes). Border presets carry no
// theme binding, so they only touch their own fields. A retired element
// (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements", the stored arrows, pen strokes,
// paths and annotations among them) keeps what it stored: every transform here leaves it as it is.

import {
  INK_PEN_COLOUR,
  isPenColourName,
  penColourHex,
  type PenColourName,
  clampShadow,
  isBoxed,
  isRetiredElement,
  supportsBorder,
  supportsShadow,
  type ElementShadow,
  type BorderStroke,
  type BorderStyle,
  type BoxedElement,
  type Element,
  type IconPosition,
  supportsRotation,
} from '@livehuddle/document';
import type { ShapeColorPreset } from './themes';

// A boxed element the style controls may write to: not a retired one. Every setter here leaves a retired element
// exactly as stored (docs/specs/002-project-scope/blueprints/element-engine.md): its placeholder draws the same
// whatever it holds.
export const isStyleable = (el: Element): el is BoxedElement =>
  isBoxed(el) && !isRetiredElement(el);
const styleable = isStyleable;

// Apply a theme-derived style preset to a shape: its colours (fill + stroke +
// text) AND its border weight / pattern together — a preset is one complete
// look (livediagram/docs/specs/010-palette/style-presets.md). Border RADIUS is deliberately untouched: it's a silhouette
// choice the user makes separately, and a preset clobbering it read as the
// preset breaking the shape. Records the preset id so theme changes can
// re-derive it.
export function applyColorPresetToEl(el: Element, p: ShapeColorPreset): Element {
  if (isRetiredElement(el)) return el;
  // A sticky takes the paper and the ink and nothing else: its edge against
  // the peel shadow IS its border, so a stroke here would draw a hairline box
  // around the note. Any hand-set one is cleared with the pick, which is what
  // "one complete look" means for a note.
  if (el.type === 'sticky')
    return { ...el, fillColor: p.fill, textColor: p.text, strokeColor: undefined };
  if (el.type !== 'shape') return el;
  return {
    ...el,
    fillColor: p.fill,
    strokeColor: p.stroke,
    textColor: p.text,
    strokeWidth: p.borderStroke,
    strokeStyle: p.borderStyle,
    colorPreset: p.id,
    // A preset is a whole look: it replaces any quick-swatch binding
    // (livediagram/docs/specs/008-canvas/quick-style-panel.md) along with the colours it bound.
    strokeSwatch: undefined,
    fillSwatch: undefined,
  };
}

// ── Granular single-field transforms ────────────────────────────────────
//
// The individual colour / border / rotation controls in the context menu hover-
// preview the same way the presets do (livediagram/docs/specs/010-palette/style-presets.md). These are the pure field
// setters behind that flow, shared by the commit setters (useElementStyle) and
// the preview hook (useStylePreview) so a hovered swatch shows byte-for-byte the
// change its click commits. Each MUST match the per-type rules in
// useElementStyle exactly.

// Hand-editing any colour breaks the element's preset binding (livediagram/docs/specs/010-palette/style-presets.md), so
// setting fill / stroke / text clears `colorPreset` on a shape: past that point the colours are the user's, and a
// theme change must preserve them rather than re-deriving a look they have
// already edited away from. Fill applies to shapes + stickies.
export function applyFillColorToEl(el: Element, color: string): Element {
  if (isRetiredElement(el)) return el;
  // Also drops the quick-swatch binding (livediagram/docs/specs/008-canvas/quick-style-panel.md): the slot no longer
  // describes the colour.
  if (el.type === 'shape')
    return { ...el, fillColor: color, colorPreset: undefined, fillSwatch: undefined };
  if (el.type === 'sticky') return { ...el, fillColor: color };
  return el;
}

// A colour row's choice on an element that stores stock colours by name (docs/specs/007-editor/
// editor-modes.md "One look"): a standard colour (Ink, Grey, Red ...) is stored as its name and
// drawn in its version for the canvas; any other colour replaces the name.
const lineColour = (color: string): { strokeColor?: string; penColour?: PenColourName } =>
  isPenColourName(color)
    ? { strokeColor: undefined, penColour: color }
    : { strokeColor: color, penColour: undefined };
const textColour = (color: string): { textColor?: string; penTextColour?: PenColourName } =>
  isPenColourName(color)
    ? { textColor: undefined, penTextColour: color }
    : { textColor: color, penTextColour: undefined };
// Where an element stores no name (a note's border), a standard colour lands as its
// light-paper hex; Ink, the canvas's own drawing colour, leaves it as it is.
const asHex = (color: string): string | null =>
  color === INK_PEN_COLOUR ? null : isPenColourName(color) ? penColourHex(color, 'light') : color;

export function applyStrokeColorToEl(el: Element, color: string): Element {
  if (isRetiredElement(el)) return el;
  if (el.type === 'shape')
    return { ...el, ...lineColour(color), colorPreset: undefined, strokeSwatch: undefined };
  const hex = asHex(color);
  if (hex === null) return el;
  if (el.type === 'sticky') return { ...el, strokeColor: hex };
  return el;
}

export function applyTextColorToEl(el: Element, color: string): Element {
  if (isRetiredElement(el)) return el;
  if (el.type === 'shape') return { ...el, ...textColour(color), colorPreset: undefined };
  // A hand-picked colour is no longer the quick-swatch slot it came from.
  if (el.type === 'text') return { ...el, ...textColour(color), textSwatch: undefined };
  if (el.type === 'sticky') return { ...el, ...textColour(color) };
  const hex = asHex(color);
  if (hex === null) return el;
  if (styleable(el)) return { ...el, textColor: hex };
  return el;
}

// Border weight / pattern apply to any border-bearing element; radius is shape-only.
export function applyBorderStrokeToEl(el: Element, value: BorderStroke): Element {
  if (isRetiredElement(el)) return el;
  return supportsBorder(el) ? { ...el, strokeWidth: value } : el;
}

export function applyBorderStyleToEl(el: Element, value: BorderStyle): Element {
  if (isRetiredElement(el)) return el;
  return supportsBorder(el) ? { ...el, strokeStyle: value } : el;
}

// Element drop shadow (docs/specs/008-canvas/element-shadows.md). `null` clears the field; values clamp to
// the slider limits so a preview / commit can never write an out-of-range
// shadow. Gated to the body-drawing boxed types (shape / sticky / image /
// link-card) via the shared supportsShadow predicate.
export function applyShadowToEl(el: Element, shadow: ElementShadow | null): Element {
  if (isRetiredElement(el)) return el;
  return supportsShadow(el) ? { ...el, shadow: shadow ? clampShadow(shadow) : undefined } : el;
}

// Rotation in degrees clockwise about the centre, normalised to 0..359; 0 is
// stored as undefined (upright). Boxed elements only.
export function applyRotationToEl(el: Element, deg: number): Element {
  if (isRetiredElement(el)) return el;
  if (!supportsRotation(el)) return el;
  const next = ((Math.round(deg) % 360) + 360) % 360;
  return { ...el, rotation: next === 0 ? undefined : next };
}

// An inline icon set on a shape (dropped, picked or folded in), on the side asked when one is; anything but a shape
// is left as it is.
export function withInlineIcon<T extends Element>(
  el: T,
  iconId: string,
  position?: IconPosition,
): T {
  if (el.type !== 'shape') return el;
  return { ...el, iconId, ...(position ? { iconPosition: position } : {}) };
}
