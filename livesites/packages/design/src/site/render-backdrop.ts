// A section's or group's background picture or video (docs/specs/030-site/site-model.md "Sections and nodes",
// "Rendering"): drawn as the box's first child, `.ls-bg`, behind its content, with an overlay tint, and the words
// following the overlay through the palette's custom properties on the box's other children. Pure strings; no script.
// A video never plays on a phone page or under reduced motion: its `<source media>` asks for neither on a published
// page, and the base rules hide it at Phone in the editor's frames (whose media queries read the editor's window).
import { artSvg } from './render-art';
import { colourCss } from './theme';
import { contrastRatio, isDark, mix } from './colour';
import { BREAKPOINT_MAX_WIDTH, type ColourRef, type NodeProps, type SiteNode } from './types';

/** The overlay's strength when none is set, in per cent. */
export const BG_OVERLAY_DEFAULT = 50;
/** The strongest overlay: a little of the picture always shows. */
export const BG_OVERLAY_MAX = 90;
/** Where a background video plays: a page 640 px wide or more, for a visitor who has not asked for less motion. */
export const BG_VIDEO_MEDIA = `(min-width: ${BREAKPOINT_MAX_WIDTH.phone + 1}px) and (prefers-reduced-motion: no-preference)`;

/** Each point a picture may be kept to, as CSS `object-position`. */
export const FOCUS_POSITION: Readonly<Record<NonNullable<NodeProps['bgFocus']>, string>> = {
  'top-left': '0% 0%',
  top: '50% 0%',
  'top-right': '100% 0%',
  left: '0% 50%',
  center: '50% 50%',
  right: '100% 50%',
  'bottom-left': '0% 100%',
  bottom: '50% 100%',
  'bottom-right': '100% 100%',
};

/** Whether a node draws a background picture or video. */
export const hasBackdrop = (p: Pick<NodeProps, 'bgMedia'>): boolean =>
  p.bgMedia === 'picture' || p.bgMedia === 'video';

/** A video address that is safe to write: https, or a site path. */
export function safeVideoSrc(src: string): string | null {
  const s = src.trim();
  if (/^https:\/\//i.test(s)) return s;
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  return null;
}

/** A video's type from its address: WebM by its extension, else MP4. */
export const videoTypeOf = (src: string): 'video/webm' | 'video/mp4' =>
  /\.webm(?:[?#]|$)/i.test(src) ? 'video/webm' : 'video/mp4';

/** The box's background as HTML, its first child: the picture (or built-in picture), the video, the tint. Empty for
 *  a node with none. `esc` escapes an attribute; `pictureSrc` checks a picture address (render-html.ts). */
export function backdropHtml(
  node: Pick<SiteNode, 'id' | 'props'>,
  esc: (s: string) => string,
  pictureSrc: (s: string) => string | null,
): string {
  const p = node.props;
  if (!hasBackdrop(p)) return '';
  const src = p.bgSrc ? pictureSrc(p.bgSrc) : null;
  // `src` leads, so the editor's deferPictures finds it as it finds an image node's; decorative, so no words.
  const picture = src
    ? `<img src="${esc(src)}" alt="" aria-hidden="true" sizes="100vw" loading="lazy" decoding="async">`
    : artSvg(p.bgArt ?? 'peaks', `${node.id}:bg`);
  const video = p.bgMedia === 'video' && p.bgVideo ? safeVideoSrc(p.bgVideo) : null;
  const player = video
    ? `<video autoplay muted loop playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true"><source src="${esc(video)}" type="${videoTypeOf(video)}" media="${BG_VIDEO_MEDIA}"></video>`
    : '';
  return `<div class="ls-bg" aria-hidden="true">${picture}${player}<span class="ls-bg-tint"></span></div>`;
}

type Decls = Record<string, string>;

/** An Accent overlay's colour and the ink on it, from the root (theme.ts paletteVariables). The accent and its ink swap
 *  on that overlay's content, and two properties of one element that name each other are both dropped, so neither side
 *  is read from a property set below the root: not on the host either, which can itself be another overlay's content. */
const TINT_ACCENT = 'var(--ls-tint-accent)';
const TINT_INK = 'var(--ls-tint-ink)';

/** The host's own declarations at one breakpoint: a stacking context the background sits at the back of, and the
 *  tint, fit and position its children read. */
export function backdropDecls(p: NodeProps, out: Decls): void {
  if (!hasBackdrop(p)) return;
  out.position = 'relative';
  out.isolation = 'isolate';
  const tint = overlayInk(p.bgOverlay) === 'accent' ? TINT_ACCENT : colourCss(p.bgOverlay);
  if (tint) {
    out['--ls-ov'] = tint;
    out['--ls-ov-o'] = String(overlayStrength(p) / 100);
  }
  // Picture Opacity: the picture's and the video's, never the overlay's or the content's.
  if (p.bgOpacity !== undefined && p.bgOpacity < 100)
    out['--ls-bgo'] = String(Math.max(0, Math.round(p.bgOpacity)) / 100);
  if (p.bgFit === 'contain') out['--ls-bg-fit'] = 'contain';
  if (p.bgFocus && p.bgFocus !== 'center') out['--ls-bg-pos'] = FOCUS_POSITION[p.bgFocus];
}

/** The overlay's strength in per cent, held to 0 to 90. */
export const overlayStrength = (p: Pick<NodeProps, 'bgOverlayOpacity'>): number =>
  Math.max(0, Math.min(BG_OVERLAY_MAX, Math.round(p.bgOverlayOpacity ?? BG_OVERLAY_DEFAULT)));

/** How the words read on an overlay: as they are, turned over (light on a dark tint), on the accent, white on a dark
 *  custom colour, or dark on a light one. */
export type OverlayInk = 'as-is' | 'inverse' | 'accent' | 'white' | 'light';

export function overlayInk(ref: ColourRef | undefined): OverlayInk {
  if (!ref) return 'as-is';
  if ('hex' in ref) return isDark(ref.hex) ? 'white' : 'light';
  if (ref.token === 'text' || ref.token === 'muted') return 'inverse';
  if (ref.token === 'accent') return 'accent';
  return 'as-is';
}

const veil = (c: string, pct: number) => `color-mix(in srgb,${c} ${pct}%,transparent)`;

/** Quieter words and accent words and the rest: the palette a box's content reads on its tint. */
type Inked = Readonly<
  Record<'text' | 'muted' | 'border' | 'surface' | 'accent' | 'accent-ink' | 'at', string>
>;

const inked = (words: string, over: Partial<Inked>): Inked => ({
  text: words,
  muted: veil(words, 82),
  border: veil(words, 30),
  surface: veil(words, 14),
  accent: words,
  at: words,
  'accent-ink': words,
  ...over,
});

/** A custom tint's contrast with black (its lightness) from which the palette's dark words read on it 4.5:1, and from
 *  which its muted words do too: the lightest dark text and muted text a preset draws. */
const PALETTE_WORDS_READ = 6.3;
const PALETTE_MUTED_READS = 14.1;

const tintLight = (role: string) => `var(--ls-tint-light-${role})`;

/** On a light custom colour: the palette's dark colours from the root (theme.ts), which do not swap with the visitor's
 *  scheme as the tint does not. A mid tone, on which those fall short, takes black, which out-reads white on it. */
function lightInk(hex: string): Inked {
  const lightness = contrastRatio(hex, '#000000');
  if (lightness < PALETTE_WORDS_READ)
    return inked('#000000', { muted: '#000000', 'accent-ink': '#fff' });
  return {
    text: tintLight('text'),
    muted: tintLight(lightness < PALETTE_MUTED_READS ? 'text' : 'muted'),
    border: tintLight('border'),
    surface: tintLight('surface'),
    accent: tintLight('accent'),
    at: tintLight('accent'),
    'accent-ink': tintLight('accent-ink'),
  };
}

/** White on a dark custom colour; its quieter words at full where the share would fall under 4.5:1 (a mid tone). */
function whiteInk(hex: string): Inked {
  const quiet = contrastRatio(mix(hex, '#ffffff', 0.82), hex) >= 4.5 ? {} : { muted: '#fff' };
  return inked('#fff', { ...quiet, 'accent-ink': '#111' });
}

function inkedFor(ink: Exclude<OverlayInk, 'as-is'>, ref: ColourRef): Inked {
  if (ink === 'light') return lightInk((ref as { hex: string }).hex);
  if (ink === 'white') return whiteInk((ref as { hex: string }).hex);
  // The accent and its ink swap. Quieter words are the ink at full: at any share under it they fall short of 4.5:1
  // in a preset whose ink on its accent only just reads.
  if (ink === 'accent') return inked(TINT_INK, { muted: TINT_INK, 'accent-ink': TINT_ACCENT });
  // Accent words (an eyebrow, a link) are small, and a tint under full strength lets the picture's light through, so
  // on a Text or Muted overlay the band accent, which stands out from the tint alone, melted into the mix (#008f48 on
  // the mauve of a 65% Text overlay over a light photo): they take the words' own ink, which holds 4.5:1 wherever the
  // words do (section-backdrop.test.ts); any share of the accent falls under it in some preset.
  return inked('var(--ls-background)', {
    accent: 'var(--ls-band-accent)',
    'accent-ink': 'var(--ls-band-accent-ink)',
  });
}

/** The palette the host's content reads on its overlay, as custom properties for its children (`>:where(:not(.ls-bg))`),
 *  with `color` unless the host sets its own Text colour. Null when the words stay as they are. */
export function backdropInkDecls(p: NodeProps): Decls | null {
  if (!hasBackdrop(p) || !p.bgOverlay || overlayStrength(p) === 0) return null;
  const ink = overlayInk(p.bgOverlay);
  if (ink === 'as-is') return null;
  // Accent words are set too: `--ls-at` is computed where it is set, so the root's copy of the theme accent would
  // otherwise reach an eyebrow unchanged.
  const out: Decls = {};
  for (const [role, value] of Object.entries(inkedFor(ink, p.bgOverlay)))
    out[`--ls-${role}`] = value;
  out['--ls-atl'] = 'initial';
  // A main button straight inside a group takes this rule itself: its label keeps the ink made for its fill. On a
  // light custom colour a link and an icon there keep their accent too.
  if (!p.color)
    out.color =
      ink === 'light'
        ? 'var(--ls-btn-ink,var(--ls-own-ink,var(--ls-text)))'
        : 'var(--ls-btn-ink,var(--ls-text))';
  return out;
}

/** The palette roles the ink changes, saved on the host so a box with its own ground inside reads them again. */
const INKED = ['text', 'muted', 'border', 'surface', 'accent', 'accent-ink', 'at', 'atl'] as const;

/** The host's saved palette (`--ls-o-*`), set beside its other declarations when a box inside has its own ground. */
export function backdropSavedDecls(out: Decls): void {
  for (const r of INKED) out[`--ls-o-${r}`] = `var(--ls-${r})`;
}

/** A box with its own background colour inside an inked host reads the theme's palette again: a card of the page's
 *  colour over a dark tint keeps its own words. */
export function backdropRestoreDecls(out: Decls): void {
  for (const r of INKED) out[`--ls-${r}`] = `var(--ls-o-${r})`;
  out.color = out.color ?? 'var(--ls-text)';
}

/** Whether any box under `node` has its own background colour (at any breakpoint). */
export function boxesWithGround(node: SiteNode): SiteNode[] {
  const out: SiteNode[] = [];
  const walk = (n: SiteNode) => {
    for (const c of n.children ?? []) {
      if (
        c.type === 'stack' &&
        (c.props.background || c.overrides?.tablet?.background || c.overrides?.phone?.background)
      )
        out.push(c);
      walk(c);
    }
  };
  walk(node);
  return out;
}

/** The shared rules a background draws with (render-css.ts baseCss). */
export function backdropBaseRules(R: string, container: string): string[] {
  return [
    `${R} .ls-bg{position:absolute;inset:0;z-index:-1;overflow:hidden;border-radius:inherit;pointer-events:none}`,
    `${R} .ls-bg>:is(img,video,svg){position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:var(--ls-bg-fit,cover);object-position:var(--ls-bg-pos,50% 50%);opacity:var(--ls-bgo,1)}`,
    `${R} .ls-bg-tint{position:absolute;inset:0;background:var(--ls-ov,transparent);opacity:var(--ls-ov-o,0.5)}`,
    `${R} .ls-btn-primary{--ls-btn-ink:var(--ls-accent-ink)}`,
    `${R} .ls-link:not(.ls-plain){--ls-own-ink:var(--ls-at)}`,
    `${R} .ls-icon{--ls-own-ink:var(--ls-accent)}`,
    `@container ${container} (max-width: ${BREAKPOINT_MAX_WIDTH.phone}px){${R} .ls-bg>video{display:none}}`,
    `@media (prefers-reduced-motion: reduce){${R} .ls-bg>video{display:none}}`,
  ];
}
