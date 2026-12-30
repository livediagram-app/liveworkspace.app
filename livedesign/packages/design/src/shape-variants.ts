// The shared shape variants, and the presets the palette offers of them.
import type { ShapeElement } from './element-types';
import { BADGE_PRESETS, WIREFRAME_PARTS } from '@liveworkspace/design-model/shape-variants';
import { BADGE_NEW_LABEL, type ChipLook, isChipLook } from '@liveworkspace/element-model/chip';

export * from '@liveworkspace/design-model/shape-variants';

/** The badge presets' variants, in palette order after the New preset (no variant). */
export const BADGE_PRESET_VARIANTS = ['beta', 'version', 'count', 'draft', 'warning'] as const;

/** The card presets' variants, in palette order after the Service preset (no variant). */
export const CARD_PRESET_VARIANTS = ['compact', 'panel', 'person', 'accent', 'callout'] as const;

/** What a badge preset looks like as it lands (its text, look and own colour, if any): the palette draws its tile
 *  from this, so the tile is the badge. No variant is the New preset, a fresh badge. */
export function badgePresetFace(variant: string | undefined): {
  label: string;
  look: ChipLook;
  accent?: string;
} {
  const preset = variant && Object.hasOwn(BADGE_PRESETS, variant) ? BADGE_PRESETS[variant]! : {};
  return {
    label: preset.label ?? BADGE_NEW_LABEL,
    look: isChipLook(preset.chipLook) ? preset.chipLook : 'solid',
    ...(preset.strokeColor ? { accent: preset.strokeColor } : {}),
  };
}

/** `el` with the colours its variant fixes put back, the last step of placing it: the Warning badge's rose. Placing
 *  dresses a new element in the tab's theme and then in the style remembered for its kind, and either would paint
 *  over a preset's own colour, which is what the preset is (docs/specs/009-elements/badge.md "Badge presets"). A
 *  variant that fixes no colour leaves `el` as it is. */
export function withVariantColours<T extends ShapeElement>(el: T, variant: string | undefined): T {
  // A wireframe part's greys are the part (a dark button, a grey picture): put back over the theme's.
  if (variant && Object.hasOwn(WIREFRAME_PARTS, variant)) {
    const { fillColor, strokeColor, textColor, strokeWidth } = WIREFRAME_PARTS[variant]!.part;
    const {
      strokeSwatch: _s,
      fillSwatch: _f,
      colorPreset: _p,
      ...rest
    } = el as T & { strokeSwatch?: number; fillSwatch?: number; colorPreset?: string };
    return {
      ...rest,
      ...(fillColor ? { fillColor } : {}),
      ...(strokeColor ? { strokeColor } : {}),
      ...(textColor ? { textColor } : {}),
      ...(strokeWidth ? { strokeWidth } : {}),
    } as T;
  }
  if (el.shape !== 'badge' || !variant || !Object.hasOwn(BADGE_PRESETS, variant)) return el;
  const { strokeColor } = BADGE_PRESETS[variant]!;
  if (!strokeColor || el.strokeColor === strokeColor) return el;
  // The colour is the preset's, not a swatch's or a colour preset's: no binding re-derives it on a theme change.
  const {
    strokeSwatch: _s,
    colorPreset: _p,
    ...rest
  } = el as T & {
    strokeSwatch?: number;
    colorPreset?: string;
  };
  return { ...rest, strokeColor } as T;
}
