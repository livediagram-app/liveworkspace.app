// Which icon elements act as a shape, and switching them (livediagram/docs/specs/004-interface-design/
// iconography.md "Acts as a shape"). Only the Icons catalogue's line art takes the mode: a Technology or Brands mark
// is a coloured tile and an older emoji icon a font glyph, neither with an outline to fill, so a stored `iconMode` on
// one is ignored. Every renderer, menu and export asks `iconActsAsShape`, never the raw field.
import { isLegacyEmojiIconId, isTechIconId } from '@liveworkspace/icons';
import type { IconMode } from '@liveworkspace/model-core/icon-mode';
import type { TextAlignX, TextAlignY } from '@liveworkspace/model-core/basics';
import {
  BORDER_DASH_ARRAY,
  BORDER_STROKE_PX,
  type BorderStroke,
  type BorderStyle,
} from '@liveworkspace/model-core/border-style';

/** Whether a glyph id can act as a shape: an Icons catalogue line-art id, not a Technology, Brands or emoji one. */
export function iconTakesShapeMode(iconId: string | undefined): boolean {
  return !!iconId && !isTechIconId(iconId) && !isLegacyEmojiIconId(iconId);
}

type IconLike = { type: string; shape?: string; iconId?: string; iconMode?: IconMode };

/** Whether an element is an icon whose glyph takes the mode, so the Acts As switch applies to it. */
export function isShapeModeIcon(el: IconLike): boolean {
  return el.type === 'shape' && el.shape === 'icon' && iconTakesShapeMode(el.iconId);
}

/** Whether an element draws as a shape: an icon in Shape mode whose glyph takes it. */
export function iconActsAsShape(el: IconLike): boolean {
  return isShapeModeIcon(el) && el.iconMode === 'shape';
}

/** Whether an element is an icon drawn as an icon: an `icon` shape not acting as a shape. Every icon-only surface (the
 *  Icon animations, the Icon colour row, the Weight tiles, the name "Icon") asks this, so a glyph in Shape mode is a
 *  shape everywhere else (iconography.md "Acts as a shape", "A shape everywhere"). */
export function isIconGlyph(el: {
  type: string;
  shape?: string;
  iconId?: string;
  iconMode?: IconMode;
}): boolean {
  return el.type === 'shape' && el.shape === 'icon' && !iconActsAsShape(el);
}

/** The glyph's id as words for its name in Shape mode: 'file-text' reads 'file text'. */
export function iconGlyphWords(iconId: string | undefined): string {
  return (iconId ?? 'icon').split('-').join(' ');
}

/** The line a glyph acting as a shape draws, as a shape's border (iconography.md "Acts as a shape"): its Border
 *  strength when one is set, else `weightPx`, the icon weight's line; and its Border pattern's dash, null for solid. */
export function iconShapeLine(
  el: { strokeWidth?: BorderStroke; strokeStyle?: BorderStyle },
  weightPx: number,
): { px: number; dash: string | null } {
  return {
    px: el.strokeWidth !== undefined ? BORDER_STROKE_PX[el.strokeWidth] : weightPx,
    dash: BORDER_DASH_ARRAY[el.strokeStyle ?? 'solid'] ?? null,
  };
}

type Switchable = IconLike & { textAlignX?: TextAlignX; textAlignY?: TextAlignY };

/** The element switched to `mode`, or itself unchanged when it does not take the mode or is already in it. Going to
 *  Shape moves a caption left at the icon default (centre, bottom or unset) to the middle, inside like a shape's
 *  label; going back to Icon moves a centred one beneath again. The label itself is never touched. */
export function withIconMode<E extends Switchable>(el: E, mode: IconMode): E {
  if (!isShapeModeIcon(el) || (el.iconMode ?? 'icon') === mode) return el;
  const centred = (el.textAlignX ?? 'center') === 'center';
  if (mode === 'shape') {
    const caption = centred && (el.textAlignY ?? 'bottom') === 'bottom';
    return { ...el, iconMode: 'shape', ...(caption ? { textAlignY: 'middle' as const } : {}) };
  }
  const { iconMode: _mode, ...rest } = el;
  const middle = centred && (el.textAlignY ?? 'middle') === 'middle';
  return { ...rest, ...(middle ? { textAlignY: 'bottom' as const } : {}) } as E;
}

/** Whether a glyph acting as a shape keeps its proportions (meets its box on the long side) or stretches to the box:
 *  it follows Lock Aspect Ratio, on by default for a dropped icon. */
export function iconShapeKeepsAspect(el: { aspectLocked?: boolean }): boolean {
  return el.aspectLocked === true;
}
