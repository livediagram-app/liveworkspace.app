// Which icon elements act as a shape, and switching them (livediagram/docs/specs/004-interface-design/
// iconography.md "Acts as a shape"). Only the Icons catalogue's line art takes the mode: a Technology or Brands mark
// is a coloured tile and an older emoji icon a font glyph, neither with an outline to fill, so a stored `iconMode` on
// one is ignored. Every renderer, menu and export asks `iconActsAsShape`, never the raw field.
import { isLegacyEmojiIconId, isTechIconId } from '@liveworkspace/icons';
import type { IconMode } from '@liveworkspace/model-core/icon-mode';
import type { TextAlignX, TextAlignY } from '@liveworkspace/model-core/basics';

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
