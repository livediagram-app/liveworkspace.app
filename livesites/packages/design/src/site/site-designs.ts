// A section's Design background (docs/specs/030-site/site-model.md "Sections and nodes", "Rendering"): livedocuments'
// page designs (@liveworkspace/page-designs) drawn in the theme's colours, as pictures in the site's stylesheet. A
// strict Content Security Policy allows a `data:` image and nothing inline, so each design is an SVG document in a
// custom property on the page's root, one per look: light and dark, a wide drawing and a phone's tall one, still and
// (for a visitor who has not asked for less motion, where the Theme's Motion is on) moving. A section names its
// design's property alone, so its own rules never change with the theme: the editor's sections stay cached while the
// theme is edited, and only these rules are drawn again. Pure.
import {
  PAGE_DESIGN_BY_ID,
  PAGE_DESIGN_FAMILIES,
  DESIGN_RANGES,
  paintPageDesign,
  pageDesignImage,
  svgDataUrl,
  type DesignPalette,
  type PageDesignFamily,
  type PageDesignMeta,
} from '@liveworkspace/page-designs';
import { contrastRatio, hexToOklch, isDark, mix, oklchToHex } from './colour';
import { CONTAINER_NAME, ROOT_CLASS } from './render-css';
import { darkPalette } from './theme';
import { darkScope } from './dark-scope';
import { STILL_CLASS } from './animation';
import { designVar, siteDesignAnimates, type SiteDesignFill } from './design-var';
import {
  BREAKPOINT_MAX_WIDTH,
  SITE_DESIGNS,
  type SiteDesign,
  type SiteFill,
  type SiteNode,
  type SiteTheme,
  type ThemePalette,
} from './types';

export { designVar, siteDesignAnimates, type SiteDesignFill };

/** The designs a section offers, with their names, families and styles, in the catalogue's order. */
export const SITE_DESIGN_META: readonly (PageDesignMeta & { id: SiteDesign })[] = SITE_DESIGNS.map(
  (id) => PAGE_DESIGN_BY_ID[id] as PageDesignMeta & { id: SiteDesign },
);

/** The families that hold a design a section offers, in the catalogue's order. */
export const SITE_DESIGN_FAMILIES: readonly { id: PageDesignFamily; label: string }[] =
  PAGE_DESIGN_FAMILIES.filter((f) => SITE_DESIGN_META.some((d) => d.family === f.id));

/** A design's name ("Soft Mesh"). */
export const siteDesignLabel = (id: SiteDesign): string => PAGE_DESIGN_BY_ID[id].label;

/** Where a design is drawn, in px: a wide section, and a phone's (taller than wide). Each is cropped to the box that
 *  shows it, centred, as `cover` crops a picture. */
export const DESIGN_SIZES = {
  wide: { width: 1440, height: 810 },
  phone: { width: 780, height: 1170 },
} as const;

/** A design's strength when it has none of its own: the catalogue's default. */
export const designIntensity = (fill: Pick<SiteDesignFill, 'design' | 'intensity'>): number =>
  fill.intensity ?? PAGE_DESIGN_BY_ID[fill.design].defaults?.intensity ?? 0.7;

/** The intensity a stored value may take. */
export const DESIGN_INTENSITY_RANGE = DESIGN_RANGES.intensity;

const rotate = (hex: string, by: number, chroma = 1) => {
  const o = hexToOklch(hex);
  return oklchToHex({ ...o, c: o.c * chroma, h: (o.h + by + 360) % 360 });
};

/** The colours a design draws in, from a palette's roles: the accent and its two neighbours on the colour wheel (so a
 *  many-coloured design stays in the accent's family), the text colour for its lines and grain, the page's colour
 *  under it. */
export function designPaletteOf(p: ThemePalette): DesignPalette {
  return {
    a: p.accent.toLowerCase(),
    b: rotate(p.accent, 38),
    c: rotate(p.accent, -42, 0.85),
    ink: p.text.toLowerCase(),
    base: p.background.toLowerCase(),
    dark: isDark(p.background),
  };
}

// How strongly a design lays its colours over the page at most (a Soft Mesh glow's centre), for the accent check.
const DESIGN_STRENGTH = 0.85;

/** The colour accent words (an eyebrow, a link) take over a design background for `palette` (site-model.md "Accent
 *  words on a design background"): the accent where it stands 4.5:1 against every colour the design lays over the
 *  page, and the page itself; else whichever of the text and background colours stands out more there. */
export function designAccent(palette: DesignPalette): string {
  const grounds = [
    palette.base,
    ...[palette.a, palette.b, palette.c].map((c) => mix(palette.base, c, DESIGN_STRENGTH)),
  ];
  const least = (ink: string) => Math.min(...grounds.map((g) => contrastRatio(ink, g)));
  if (least(palette.a) >= 4.5) return palette.a;
  return least(palette.ink) >= least(palette.base) ? palette.ink : palette.base;
}

/** A design's SVG document for a palette, at a size, still or moving. */
export function siteDesignSvg(
  fill: SiteDesignFill,
  palette: DesignPalette,
  size: { width: number; height: number },
  options: { animate?: boolean; idPrefix?: string } = {},
): string {
  const painted = paintPageDesign({
    design: {
      id: fill.design,
      ...(fill.variant ? { variant: fill.variant } : {}),
      ...(fill.intensity !== undefined ? { intensity: fill.intensity } : {}),
    },
    palette,
    width: size.width,
    height: size.height,
    font: 'system-ui, sans-serif',
  });
  return pageDesignImage(painted, options);
}

/** A design's picture as an image address: its document as a `data:` URL. */
export const siteDesignDataUrl = (...args: Parameters<typeof siteDesignSvg>): string =>
  svgDataUrl(siteDesignSvg(...args));

/** A design's picture as CSS. */
export const siteDesignUrl = (...args: Parameters<typeof siteDesignSvg>): string =>
  `url("${siteDesignDataUrl(...args)}")`;

/** Every design fill in a section's tree, at every breakpoint. */
export function designFillsIn(root: SiteNode, into: Map<string, SiteDesignFill> = new Map()) {
  const add = (b: unknown) => {
    if (b && typeof b === 'object' && 'kind' in b && (b as SiteFill).kind === 'design') {
      const fill = b as SiteDesignFill;
      into.set(designVar(fill), fill);
    }
  };
  const walk = (n: SiteNode) => {
    add(n.props.background);
    add(n.overrides?.tablet?.background);
    add(n.overrides?.phone?.background);
    n.children?.forEach(walk);
  };
  walk(root);
  return into;
}

const BOXES = ':is(.ls-sec,.ls-stack)';

/** The rules that hold the designs' pictures: on the root for a wide page, on its boxes on a phone's, then the dark
 *  palette's over them, and the moving ones last, only where motion is wanted and allowed. */
export function designCss(
  theme: SiteTheme,
  fills: Iterable<SiteDesignFill>,
  options: { editor?: boolean; motion?: boolean } = {},
): string {
  const list = [...fills];
  if (!list.length) return '';
  const dark = darkScope(theme, options);
  const palettes = {
    light: designPaletteOf(theme.palette),
    ...(dark ? { dark: designPaletteOf(darkPalette(theme)) } : {}),
  };
  const R = `.${ROOT_CLASS}`;
  const phoneQuery = `@container ${CONTAINER_NAME} (max-width: ${BREAKPOINT_MAX_WIDTH.phone}px)`;
  const rules = (animate: boolean) => {
    const own = animate ? list.filter((f) => f.moving && siteDesignAnimates(f.design)) : list;
    if (!own.length) return [];
    const decls = (palette: DesignPalette, size: keyof typeof DESIGN_SIZES) =>
      own
        .map((f) => `${designVar(f)}:${siteDesignUrl(f, palette, DESIGN_SIZES[size], { animate })}`)
        .join(';');
    // The still rules also carry the accent words' colour over a design, for each palette.
    const accent = (palette: DesignPalette) =>
      animate ? '' : `;--ls-design-accent:${designAccent(palette)}`;
    const out = [`${R}{${decls(palettes.light, 'wide')}${accent(palettes.light)}}`];
    if (dark && palettes.dark)
      out.push(dark(`${decls(palettes.dark, 'wide')}${accent(palettes.dark)}`));
    const phone = [`${R} ${BOXES}{${decls(palettes.light, 'phone')}}`];
    if (dark && palettes.dark) phone.push(dark(decls(palettes.dark, 'phone'), BOXES));
    out.push(`${phoneQuery}{${phone.join('')}}`);
    return out;
  };
  const still = rules(false);
  // On the editor's canvas the moving drawings stop under its own Reduce Motion, `ls-still` on the frame's root.
  const moving = (options.motion ? rules(true) : []).map((r) =>
    options.editor ? r.replace(/\.ls-site(?![\w-])/g, `${R}:not(.${STILL_CLASS})`) : r,
  );
  return [
    ...still,
    ...(moving.length
      ? [`@media (prefers-reduced-motion: no-preference){${moving.join('')}}`]
      : []),
  ].join('\n');
}
