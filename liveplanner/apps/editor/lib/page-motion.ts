// A form cover's animated backgrounds (docs/specs/030-forms/forms.md "The form card, top to bottom", Cover):
// the theme colourings they come in. Pure. The motions offered and what their moving parts are painted in are every
// product's, @liveworkspace/workbench/lib/page-motion.
import {
  PAGE_GRADIENT_ANGLE,
  shade,
  themeAccent,
  themeSecondaries,
  tint,
  type PageColourFill,
  type PageMotion,
  type ThemeDefinition,
} from '@liveplanner/project';

export type PageMotionColouringId = 'deep' | 'night' | 'bright' | 'vivid' | 'soft' | 'mist';

export const PAGE_MOTION_COLOURINGS: readonly { id: PageMotionColouringId; label: string }[] = [
  { id: 'deep', label: 'Theme Deep' },
  { id: 'night', label: 'Theme Night' },
  { id: 'vivid', label: 'Theme Vivid' },
  { id: 'bright', label: 'Theme Bright' },
  { id: 'soft', label: 'Theme Soft' },
  { id: 'mist', label: 'Theme Mist' },
];

type ThemeColours = Partial<Pick<ThemeDefinition, 'elementStroke' | 'palette'>>;

/** A colouring's two gradient stops, drawn from the theme's accent and its second colour. */
export function motionColouring(
  theme: ThemeColours,
  id: PageMotionColouringId,
): {
  from: string;
  to: string;
} {
  const a = themeAccent(theme);
  const [b] = themeSecondaries(theme);
  switch (id) {
    case 'deep':
      return { from: shade(a, 0.62), to: shade(b, 0.38) };
    case 'night':
      return { from: '#0b1020', to: shade(a, 0.72) };
    case 'vivid':
      return { from: a, to: shade(b, 0.25) };
    case 'bright':
      return { from: tint(a, 0.15), to: b };
    case 'soft':
      return { from: tint(a, 0.88), to: tint(b, 0.7) };
    case 'mist':
      return { from: tint(a, 0.95), to: tint(a, 0.72) };
  }
}

/** The fill a motion makes in a colouring: a gradient (what exports and re-inking see) with its
 *  motion. */
export function motionFill(
  theme: ThemeColours,
  motion: PageMotion,
  colouring: PageMotionColouringId,
): PageColourFill {
  return {
    kind: 'gradient',
    ...motionColouring(theme, colouring),
    angle: PAGE_GRADIENT_ANGLE,
    motion,
  };
}

/** The colouring a fill's stops match for this theme, if any (its swatch shows as chosen). */
export function colouringOf(
  theme: ThemeColours,
  fill: PageColourFill | undefined,
): PageMotionColouringId | undefined {
  if (fill?.kind !== 'gradient') return undefined;
  return PAGE_MOTION_COLOURINGS.find(({ id }) => {
    const c = motionColouring(theme, id);
    return c.from === fill.from && c.to === fill.to;
  })?.id;
}
