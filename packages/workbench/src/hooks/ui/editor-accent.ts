// The CSS a themed tab injects to tint the editor chrome (docs/specs/011-theme/canvas-and-theme-dialog.md),
// as a pure function of the theme's accent. The rules are written `html:root` and `html.dark`,
// one element-type step more specific than the dark palette's `.dark` tokens
// (docs/specs/004-interface-design/color-scheme.md), so the tint wins by selector, not by load order.
import { contrastRatio, isLightColor, shade, tint } from '@liveworkspace/element-model/colour-math';
import { mixHex } from '@liveworkspace/model-core/color-wash';

const BRAND_STOPS = [
  '50',
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  '700',
  '800',
  '900',
  '950',
] as const;
// Only the slate stops used as dark-mode SURFACES (panels / borders / deep
// backgrounds). Lighter stops (50..500) stay neutral so dark-mode TEXT, which
// uses them, keeps its readable greys.
const DARK_SURFACE_STOPS = ['600', '700', '800', '900', '950'] as const;

// Spin a single theme accent into an 11-stop brand ramp anchored at 600. A pale
// accent (dark-theme strokes are light) is darkened first so white-on-600 keeps
// contrast.
function brandBase(accent: string): string {
  return isLightColor(accent) ? shade(accent, 0.4) : accent;
}

function brandScale(base: string): Record<(typeof BRAND_STOPS)[number], string> {
  return {
    '50': tint(base, 0.92),
    '100': tint(base, 0.84),
    '200': tint(base, 0.7),
    '300': tint(base, 0.52),
    '400': tint(base, 0.3),
    '500': tint(base, 0.13),
    '600': base,
    '700': shade(base, 0.18),
    '800': shade(base, 0.34),
    '900': shade(base, 0.48),
    '950': shade(base, 0.6),
  };
}

// Dark-mode surface ramp: pull the accent toward neutral slate (so it's a muted
// tint, not a garish saturated dark) then shade it down. Keeps dark mode dark
// while carrying the theme's hue.
function darkSurfaceScale(accent: string): Record<(typeof DARK_SURFACE_STOPS)[number], string> {
  const muted = mixHex('#64748b', accent, 0.6); // 60% slate-500, the neutral anchor
  return {
    '600': shade(muted, 0.42),
    '700': shade(muted, 0.56),
    '800': shade(muted, 0.7),
    '900': shade(muted, 0.8),
    '950': shade(muted, 0.88),
  };
}

// A dark-mode brand's 700 (a primary button's fill) against the dark panels it sits on (their 900). Every ordinary
// accent stands about 2.4:1 to 2.7:1 off them; a near-black one (a mono theme's) about 1:1, so its buttons vanish. Under
// DARK_BRAND_LIFT_BELOW the accent is lifted toward white, in small steps, until it stands DARK_BRAND_LIFT_TO off them,
// as an ordinary accent does.
export const DARK_BRAND_LIFT_BELOW = 2;
export const DARK_BRAND_LIFT_TO = 2.5;
const DARK_LIFT_STEP = 0.05;

// Dark mode's brand base for a near-black accent, or null when the accent's own stands off the dark panels.
function darkBrandBase(base: string, panel: string): string | null {
  const standing = (b: string) => contrastRatio(shade(b, 0.18), panel);
  if (standing(base) >= DARK_BRAND_LIFT_BELOW) return null;
  for (let t = DARK_LIFT_STEP; t < 1; t += DARK_LIFT_STEP) {
    const lifted = tint(base, t);
    if (standing(lifted) >= DARK_BRAND_LIFT_TO) return lifted;
  }
  return tint(base, 0.5);
}

/** The chrome tint for a themed tab, both appearances in one sheet: `html:root` carries the light half's brand ramp,
 *  `html.dark` the dark half's surfaces (and its brand, when that differs). `darkAccent` is the theme's stroke in its
 *  dark half, which is not the light one for most themes; left out, both halves spin from `accent`. Both halves are
 *  written so the CSS, not a re-render, follows the appearance: an OS that flips at sunset repaints the tint in the
 *  same frame as the `.dark` class (Work Tracker 1942). */
export function editorAccentCss(accent: string, darkAccent: string = accent): string {
  const lightBase = brandBase(accent);
  const brand = brandScale(lightBase);
  const brandVars = BRAND_STOPS.map((s) => `--color-brand-${s}:${brand[s]};`).join('');
  const darkBase = brandBase(darkAccent);
  const dark = darkSurfaceScale(darkAccent);
  const slateVars = DARK_SURFACE_STOPS.map((s) => `--color-slate-${s}:${dark[s]};`).join('');
  const darkBrandAt = darkBrandBase(darkBase, dark['900']) ?? darkBase;
  const darkBrand = darkBrandAt === lightBase ? null : brandScale(darkBrandAt);
  const darkBrandVars = darkBrand
    ? BRAND_STOPS.map((s) => `--color-brand-${s}:${darkBrand[s]};`).join('')
    : '';
  return `html:root{${brandVars}}html.dark{${slateVars}${darkBrandVars}}`;
}
