// A section's or group's background fill (docs/specs/030-site/site-model.md "Sections and nodes"; Thomas, 2026-12-29:
// "I want background to be a whole seciton where I can choose colour, picture, video or even the things in
// livedocuments like designs"): one colour, a two-stop gradient, a design (livedocuments' page designs, site-designs.ts)
// or a pattern, every colour a theme role so it follows light and dark. Drawn in CSS alone, for the editor and the
// published page the same: a moving gradient is one slow `background-position` animation under
// `prefers-reduced-motion: no-preference`, nothing to run and nothing a browser paints off screen; a design is a
// picture its own custom property holds (designCss). Pure.
import { PAGE_GRADIENT_ANGLE } from '@liveworkspace/page-background/page-paint';
import { PAGE_DESIGN_BY_ID, DESIGN_RANGES } from '@liveworkspace/page-designs';
import { designVar, siteDesignAnimates } from './design-var';
import { colourCss } from './theme';
import {
  PALETTE_ROLES,
  SITE_DESIGNS,
  SITE_PATTERNS,
  type ColourRef,
  type PaletteRole,
  type SiteDesign,
  type SiteBackground,
  type SiteFill,
  type SitePattern,
} from './types';
import { normaliseHex } from './colour';

/** How long one sweep of a moving fill takes: slow enough to read as light, not as motion to follow. */
export const FILL_MOTION_SECONDS = 24;
/** The fill's keyframes' name. */
const FLOW = 'ls-fill-flow';

/** Whether a background is a fill rather than one colour. */
export const isFill = (b: SiteBackground | undefined): b is SiteFill => !!b && 'kind' in b;

/** The one colour a background stands for (its ground): the colour, a gradient's first stop, a pattern's ground, a
 *  design's page colour. What the band accent and the words read it as. */
export function groundOf(b: SiteBackground | undefined): ColourRef | undefined {
  if (!b) return undefined;
  if (!isFill(b)) return b;
  if (b.kind === 'gradient') return b.from;
  if (b.kind === 'pattern') return b.ground ?? { token: 'background' };
  return { token: 'background' };
}

const mixOf = (c: string, pct: number) => `color-mix(in srgb,${c} ${pct}%,transparent)`;
const v = (role: string) => `var(--ls-${role})`;

/** A pattern's tile, an SVG drawn in black for a mask, and its size. A mask picture, not a CSS gradient: a browser
 *  draws a picture at the size it shows with its edges smoothed, so a pattern seen small (the editor zoomed out, a
 *  gallery card) still reads as a fine texture, where a hard-stopped gradient's 1px dots and lines fall between the
 *  pixels and vanish. */
const svgTile = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`,
  ).replace(/%20/g, ' ')}")`;
export const PATTERN_TILES: Record<SitePattern, { mask: string; size: string }> = {
  dots: { mask: svgTile(22, 22, "<circle cx='11' cy='11' r='1.5'/>"), size: '22px 22px' },
  grid: { mask: svgTile(32, 32, "<path d='M0 .5H32M.5 0V32' stroke='#000'/>"), size: '32px 32px' },
  lines: {
    mask: svgTile(
      20,
      20,
      "<path d='M-2 2 2-2M0 20 20 0M18 22l4-4' stroke='#000' stroke-width='1.1'/>",
    ),
    size: '20px 20px',
  },
};

/** A background's declarations: `background` for a colour, a colour and images for a fill, and the motion's name a
 *  base rule plays (fillBaseRules) for a moving one. */
export function fillDecls(b: SiteBackground | undefined, out: Record<string, string>): void {
  if (!b) return;
  if (!isFill(b)) {
    const c = colourCss(b);
    if (c) out.background = c;
    return;
  }
  if (b.kind === 'gradient') {
    out.background = `linear-gradient(${b.angle ?? PAGE_GRADIENT_ANGLE}deg,${colourCss(b.from)},${colourCss(b.to)})`;
  } else if (b.kind === 'design') {
    // Its picture, drawn for the page's palette and width (designCss), cropped to the box, over the page's colour.
    out.background = `var(${designVar(b)},none) center/cover no-repeat,${v('background')}`;
    // Accent words on it read in a colour that shows there (designAccent); buttons keep the accent.
    out['--ls-at'] = 'var(--ls-design-accent,var(--ls-accent))';
  } else {
    // The ground is the box's background; the ink a layer behind the content, cut to the tile (fillBaseRules).
    const tile = PATTERN_TILES[b.pattern];
    out.background = colourCss(b.ground) ?? v('background');
    out.position = 'relative';
    out.isolation = 'isolate';
    out['--ls-pat-c'] = '""';
    out['--ls-pat'] = tile.mask;
    out['--ls-pat-size'] = tile.size;
    out['--ls-pat-ink'] = colourCss(b.ink) ?? mixOf(v('text'), 14);
  }
  if (b.kind === 'gradient' && b.moving) {
    out['background-size'] = '200% 200%';
    out['--ls-fill-anim'] = FLOW;
  }
}

/** The shared rules a pattern draws with: its ink as the box's first layer, behind the content and under any
 *  picture, cut to the tile. A box's own pattern only: a box inside it draws none unless it has its own. */
export function patternBaseRules(R: string): string[] {
  const box = `${R} :is(.ls-sec,.ls-stack)`;
  return [
    `${box}{--ls-pat-c:none;--ls-fill-anim:none}`,
    `${box}::before{content:var(--ls-pat-c);position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;background:var(--ls-pat-ink);-webkit-mask:var(--ls-pat) 0 0/var(--ls-pat-size);mask:var(--ls-pat) 0 0/var(--ls-pat-size)}`,
  ];
}

/** The shared rules a moving fill plays with, only where motion is wanted. */
export function fillBaseRules(R: string): string[] {
  return [
    `@media (prefers-reduced-motion: no-preference){${R} :is(.ls-sec,.ls-stack){animation:var(--ls-fill-anim,none) ${FILL_MOTION_SECONDS}s ease-in-out infinite alternate}}`,
    `@keyframes ${FLOW}{from{background-position:0% 30%}to{background-position:100% 70%}}`,
  ];
}

/** The ids sites stored before the catalogue was shared, as the catalogue's (Aurora kept its id). */
export const LEGACY_SITE_DESIGNS: Readonly<Record<string, SiteDesign>> = { mesh: 'soft-mesh' };

/** A stored design, kept when the catalogue offers it to a section: an id from before the catalogue was shared as its
 *  equal (`mesh` is Soft Mesh), a style it has, a strength in range, and moving only for a design that can move. */
function parseDesign(x: Record<string, unknown>): SiteFill | undefined {
  const raw =
    typeof x.design === 'string' ? (LEGACY_SITE_DESIGNS[x.design] ?? x.design) : undefined;
  if (!raw || !(SITE_DESIGNS as readonly string[]).includes(raw)) return undefined;
  const design = raw as SiteDesign;
  const meta = PAGE_DESIGN_BY_ID[design];
  const [lo, hi] = DESIGN_RANGES.intensity;
  const variant =
    typeof x.variant === 'string' && meta.variants?.some((s) => s.id === x.variant)
      ? x.variant
      : undefined;
  const intensity =
    typeof x.intensity === 'number' &&
    Number.isFinite(x.intensity) &&
    x.intensity >= lo &&
    x.intensity <= hi
      ? Math.round(x.intensity * 100) / 100
      : undefined;
  return {
    kind: 'design',
    design,
    ...(variant ? { variant } : {}),
    ...(intensity !== undefined ? { intensity } : {}),
    ...(x.moving === true && siteDesignAnimates(design) ? { moving: true } : {}),
  };
}

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

function colourOf(x: unknown): ColourRef | undefined {
  if (!isRecord(x)) return undefined;
  if (typeof x.token === 'string' && (PALETTE_ROLES as readonly string[]).includes(x.token))
    return { token: x.token as PaletteRole };
  const hex = normaliseHex(x.hex);
  return hex ? { hex } : undefined;
}

/** A stored background, keeping what is valid: a colour, or a fill with its parts checked. */
export function parseBackground(x: unknown): SiteBackground | undefined {
  if (!isRecord(x)) return undefined;
  if (!('kind' in x)) return colourOf(x);
  if (x.kind === 'gradient') {
    const from = colourOf(x.from);
    const to = colourOf(x.to);
    if (!from || !to) return undefined;
    const angle =
      typeof x.angle === 'number' && Number.isFinite(x.angle)
        ? ((Math.round(x.angle) % 360) + 360) % 360
        : undefined;
    return {
      kind: 'gradient',
      from,
      to,
      ...(angle !== undefined ? { angle } : {}),
      ...(x.moving === true ? { moving: true } : {}),
    };
  }
  if (x.kind === 'design') return parseDesign(x);
  if (x.kind === 'pattern' && (SITE_PATTERNS as readonly unknown[]).includes(x.pattern)) {
    const ground = colourOf(x.ground);
    const ink = colourOf(x.ink);
    return {
      kind: 'pattern',
      pattern: x.pattern as (typeof SITE_PATTERNS)[number],
      ...(ground ? { ground } : {}),
      ...(ink ? { ink } : {}),
    };
  }
  return undefined;
}
