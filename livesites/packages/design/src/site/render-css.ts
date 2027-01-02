// The CSS a site renders with (docs/specs/030-site/site-model.md "Rendering"): the base stylesheet every site shares,
// the theme's text styles, and each node's rules at Desktop, then what changes at Tablet and Phone as container
// queries on the page root, so an editor frame and a published page follow the same rules at the same widths.
import { resolveProps } from './breakpoints';
import { ANIM_IN_CLASS, ANIM_READY_CLASS, ANIM_SEEN_CLASS, animNodeRules } from './animation';
import {
  colourCss,
  fluidSize,
  isBigHeading,
  LONG_HEADING,
  longHeading,
  posterSizes,
  TEXT_STYLE_LABELS,
  textStyleSpec,
} from './theme';
import { fillBaseRules, fillDecls, groundOf, patternBaseRules } from './fills';
import {
  backdropBaseRules,
  backdropDecls,
  backdropInkDecls,
  backdropRestoreDecls,
  backdropSavedDecls,
  boxesWithGround,
  FOCUS_POSITION,
  hasBackdrop,
} from './render-backdrop';
import { framedTree, pictureRules, type FramedNode } from './pictures';
import { itemLinkRules } from './item-link';
import { mediaRules } from './media-css';
import { logoBaseRules, logoLookDecls, marqueeDecls } from './render-logo';
import {
  BREAKPOINT_MAX_WIDTH,
  TEXT_STYLES,
  type Breakpoint,
  type NodeProps,
  type OverrideBreakpoint,
  type SectionSpacing,
  type SiteNode,
  type SiteTheme,
  type SpaceToken,
} from './types';

export const ROOT_CLASS = 'ls-site';
export const CONTAINER_NAME = 'ls-page';
/** The container query for a page no wider than a breakpoint's widest. */
export const atMost = (bp: OverrideBreakpoint) =>
  `@container ${CONTAINER_NAME} (max-width: ${BREAKPOINT_MAX_WIDTH[bp]}px)`;
/** The cascade layer the shared rules and text styles sit in, under every node's own rules. */
export const BASE_LAYER = 'ls-base';

/** px per space token at Desktop, Tablet and Phone. The large ones step down on smaller pages. */
const SPACE: Readonly<Record<SpaceToken, readonly [number, number, number]>> = {
  none: [0, 0, 0],
  '2xs': [4, 4, 4],
  xs: [8, 8, 8],
  sm: [12, 12, 12],
  md: [16, 16, 16],
  lg: [24, 24, 20],
  xl: [32, 28, 24],
  '2xl': [48, 40, 32],
  '3xl': [64, 48, 40],
  '4xl': [96, 72, 48],
};

const SECTION_SPACE: Readonly<Record<SectionSpacing, readonly [number, number, number]>> = {
  none: [0, 0, 0],
  tight: [20, 18, 14],
  compact: [40, 32, 28],
  normal: [96, 72, 56],
  roomy: [144, 112, 80],
};

const BP_INDEX: Readonly<Record<Breakpoint, number>> = { desktop: 0, tablet: 1, phone: 2 };

export const spacePx = (t: SpaceToken | undefined, bp: Breakpoint) =>
  SPACE[t ?? 'none']?.[BP_INDEX[bp]] ?? 0;

/** A section's top and bottom space at `bp`, in px: what the Design panel's Spacing slider reads out. */
export const sectionSpacingPx = (s: SectionSpacing | undefined, bp: Breakpoint) =>
  SECTION_SPACE[s ?? 'normal']?.[BP_INDEX[bp]] ?? 0;

/** The class that carries a node's rules. Ids are kept to `[A-Za-z0-9_-]` by parseSite. */
export const nodeClass = (id: string) => `n-${id}`;

type Decls = Record<string, string>;

/** How many columns a grid has at `bp` when nothing overrides them (site-model.md "Responsive with no work"). */
export function derivedColumns(desktop: number, bp: Breakpoint, phoneLayout?: string): number {
  if (bp === 'desktop') return desktop;
  if (bp === 'tablet') return desktop >= 4 ? 2 : Math.min(desktop, 3);
  return phoneLayout === 'two-up' ? Math.min(desktop, 2) : 1;
}

/** A stack's effective arrangement at `bp`, after the default reflow. */
export function effectiveLayout(
  node: Pick<SiteNode, 'props' | 'overrides'>,
  bp: Breakpoint,
): { direction: 'row' | 'column' | 'grid' | 'swipe'; columns: number } {
  const p = resolveProps(node, bp);
  const direction = p.direction ?? 'column';
  const desktopCols = Math.max(1, Math.min(6, node.props.columns ?? p.columns ?? 2));
  const ownCols = bp === 'desktop' ? undefined : node.overrides?.[bp]?.columns;
  const tabletCols = node.overrides?.tablet?.columns;
  if (bp === 'phone' && direction !== 'column') {
    const explicitDirection = node.overrides?.phone?.direction !== undefined;
    if (p.phoneLayout === 'swipe') return { direction: 'swipe', columns: 1 };
    if (direction === 'grid' || (direction === 'row' && !explicitDirection)) {
      if (ownCols !== undefined) return { direction: 'grid', columns: ownCols };
      if (p.phoneLayout === 'two-up') return { direction: 'grid', columns: 2 };
      if (direction === 'row') return { direction: 'column', columns: 1 };
      return { direction: 'grid', columns: 1 };
    }
  }
  if (direction === 'grid') {
    const cols =
      ownCols ??
      (bp === 'phone' && tabletCols !== undefined
        ? Math.min(tabletCols, derivedColumns(desktopCols, 'phone', p.phoneLayout))
        : derivedColumns(desktopCols, bp, p.phoneLayout));
    return { direction: 'grid', columns: Math.max(1, Math.min(6, cols)) };
  }
  return { direction, columns: 1 };
}

const ALIGN: Readonly<Record<string, string>> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  baseline: 'baseline',
};
const JUSTIFY: Readonly<Record<string, string>> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
};

function layoutDecls(node: SiteNode, p: NodeProps, bp: Breakpoint, out: Decls): void {
  const { direction, columns } = effectiveLayout(node, bp);
  const gap = `${spacePx(p.gap ?? 'md', bp)}px`;
  if (direction === 'grid') {
    out.display = 'grid';
    out['grid-template-columns'] = `repeat(${columns}, minmax(0, 1fr))`;
    out['flex-direction'] = 'initial';
    out['overflow-x'] = 'visible';
  } else if (direction === 'swipe') {
    out.display = 'grid';
    out['grid-auto-flow'] = 'column';
    out['grid-auto-columns'] = '80%';
    out['grid-template-columns'] = 'none';
    out['overflow-x'] = 'auto';
    out['scroll-snap-type'] = 'x mandatory';
    out['scrollbar-width'] = 'none';
  } else {
    out.display = 'flex';
    // A reversed row draws its last child first; turned into a column on a phone it stacks in its own order.
    out['flex-direction'] = direction === 'row' && p.reverse ? 'row-reverse' : direction;
    out['grid-template-columns'] = 'none';
    out['overflow-x'] = 'visible';
    out['flex-wrap'] = direction === 'row' && p.wrap ? 'wrap' : 'nowrap';
  }
  out.gap = gap;
  if (p.marquee) marqueeDecls(node, gap, out);
  // A row that became a column on a phone keeps its children's full width (cards stay cards).
  // Its main axis turns, so its sideways placement (justify) becomes the column's: a centred row of buttons stays
  // centred, any other fills the width (full-width buttons and cards on a phone).
  const turned = p.direction === 'row' && direction === 'column';
  const align = turned
    ? p.justify === 'center'
      ? 'center'
      : 'stretch'
    : (p.align ?? ((p.direction ?? 'column') === 'column' ? 'start' : 'stretch'));
  // Equal heights: every child as tall as the row's or the grid's tallest (each card's foot lines up; the base rules
  // pin a card's last button or link there).
  out['align-items'] =
    p.equalHeight && direction !== 'column' ? 'stretch' : (ALIGN[align] ?? 'stretch');
  const justify = turned ? 'flex-start' : (JUSTIFY[p.justify ?? 'start'] ?? 'flex-start');
  // Reversed, a row's start is its right: start and end swap so its children sit where the unreversed row put them.
  out['justify-content'] =
    out['flex-direction'] === 'row-reverse'
      ? justify === 'flex-start'
        ? 'flex-end'
        : justify === 'flex-end'
          ? 'flex-start'
          : justify
      : justify;
  if (direction === 'column')
    out['text-align'] = align === 'center' ? 'center' : align === 'end' ? 'end' : 'start';
}

/** The colour words in the accent take: the accent (`--ls-at`, "accent text", short for the page budget: the root's default, reset by a band), unless a design background
 *  under them sets one that shows. */
const ACCENT_TEXT = 'var(--ls-at)';
/** A heading's: on a band, the accent wherever it stands out at all (`--ls-atl`, large text needs 3:1), where small
 *  accent words need it to read (4.5:1). Anywhere else it is unset, and a heading takes `--ls-at`. */
const ACCENT_HEADING = 'var(--ls-atl,var(--ls-at))';
const HEADING_STYLES: ReadonlySet<string> = new Set(['display', 'h1', 'h2', 'h3']);

/** The colours a node paints: its background, the accent a band under its words draws in, and its words' colour. What
 *  the contrast check reads too (drawn-text.ts), so it judges the colours the page draws. A `mark` (an icon) takes the
 *  accent a heading does. */
export function paintDecls(p: NodeProps, out: Decls, mark = false): void {
  // One colour, or a gradient, design or pattern (fills.ts).
  fillDecls(p.background, out);
  // A band in the text colour: its accent is one that shows on it (bandAccent).
  const ground = groundOf(p.background);
  if (ground && 'token' in ground && ground.token === 'text') {
    out['--ls-accent'] = 'var(--ls-band-accent)';
    out['--ls-accent-ink'] = 'var(--ls-band-accent-ink)';
    out['--ls-at'] = 'var(--ls-band-at)';
    out['--ls-atl'] = 'var(--ls-band-accent)';
  }
  // Words in the accent take the accent words' colour, which a design background sets (designAccent).
  const fg =
    p.color && 'token' in p.color && p.color.token === 'accent'
      ? mark || HEADING_STYLES.has(p.textStyle ?? '')
        ? ACCENT_HEADING
        : ACCENT_TEXT
      : colourCss(p.color);
  if (fg) out.color = fg;
}

/** Whether a node holds the navigation, whose dropdowns hang below it and must not be clipped. */
function holdsNav(node: SiteNode): boolean {
  return node.type === 'nav' || (node.children ?? []).some(holdsNav);
}

const shapeOf = (aspect = '16/10') => (aspect === 'auto' ? 'auto' : aspect.replace('/', ' / '));

function boxDecls(
  p: NodeProps,
  bp: Breakpoint,
  out: Decls,
  kind: 'box' | 'leaf',
  canClip = true,
  mark = false,
): void {
  paintDecls(p, out, mark);
  const border = colourCss(p.border);
  if (border) out.border = `1px solid ${border}`;
  if (p.radius === 'theme') out['border-radius'] = 'var(--ls-r)';
  else if (p.radius === 'pill') out['border-radius'] = '999px';
  else if (p.radius === 'none') out['border-radius'] = '0';
  // A rounded box keeps what it holds inside its corners (a picture at its edge); a sideways row scrolls instead.
  // One holding the navigation does not (a header bar's dropdowns hang out of it).
  if (
    kind === 'box' &&
    canClip &&
    (p.radius === 'theme' || p.radius === 'pill') &&
    out['overflow-x'] !== 'auto'
  ) {
    // Clip, not hidden: a hidden x with a visible y would compute to a scrolling box.
    delete out['overflow-x'];
    out.overflow = 'clip';
  }
  if (kind === 'box' && p.padding) out.padding = `${spacePx(p.padding, bp)}px`;
  if (p.grow !== undefined) out.flex = `${p.grow} 1 0`;
  if (p.hidden) out.display = 'none';
  // Opacity, written only under full; a logo's is multiplied by its Colours' own (render-logo.ts).
  const o = opacityCss(p.opacity);
  if (o) out[p.logo ? '--ls-op' : 'opacity'] = o;
}

/** An opacity in per cent as CSS, or null at full (or absent). */
export const opacityCss = (pct: number | undefined): string | null =>
  pct === undefined || pct >= 100 ? null : String(Math.max(0, Math.round(pct)) / 100);

/** The step a section's heading takes for the length of its words (theme-studio.md "Long headings"), or null. An
 *  item's title keeps its row's size, so a row of cards stays even. */
export const longStep = (node: Pick<SiteNode, 'type' | 'name' | 'props'>) =>
  node.type === 'text' &&
  isBigHeading(node.props.textStyle) &&
  !/^(Item|Number)/.test(node.name ?? '')
    ? longHeading(node.props.text)
    : null;

/** The classes that draw a heading at its step's size (textStylesCss), longest first as LONG_HEADING is. */
export const LONG_CLASSES = ['ls-longer', 'ls-long'] as const;
/** The class that draws a short hero heading as a poster. */
export const POSTER_CLASS = 'ls-poster';

/** A picture's own frame, and the part of one cut to its frame that is kept (pictures.ts). */
function pictureDecls(
  node: FramedNode,
  p: NodeProps,
  parentDirection: string | undefined,
  out: Decls,
): void {
  if (p.show === 'own') {
    out['aspect-ratio'] = 'auto';
    out['--ls-fit'] = 'contain';
    // Beside words that are taller, it keeps its shape rather than stretching to them.
    if (parentDirection === 'row') out['align-self'] = 'center';
  }
  if (p.show === 'whole') {
    if (node.most) out['--ls-pm'] = `${node.most}px`;
    // Flush in a card or a panel, the card's own colour is its ground.
    if (p.radius === 'none') out.background = 'none';
    // A share picture of the usual shape is its frame, edge to edge.
    else if (node.flush !== undefined) out.padding = '0';
  } else if (p.focus && p.focus !== 'center') out['--ls-pk'] = FOCUS_POSITION[p.focus];
}

/** A node's declarations at one breakpoint. */
export function nodeDecls(node: SiteNode, bp: Breakpoint, parentDirection?: string): Decls {
  const p = resolveProps(node, bp);
  const out: Decls = {};
  switch (node.type) {
    case 'section': {
      const pad = SECTION_SPACE[p.spacing ?? 'normal'][BP_INDEX[bp]];
      out['padding-block'] = `${pad}px`;
      if (p.tall)
        out['min-height'] = bp === 'phone' ? '560px' : bp === 'tablet' ? '640px' : '760px';
      if (p.tall) out.display = 'flex';
      if (p.tall) out['align-items'] = 'center';
      out['--ls-gap'] = `${spacePx(p.gap ?? 'xl', bp)}px`;
      if (p.align && p.align !== 'stretch') {
        out['--ls-align'] = ALIGN[p.align]!;
        out['--ls-talign'] = p.align === 'center' ? 'center' : p.align === 'end' ? 'end' : 'start';
      }
      boxDecls({ ...p, padding: undefined }, bp, out, 'box');
      backdropDecls(p, out);
      logoLookDecls(p, out);
      break;
    }
    case 'stack':
      layoutDecls(node, p, bp, out);
      boxDecls(p, bp, out, 'box', !holdsNav(node));
      backdropDecls(p, out);
      logoLookDecls(p, out);
      break;
    case 'text': {
      // A style changed at this breakpoint: its declarations, since the element's class is the Desktop one's.
      if (bp !== 'desktop' && p.textStyle && p.textStyle !== node.props.textStyle)
        for (const decl of textStyleDecls(p.textStyle).split(';')) {
          const [k, val] = decl.split(':');
          out[k!] = val!;
        }
      if (p.textAlign) {
        out['text-align'] = p.textAlign === 'center' ? 'center' : p.textAlign;
        // Words as wide as their column, so the alignment has room to show: a text sized to its words looks the same
        // at every alignment (Thomas, 2026-12-29: "align option does nothing here").
        out['align-self'] = 'stretch';
      }
      // Never past the column, however wide the measure (site-model.md "Words never break mid-letter").
      // A heading in Capitals reads its style's wider measure (`--ls-mk`, theme-studio.md "Headings in Capitals keep
      // their lines"): `ch` is a lower-case figure's width, and capitals run wider.
      // A very long heading's runs wider still (`longStep`).
      if (p.measure)
        out['max-width'] =
          `min(${Math.round(p.measure * (longStep(node)?.measure ?? 1))}ch*var(--ls-mk,1),100%)`;
      if (p.nowrap) {
        out['white-space'] = 'nowrap';
        out['flex-shrink'] = '0';
      }
      if (p.textAlign === 'center' && p.measure) out['margin-inline'] = 'auto';
      if (p.textAlign === 'end' && p.measure) out['margin-inline-start'] = 'auto';
      boxDecls(p, bp, out, 'leaf');
      break;
    }
    case 'image': {
      // An embed's shape is its box's, over the bar under it (media-css.ts); a height of its own takes its place.
      if (p.media === 'embed') {
        out['--ls-ar'] = p.mediaHeight ? 'auto' : shapeOf(p.aspect === 'auto' ? '16/10' : p.aspect);
        if (p.mediaHeight) out['--ls-mh'] = `${p.mediaHeight}px`;
      } else if (p.aspect)
        out['aspect-ratio'] = p.media && p.aspect === 'auto' ? '16 / 9' : shapeOf(p.aspect);
      // Fit shows the whole picture inside the frame; Fill (the default) crops it to fill the frame.
      if (p.fit === 'contain') out['--ls-fit'] = 'contain';
      pictureDecls(node, p, parentDirection, out);
      if (p.imageWidth) {
        // A fixed width, never wider than the space it sits in; it no longer grows or stretches to fill.
        out.width = `min(100%, ${p.imageWidth}px)`;
        out['flex-shrink'] = '1';
        out['flex-grow'] = '0';
        // Placed by its column's own alignment (start, centre or end), not stretched across it.
        out['align-self'] = 'auto';
      }
      boxDecls(p, bp, out, 'leaf');
      const { flush } = node as FramedNode;
      if (flush && out.flex) out.flex = `${p.grow} 1 ${flush}px`;
      if (!out['border-radius']) out['border-radius'] = '0';
      break;
    }
    case 'nav':
      // A navigation sharing a row (beside the brand and a button) folds into its menu from Tablet, where its links
      // would wrap and crowd the row; one on a line of its own keeps its links until Phone (site-model.md
      // "Responsive with no work"). The base rules read these two properties.
      if (bp !== 'desktop' && parentDirection === 'row') {
        out['--ls-nav-links'] = 'none';
        out['--ls-nav-menu'] = 'block';
      }
      boxDecls(p, bp, out, 'leaf');
      break;
    case 'icon':
      boxDecls(p, bp, out, 'box', true, true);
      break;
    case 'button':
    case 'link':
    case 'divider':
    case 'field':
      boxDecls(p, bp, out, 'leaf');
      break;
  }
  // Grow shares a row's width; in a column or a grid it would squash a picture's height to nothing.
  if (parentDirection !== 'row') delete out.flex;
  else if (p.imageWidth && node.type === 'image') delete out.flex;
  // Words in a row keep their longest word (or a hyphenated part of it) whole: the row's boxes and pictures give
  // way instead, so a narrow column never breaks a word mid-letter (base rules: hyphens, overflow-wrap).
  if (
    parentDirection === 'row' &&
    (node.type === 'text' || node.type === 'button' || node.type === 'link')
  )
    out['min-width'] = 'auto';
  // A child of a column that is a box (a card, a picture) fills the column's width.
  // A logo keeps its own width, placed by its column's alignment.
  if (parentDirection === 'column' && (node.type === 'stack' || (node.type === 'image' && !p.logo)))
    out['align-self'] = out['align-self'] ?? 'stretch';
  return out;
}

// Shorthands go first, so a longhand in the same rule (overflow-x after overflow) is not reset by them.
const SHORTHANDS = new Set(['overflow', 'border', 'flex', 'padding', 'background', 'margin']);
const declString = (d: Decls) =>
  Object.entries(d)
    .sort(([a], [b]) => Number(SHORTHANDS.has(b)) - Number(SHORTHANDS.has(a)))
    .map(([k, v]) => `${k}:${v}`)
    .join(';');

function diff(prev: Decls, next: Decls): Decls {
  const out: Decls = {};
  for (const [k, v] of Object.entries(next)) if (prev[k] !== v) out[k] = v;
  // A declaration that stops applying goes back to the shared stylesheet's value: the base rules sit in a cascade
  // layer (baseCss), so revert-layer in a node's rule returns to them.
  for (const k of Object.keys(prev)) if (!(k in next)) out[k] = 'revert-layer';
  return out;
}

/** Whether a node is hidden at every breakpoint (hidden at Desktop, and no smaller width shows it again): it is left
 *  out of the page altogether, its words and rules with it, though it stays in the section's tree to be shown again
 *  (Swap Layout keeps content a layout has no place for this way). */
export function hiddenEverywhere(node: Pick<SiteNode, 'props' | 'overrides'>): boolean {
  return (
    node.props.hidden === true &&
    node.overrides?.tablet?.hidden !== false &&
    node.overrides?.phone?.hidden !== false
  );
}

/** Every rule of a section's tree, drawn in the layout `variant`: Desktop rules, then Tablet's and Phone's changes as container queries. */
export function sectionCss(section: SiteNode, variant?: string): string {
  // Each picture's Show, Shape and Size settled on it, as the HTML draws it (pictures.ts).
  const root = framedTree(section, variant);
  const base: string[] = [];
  const tablet: string[] = [];
  const phone: string[] = [];
  // Boxes with their own ground inside a background whose words follow its overlay (render-backdrop.ts).
  const grounded = new Set<string>();
  // `inked`: inside a box whose words follow its overlay, whose saved palette (`--ls-o-*`) is the theme's.
  const walk = (
    node: SiteNode,
    parentDirection: Partial<Record<Breakpoint, string>>,
    inked = false,
  ) => {
    if (node !== root && hiddenEverywhere(node)) return;
    const sel = `.${nodeClass(node.id)}`;
    const d = nodeDecls(node, 'desktop', parentDirection.desktop);
    const t = nodeDecls(node, 'tablet', parentDirection.tablet);
    const ph = nodeDecls(node, 'phone', parentDirection.phone);
    const ink = hasBackdrop(node.props) ? inkAt(node) : null;
    const inks = !!ink && ink.some(Boolean);
    if (inks) {
      const boxes = boxesWithGround(node);
      // Saved only by the outermost: an overlaid box inside another would save the outer one's ink, and a card
      // inside it would get back the colour it is painted in.
      if (boxes.length && !inked) for (const x of [d, t, ph]) backdropSavedDecls(x);
      for (const b of boxes) grounded.add(b.id);
    }
    if (grounded.has(node.id)) for (const x of [d, t, ph]) backdropRestoreDecls(x);
    if (Object.keys(d).length) base.push(`${sel}{${declString(d)}}`);
    // Its animation's timings and each child's turn, the same at every size (animation.ts).
    base.push(...animNodeRules(node));
    const dt = diff(d, t);
    if (Object.keys(dt).length) tablet.push(`${sel}{${declString(dt)}}`);
    const tp = diff(t, ph);
    if (Object.keys(tp).length) phone.push(`${sel}{${declString(tp)}}`);
    if (ink && ink.some(Boolean)) {
      // The words follow the overlay: the palette its content reads, on every child but the background itself.
      const inner = `${sel}>:where(:not(.ls-bg))`;
      const [di, ti, pi] = ink.map((x) => x ?? {}) as [Decls, Decls, Decls];
      if (Object.keys(di).length) base.push(`${inner}{${declString(di)}}`);
      const dti = diff(di, ti);
      if (Object.keys(dti).length) tablet.push(`${inner}{${declString(dti)}}`);
      const tpi = diff(ti, pi);
      if (Object.keys(tpi).length) phone.push(`${inner}{${declString(tpi)}}`);
    }
    if (node.children?.length) {
      const dir = (bp: Breakpoint) =>
        node.type === 'section' ? 'column' : effectiveLayout(node, bp).direction;
      const next = { desktop: dir('desktop'), tablet: dir('tablet'), phone: dir('phone') };
      for (const c of node.children) walk(c, next, inked || inks);
    }
  };
  walk(root, {});
  let css = base.join('\n');
  if (tablet.length) css += `\n${atMost('tablet')}{${tablet.join('')}}`;
  if (phone.length) css += `\n${atMost('phone')}{${phone.join('')}}`;
  return css;
}

/** The ink a background's content reads at Desktop, Tablet and Phone (null where its words stay as they are). */
const inkAt = (node: SiteNode) =>
  (['desktop', 'tablet', 'phone'] as const).map((bp) => backdropInkDecls(resolveProps(node, bp)));

/** How much wider a heading's measure is when its theme sets headings in Capitals. */
export const UPPER_MEASURE = 1.3;

/** A text style's declarations, from the variables textStylesCss sets. */
function textStyleDecls(id: string): string {
  const v = `--ls-t-${id}`;
  // A long heading is drawn at a share of its size, never under its least (`--ls-hs`, LONG_CLASSES).
  const size = isBigHeading(id)
    ? `max(var(${v}-fl),calc(var(${v}-fs)*var(--ls-hs,1)))`
    : `var(${v}-fs)`;
  return `font-family:var(${v}-ff);font-size:${size};line-height:var(${v}-lh);font-weight:var(${v}-fw);letter-spacing:var(${v}-ls);text-transform:var(${v}-tt);--ls-mk:var(${v}-mk,1)`;
}

/** The theme's text styles as classes (`.ls-t-h1`), fluid through their Phone, Tablet and Desktop sizes. */
export function textStylesCss(theme: SiteTheme): string {
  const rules = TEXT_STYLES.map((id) => {
    const s = textStyleSpec(theme, id);
    // As variables too, so a node whose style changes at Tablet or Phone takes that style there (textStyleDecls).
    const v = `--ls-t-${id}`;
    const mk = s.heading && s.upper ? `;${v}-mk:${UPPER_MEASURE}` : '';
    return `.${ROOT_CLASS}{${v}-ff:var(${s.heading ? '--ls-heading-font' : '--ls-body-font'});${v}-fs:${fluidSize(s.phone, s.desktop, s.tablet)};${isBigHeading(id) ? `${v}-fl:${s.floor}px;` : ''}${v}-lh:${s.lineHeight};${v}-fw:${s.weight};${v}-ls:${s.tracking}em;${v}-tt:${s.upper ? 'uppercase' : 'none'}${mk}}\n.${ROOT_CLASS} .ls-t-${id}{${textStyleDecls(id)}}`;
  });
  rules.push(
    LONG_HEADING.map((l, i) => `.${ROOT_CLASS} .${LONG_CLASSES[i]}{--ls-hs:${l.size}}`).join(''),
  );
  if (theme.type.posterHeadings) {
    const p = posterSizes(theme);
    rules.push(
      `.${ROOT_CLASS} .ls-t-display.${POSTER_CLASS}{font-size:${fluidSize(p.phone, p.desktop, p.tablet)}}`,
    );
  }
  return `@layer ${BASE_LAYER}{${rules.join('\n')}}`;
}

/** The rules every site shares: the root, sections, stacks and leaves, buttons, the nav and its phone menu, fields,
 *  pictures, and motion (only where motion is wanted and allowed). A reveal follows the page's scroll; on the editor's
 *  canvas, zoomed and panned rather than scrolled, its observer plays it as an entrance (animation.md). */
export function baseCss(options: {
  motion: boolean;
  media?: boolean;
  logos?: boolean;
  itemLinks?: boolean;
  pictures?: boolean;
  editor?: boolean;
}): string {
  const R = `.${ROOT_CLASS}`;
  const rules = [
    `${R}{--ls-at:var(--ls-accent);container:${CONTAINER_NAME}/inline-size;background:var(--ls-background);color:var(--ls-text);font-family:var(--ls-body-font);font-size:var(--ls-body-size,17px);line-height:1.6;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-wrap:break-word;hyphenate-limit-chars:7 3 3}`,
    `${R} *,${R} *::before,${R} *::after{box-sizing:border-box}`,
    `${R} :where(h1,h2,h3,p,figure,ul){margin:0}`,
    `${R} .ls-sec{position:relative;padding-inline:clamp(20px,5cqi,64px)}`,
    `${R} .ls-sec>.ls-in{margin-inline:auto;width:100%;max-width:var(--ls-max,1120px);display:flex;flex-direction:column;gap:var(--ls-gap,32px);align-items:var(--ls-align,stretch);text-align:var(--ls-talign,start)}`,
    `${R} .ls-sec.ls-w-narrow{--ls-max:720px}${R} .ls-sec.ls-w-wide{--ls-max:1280px}${R} .ls-sec.ls-w-wider{--ls-max:1600px}${R} .ls-sec.ls-w-full{--ls-max:none;padding-inline:clamp(16px,2.5cqi,40px)}`,
    // A bleed box runs from the window's one edge to the other, past its section's column (the root is the container).
    `${R} .ls-sec>.ls-in>.ls-bleed{width:100cqi;max-width:none;margin-inline:calc(50% - 50cqi);align-self:center}`,
    `${R} .ls-stack{min-width:0}`,
    `${R} .ls-stack>*{min-width:0;scroll-snap-align:start}`,
    // Words break between letters only as a last resort (a word wider than its whole column). Headings, whose big
    // words are the ones that outgrow a narrow column, hyphenate first, by the page language's rules; running text
    // wraps at whole words. Never by shrinking the type. A box never grows past its column for a word it cannot hold
    // (a column that does not stretch sizes its words to their longest word): it stops at the column's edge, where
    // the word breaks. Browsers do not hyphenate a capitalised word (a name, a place), so that is the case it is for.
    // A heading hyphenates only a long word (10 letters, 4 each side): set large, a short one (soft-ware) split
    // across two lines reads as a mistake, and it fits a column on its own.
    `${R} .ls-text{white-space:pre-line;overflow-wrap:break-word;text-wrap:pretty;max-width:100%}`,
    `${R} :is(h1,h2,h3).ls-text{hyphens:auto;hyphenate-limit-chars:10 4 4;text-wrap:balance}`,
    `${R} .ls-btn,${R} .ls-link{overflow-wrap:break-word;text-wrap:balance;max-width:100%}`,
    // An address breaks only where render-html.ts `wordsHtml` lets it (after its @ or a slash, before a dot), never
    // between letters and never hyphenated: hello@ / fieldwork / .studio.
    `${R} .ls-addr{overflow-wrap:normal;word-break:normal;hyphens:manual}`,
    `${R} .ls-eq>.ls-stack>:last-child:is(.ls-btn,.ls-link,.ls-stack){margin-top:auto}`,
    `${R} a{color:inherit}`,
    `${R} .ls-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:12px 22px;border-radius:var(--ls-r-btn);font:600 16px/1.2 var(--ls-body-font);text-decoration:none;border:1.5px solid transparent;cursor:pointer;transition:transform var(--ls-hover) var(--ls-ease),background-color var(--ls-hover),color var(--ls-hover),border-color var(--ls-hover)}`,
    `${R} .ls-btn-primary{background:var(--ls-accent);color:var(--ls-accent-ink)}`,
    `${R} .ls-btn-secondary{border-color:currentColor;color:inherit;background:transparent}`,
    `${R} .ls-btn-ghost{padding-inline:0;min-height:40px;color:inherit;text-decoration:underline;text-underline-offset:4px}`,
    `${R} .ls-link{color:${ACCENT_TEXT};font-weight:600;text-decoration:underline;text-underline-offset:3px}`,
    `${R} .ls-link.ls-plain{color:inherit;text-decoration:none}`,
    // A plain link that goes somewhere (a footer column's line) is underlined under the pointer; a brand is not.
    `${R} a.ls-plain:not(.ls-has-logo,.ls-t-h3,.ls-t-display):hover{text-decoration:underline;text-underline-offset:3px}`,
    // A link's logo, left of its words and centred on their line, as tall as the line (32 to 40px), never cropped.
    `${R} .ls-has-logo{display:inline-flex;align-items:center;gap:0.5em;max-width:100%}`,
    `${R} .ls-logo{display:block;flex:none;height:clamp(32px,1.3em,40px);width:auto;max-width:160px;object-fit:contain}`,
    `${R} .ls-img{position:relative;overflow:hidden;background:var(--ls-surface);aspect-ratio:4 / 3;min-height:0}`,
    `${R} .ls-img>img,${R} .ls-img>svg{display:block;width:100%;height:100%;object-fit:var(--ls-fit,cover)}`,
    // An icon (and its tile) keeps its own size wherever it sits: a row or grid that stretches its children (a card
    // turned Side by Side) neither stretches it to the words' height nor squeezes it narrower; it sits at their top.
    `${R} .ls-icon{display:inline-grid;place-items:center;width:fit-content;height:fit-content;flex:none;color:var(--ls-accent)}`,
    `${R} .ls-icon>svg{width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}`,
    `${R} .ls-rule{border:0;border-top:1px solid var(--ls-border);width:100%;margin:0}`,
    `${R} .ls-nav{display:flex;align-items:center;gap:28px;font-weight:500}`,
    `${R} .ls-nav-links{display:var(--ls-nav-links,flex);flex-wrap:wrap;align-items:center;gap:inherit}`,
    `${R} .ls-nav a{text-decoration:none}`,
    `${R} .ls-nav a[aria-current]{text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:2px}`,
    `${R} .ls-nav-drop{position:relative;display:flex;align-items:center}`,
    `${R} .ls-nav-drop>a{display:inline-flex;align-items:center;gap:4px}`,
    `${R} .ls-nav-chev{width:14px;height:14px;opacity:0.7;transition:transform 160ms ease-out}`,
    `${R} .ls-nav-sub{position:absolute;left:-12px;top:100%;z-index:6;min-width:200px;display:flex;flex-direction:column;padding:8px;margin-top:8px;background:var(--ls-background);color:var(--ls-text);border:1px solid var(--ls-border);border-radius:var(--ls-r);box-shadow:0 12px 32px rgb(0 0 0 / 0.14);font-weight:400;opacity:0;visibility:hidden;transform:translateY(-4px);transition:opacity 160ms ease-out,transform 160ms ease-out,visibility 0s linear 160ms}`,
    `${R} .ls-nav-sub::before{content:"";position:absolute;left:0;right:0;top:-10px;height:10px}`,
    `${R} .ls-nav-drop:hover>.ls-nav-sub,${R} .ls-nav-drop:focus-within>.ls-nav-sub{opacity:1;visibility:visible;transform:none;transition:opacity 160ms ease-out,transform 160ms ease-out,visibility 0s}`,
    `${R} .ls-nav-drop:hover .ls-nav-chev,${R} .ls-nav-drop:focus-within .ls-nav-chev{transform:rotate(180deg)}`,
    `${R} .ls-nav-sub a{padding:10px 12px;border-radius:var(--ls-r-sm);white-space:nowrap}`,
    `${R} .ls-nav-sub a:hover{background:color-mix(in srgb,var(--ls-text) 6%,transparent)}`,
    `${R} .ls-nav-sub .ls-nav-d2{padding-left:28px}`,
    `${R} .ls-nav-sub .ls-nav-d3{padding-left:44px}`,
    `${R} .ls-menu-links .ls-nav-d1{padding-left:28px}`,
    `${R} .ls-menu-links .ls-nav-d2{padding-left:44px}`,
    `${R} .ls-menu-links .ls-nav-d3{padding-left:60px}`,
    `@media (prefers-reduced-motion: reduce){${R} .ls-nav-sub,${R} .ls-nav-chev{transition:none}}`,
    `${R} .ls-menu{display:var(--ls-nav-menu,none);position:relative}`,
    `${R} .ls-menu>summary{list-style:none;cursor:pointer;display:grid;place-items:center;width:44px;height:44px;border-radius:var(--ls-r-sm);border:1px solid var(--ls-border)}`,
    `${R} .ls-menu>summary::-webkit-details-marker{display:none}`,
    `${R} .ls-menu>summary svg{width:22px;height:22px}`,
    `${R} .ls-menu-links{position:absolute;right:0;top:52px;z-index:5;min-width:200px;display:flex;flex-direction:column;padding:8px;background:var(--ls-background);color:var(--ls-text);border:1px solid var(--ls-border);border-radius:var(--ls-r);box-shadow:0 12px 32px rgb(0 0 0 / 0.14)}`,
    `${R} .ls-menu-links a{padding:12px;text-decoration:none;border-radius:var(--ls-r-sm)}`,
    // A header's buttons hidden from its row, at its menu's foot only at the widths that hide them (render-html.ts
    // menuButtonsHtml); the Phone rules follow Tablet's, so a button shown again at Phone leaves the menu there.
    `${R} .ls-menu-acts{display:none;flex-direction:column;gap:8px;margin-top:8px;padding-top:12px;border-top:1px solid var(--ls-border)}`,
    `${R} .ls-menu-links .ls-menu-acts>.ls-btn{display:none;width:100%;padding:12px 22px}`,
    `${R} .ls-menu-links .ls-menu-acts>.ls-btn-ghost{padding-inline:0}`,
    `${atMost('tablet')}{${R} .ls-menu-acts:has(>.ls-ma-t){display:flex}${R} .ls-menu-links .ls-menu-acts>.ls-ma-t{display:flex}}`,
    `${atMost('phone')}{${R} .ls-nav{--ls-nav-links:none;--ls-nav-menu:block}${R} .ls-menu-acts{display:none}${R} .ls-menu-acts:has(>.ls-ma-p){display:flex}${R} .ls-menu-links .ls-menu-acts>.ls-btn{display:none}${R} .ls-menu-links .ls-menu-acts>.ls-ma-p{display:flex}}`,
    `${R} .ls-field{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600;width:100%}`,
    `${R} .ls-field :where(input,textarea,select){font:400 16px/1.4 var(--ls-body-font);padding:13px 16px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);background:var(--ls-background);color:var(--ls-text);width:100%}`,
    `${R} .ls-field textarea{min-height:120px;resize:vertical}`,
    `${R} .ls-wordmark{text-decoration:none}`,
    ...backdropBaseRules(R, CONTAINER_NAME),
    // Logos, ruled walls and marquees, only on a page that draws one (render-logo.ts).
    ...(options.logos
      ? logoBaseRules(R, CONTAINER_NAME, BREAKPOINT_MAX_WIDTH.phone, options.motion)
      : []),
    // Videos and embeds, only on a page that draws one (media-css.ts).
    ...(options.media ? mediaRules(R, CONTAINER_NAME, options) : []),
    // A picture shown whole, or kept to a part, only on a page that draws one (pictures.ts).
    ...(options.pictures ? pictureRules(R) : []),
    // A Work project's link, only on a page that draws one (item-link.ts).
    ...(options.itemLinks ? itemLinkRules(R, options.motion) : []),
  ];
  rules.push(...patternBaseRules(R));
  if (options.motion) rules.push(...fillBaseRules(R));
  if (options.motion) {
    rules.push(
      `@media (prefers-reduced-motion: no-preference){${R} .ls-btn:hover{transform:translateY(-2px)}${options.editor ? `@media screen{${R}.${ANIM_READY_CLASS} .ls-reveal:not(.${ANIM_IN_CLASS}):not(.${ANIM_SEEN_CLASS}){opacity:0!important}}${R} .ls-reveal.${ANIM_IN_CLASS}{animation:ls-rise var(--ls-motion) var(--ls-ease) backwards}` : `@supports (animation-timeline: view()){${R} .ls-reveal{animation:ls-rise linear both;animation-timeline:view();animation-range:entry 0% entry 60%}}`}}`,
      `@keyframes ls-rise{from{opacity:0;transform:translateY(var(--ls-rise))}to{transform:none}}`,
    );
  }
  return `@layer ${BASE_LAYER}{${rules.join('\n')}}`;
}

/** Labels of the text styles in their order, for pickers. */
export const TEXT_STYLE_OPTIONS = TEXT_STYLES.map((id) => ({ id, label: TEXT_STYLE_LABELS[id] }));
