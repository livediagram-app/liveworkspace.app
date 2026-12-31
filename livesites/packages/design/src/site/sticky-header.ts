// A header that stays in view as visitors scroll (docs/specs/030-site/section-library.md "A header that stays in
// view"): one row stays, slimmer once the page moves. What the header gives up in padding it takes back as margin
// under it, over exactly as many pixels of scroll, so nothing on the page moves. All in CSS on the page's own scroll;
// the script (header-script.ts) only closes the phone menu and fits a header whose words wrap. Absent, `sticky` is
// off and nothing here is written.
import { resolveProps } from './breakpoints';
import {
  atMost,
  effectiveLayout,
  nodeClass,
  ROOT_CLASS,
  sectionSpacingPx,
  spacePx,
} from './render-css';
import { BREAKPOINT_MAX_WIDTH, BREAKPOINTS, type Breakpoint, type SiteNode } from './types';

export const STICKY_CLASS = 'ls-stick';
const TWO_ROWS_CLASS = 'ls-stick-2';

/** The row that stays: its content's height (a button on Desktop and Tablet, the menu on a phone) and what it keeps
 *  above and below it once slim, px. 64 on Desktop and Tablet, 56 on a phone. */
const ROW = { desktop: 48, tablet: 48, phone: 44 } as const;
const SLIM_PAD = { desktop: 8, tablet: 8, phone: 6 } as const;
/** A pill once slim: what is left round the bar and inside it. 74 on Desktop and Tablet, 60 on a phone. */
const PILL_PAD = { desktop: 5, tablet: 5, phone: 4 } as const;
const PILL_BAR_PAD = { desktop: 0, tablet: 0, phone: 4 } as const;
const PILL_HEIGHT = { desktop: 74, tablet: 74, phone: 60 } as const;
/** A links row that stays alone: its height, and the room kept over and under it. */
const LINKS_ROW = 27.2;
const LINKS_OVER = 18;
const LINKS_UNDER = 20;
/** What a jump link leaves between the header and the heading it goes to. */
const JUMP_ROOM = 16;

/** The header's bar: its first group shown. */
const barOf = (root: SiteNode): SiteNode | undefined =>
  root.children?.find((c) => c.type === 'stack' && !c.props.hidden);

const isPill = (root: SiteNode) => barOf(root)?.props.radius === 'pill';

/** The parts over the links where the links have a row of their own at `bp` (Centred, Two Rows), else null. */
function rowsOver(root: SiteNode, bp: Breakpoint): SiteNode[] | null {
  const bar = barOf(root);
  if (!bar || effectiveLayout(bar, bp).direction !== 'column') return null;
  const shown = (bar.children ?? []).filter((c) => !resolveProps(c, bp).hidden);
  const at = shown.findIndex((c) => c.type === 'nav');
  return at > 0 ? shown.slice(0, at) : null;
}

/** A part's height as CSS, from what it is: its words' one line, a logo beside them, a button, a rule. */
function heightOf(n: SiteNode, bp: Breakpoint): string {
  const p = resolveProps(n, bp);
  switch (n.type) {
    case 'button':
      return '48px';
    case 'divider':
      return '1px';
    case 'text':
    case 'link': {
      const v = `--ls-t-${p.textStyle ?? 'body'}`;
      const line = `var(${v}-fs)*var(${v}-lh)`;
      return n.type === 'link' && p.src
        ? `max(${line},clamp(32px,var(${v}-fs)*1.3,40px))`
        : `calc(${line})`;
    }
    case 'stack': {
      const kids = (n.children ?? []).filter((c) => !resolveProps(c, bp).hidden);
      const pad = 2 * spacePx(p.padding, bp);
      const each = kids.map((c) => heightOf(c, bp));
      if (!each.length) return `${pad}px`;
      const gaps = spacePx(p.gap ?? 'md', bp) * (each.length - 1);
      return effectiveLayout(n, bp).direction === 'column'
        ? `calc(${each.join(' + ')} + ${pad + gaps}px)`
        : `calc(max(${each.join(',')},0px) + ${pad}px)`;
    }
    default:
      return '40px';
  }
}

type Slim = { top: string; over: number; under: number; bar: number; margin: number; edge: string };

/** What the header slims to at `bp`: its place at the window's top, its padding, and the margin that makes it up. */
function slimAt(root: SiteNode, bp: Breakpoint): Slim {
  const pad = sectionSpacingPx(resolveProps(root, bp).spacing, bp);
  const bar = barOf(root);
  const barPad = bar ? spacePx(resolveProps(bar, bp).padding, bp) : 0;
  const rows = rowsOver(root, bp);
  if (rows && bar) {
    const gap = spacePx(resolveProps(bar, bp).gap ?? 'md', bp);
    const under = Math.min(pad, LINKS_UNDER);
    // The first row scrolls off: the header sticks with it above the window's top, the links' own room left.
    const off = `${rows.map((r) => heightOf(r, bp)).join(' + ')} + ${pad + barPad + gap * rows.length - LINKS_OVER}px`;
    return {
      top: `calc(-1*(${off}))`,
      over: pad,
      under,
      bar: barPad,
      margin: pad - under,
      edge: `calc(${off})`,
    };
  }
  const slim = Math.min(pad, isPill(root) ? PILL_PAD[bp] : SLIM_PAD[bp]);
  const slimBar = isPill(root) ? Math.min(barPad, PILL_BAR_PAD[bp]) : barPad;
  return {
    top: '0px',
    over: slim,
    under: slim,
    bar: slimBar,
    margin: 2 * (pad - slim + barPad - slimBar),
    edge: '0px',
  };
}

/** A sticky header's classes, after its own; empty for one that scrolls away. */
export function stickyClasses(root: SiteNode): string {
  if (!root.props.sticky) return '';
  return ` ${STICKY_CLASS}${rowsOver(root, 'desktop') ? ` ${TWO_ROWS_CLASS}` : ''}`;
}

/** The header's own numbers at each size, as the variables its rules read: only those its layout uses. */
function slimCss(root: SiteNode): string {
  const sel = `.${nodeClass(root.id)}`;
  const two = !!rowsOver(root, 'desktop');
  const pill = isPill(root);
  const decls = (bp: Breakpoint) => {
    const s = slimAt(root, bp);
    return [
      two ? `--ls-st:${s.top};--ls-se:${s.edge}` : '',
      `--ls-so:${s.over}px`,
      two ? `--ls-su:${s.under}px` : '',
      pill ? `--ls-sb:${s.bar}px` : '',
      `--ls-sm:${s.margin}px`,
    ]
      .filter(Boolean)
      .join(';');
  };
  const [desktop, tablet, phone] = BREAKPOINTS.map(decls);
  return [
    `${sel}{${desktop}}`,
    tablet === desktop ? '' : `${atMost('tablet')}{${sel}{${tablet}}}`,
    phone === tablet ? '' : `${atMost('phone')}{${sel}{${phone}}}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** How tall the header is once slim, px: what a jump link and a column that sticks under it clear. */
export function stuckHeight(root: SiteNode, bp: Breakpoint): number {
  if (rowsOver(root, bp)) return Math.round(LINKS_OVER + LINKS_ROW + slimAt(root, bp).under);
  if (isPill(root)) return PILL_HEIGHT[bp];
  return ROW[bp] + 2 * slimAt(root, bp).over;
}

/** Every rule a page with a sticky header adds, after the shared and connected ones and before the nodes' own (a header's
 *  own background wins over the page's here). Only what its layout uses: a page's CSS is small, and every page carries
 *  its header. The editor's canvas is zoomed and panned rather than scrolled, so it takes only the height at rest.
 *  `columns`: the page draws a column that sticks on its own (a Docs section's, a Split form's), which stops under it. */
export function stickyHeaderCss(
  root: SiteNode,
  options: { editor?: boolean; columns?: boolean } = {},
): string {
  if (!root.props.sticky) return '';
  const S = `.${STICKY_CLASS}`;
  const pill = isPill(root);
  const two = !!rowsOver(root, 'desktop');
  const least = (px: number) => `${S}>.ls-in{min-height:${px}px;justify-content:center}`;
  const rest = pill
    ? ''
    : `${two ? '' : least(ROW.desktop)}${atMost('phone')}{${least(ROW.phone)}}`;
  if (options.editor) return rest;
  // Past the header, over whatever scrolls beneath: a solid ground, and a hairline or (a pill) a shadow.
  const bar = `${S}>.ls-in>.ls-stack`;
  const shadow = `box-shadow:${pill ? '0 6px 24px rgb(0 0 0/.16)' : '0 1px 0 var(--ls-border)'}`;
  const slimRange = '0px max(1px,var(--ls-sm))';
  const edgeRange = two ? 'var(--ls-se) calc(var(--ls-se) + 8px)' : '0px 8px';
  const plays = (name: string) =>
    `animation:${name} linear both,ls-edge linear both;animation-timeline:scroll(root);animation-range:${slimRange},${edgeRange}`;
  const rules = [
    rest,
    `${S}{position:sticky;top:${two ? 'var(--ls-st)' : '0'};z-index:20;${pill ? '' : `background:var(--ls-background);${shadow}`}}`,
    pill ? `${bar}{${shadow}}` : '',
    `${S} .ls-menu-links{max-height:calc(100dvh - 84px);overflow-y:auto;overscroll-behavior:contain}`,
    `@supports (animation-timeline:scroll()){${
      pill
        ? `${S}{animation:ls-slim linear both;animation-timeline:scroll(root);animation-range:${slimRange}}${bar}{${plays('ls-slim-bar')}}`
        : `${S}{${plays('ls-slim')}}`
    }}`,
    `@media (prefers-reduced-motion:reduce){${pill ? `${S},${bar}` : S}{animation-timing-function:steps(1)}}`,
    `@keyframes ls-slim{to{padding-block:var(--ls-so)${two ? ' var(--ls-su)' : ''};margin-bottom:var(--ls-sm)}}`,
    pill ? '@keyframes ls-slim-bar{to{padding-block:var(--ls-sb)}}' : '',
    '@keyframes ls-edge{from{box-shadow:none}}',
    `@media print{${S}{position:static}}`,
    options.columns
      ? `.${ROOT_CLASS} .ls-cx-side,.${ROOT_CLASS} .ls-cx-form-split>.ls-cx-form-head{top:calc(24px + var(--ls-hd))}`
      : '',
  ];
  // A jump link and the keyboard's focus stop clear of it.
  const [desktop, phone] = [stuckHeight(root, 'desktop'), stuckHeight(root, 'phone')];
  const page = `html{--ls-hd:${desktop}px;scroll-padding-top:calc(var(--ls-hd) + ${JUMP_ROOM}px)}${
    phone === desktop
      ? ''
      : `@media (max-width:${BREAKPOINT_MAX_WIDTH.phone}px){html{--ls-hd:${phone}px}}`
  }`;
  return `${rules.filter(Boolean).join('')}${page}\n${slimCss(root)}`;
}
