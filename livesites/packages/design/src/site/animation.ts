// A node's own animation (docs/specs/030-site/animation.md): its entrance as it scrolls into view and its hover, as
// data attributes on its element, custom properties in its own rule, and the shared rules a page that animates
// carries. The same for the editor's frames and the published page; nothing here hides a node by CSS alone (only
// under `.ls-anim-ready`, which the published page's script, Preview or the editor's canvas puts on the root). Pure.
import { MOTION_SPECS } from './theme';
import {
  ANIM_EASINGS,
  ANIM_EFFECTS,
  HOVER_EFFECTS,
  type AnimEasing,
  type AnimEffect,
  type HoverEffect,
  type NodeProps,
  type NodeType,
  type SiteAnim,
  type SiteNode,
  type SiteTheme,
} from './types';

export const ANIM_LABELS: Readonly<Record<AnimEffect, string>> = {
  fade: 'Fade',
  'fade-up': 'Fade Up',
  'fade-down': 'Fade Down',
  'fade-left': 'Fade Left',
  'fade-right': 'Fade Right',
  'zoom-in': 'Zoom In',
  'zoom-out': 'Zoom Out',
  'blur-in': 'Blur In',
  'slide-up': 'Slide Up',
  flip: 'Flip',
  rise: 'Rise',
};

export const EASING_LABELS: Readonly<Record<AnimEasing, string>> = {
  smooth: 'Smooth',
  bouncy: 'Bouncy',
  snappy: 'Snappy',
  linear: 'Linear',
};

/** Each easing as CSS. */
export const EASING_CURVES: Readonly<Record<AnimEasing, string>> = {
  smooth: 'cubic-bezier(0.22, 1, 0.36, 1)',
  bouncy: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  snappy: 'cubic-bezier(0.2, 0, 0, 1)',
  linear: 'linear',
};

export const HOVER_LABELS: Readonly<Record<HoverEffect, string>> = {
  lift: 'Lift',
  grow: 'Grow',
  glow: 'Glow',
  tilt: 'Tilt',
};

/** The bounds of an animation's timings, in ms. */
export const ANIM_LIMITS = {
  duration: [100, 3000],
  delay: [0, 3000],
  stagger: [20, 1000],
} as const;

/** The most children (or a Rise heading's words) that play in turn; the rest start with the last of them. */
export const MAX_STAGGERED = 12;
/** A Rise heading's words, this many ms apart when its animation sets no stagger. */
export const RISE_STEP_MS = 60;

/** The node types that may stagger their children, and those that may carry a hover. */
export const STAGGER_TYPES: readonly NodeType[] = ['section', 'stack'];
export const HOVER_TYPES: readonly NodeType[] = ['button', 'image', 'stack'];

/** The class the published page's script (or Preview, or the editor's canvas) puts on the root once it runs: only then
 *  does a node wait. */
export const ANIM_READY_CLASS = 'ls-anim-ready';
/** A node playing its entrance. */
export const ANIM_IN_CLASS = 'ls-a-in';
/** A node shown as it is: in view when the page loaded, so never hidden (animation.md "The first screen"). */
export const ANIM_SEEN_CLASS = 'ls-a-seen';
/** An editor frame's root under the editor's own Reduce Motion, which the system's media query cannot see: the site's
 *  motion stands still (animation.md "The editor and Preview"). */
export const STILL_CLASS = 'ls-still';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const ms = (v: unknown, [lo, hi]: readonly [number, number]) =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.round(Math.max(lo, Math.min(hi, v)))
    : undefined;

/** A stored or incoming animation, what is valid kept; undefined for none. */
export function parseAnim(v: unknown): SiteAnim | undefined {
  if (!isRecord(v) || !(ANIM_EFFECTS as readonly unknown[]).includes(v.effect)) return undefined;
  const out: SiteAnim = { effect: v.effect as AnimEffect };
  const duration = ms(v.duration, ANIM_LIMITS.duration);
  if (duration !== undefined) out.duration = duration;
  const delay = ms(v.delay, ANIM_LIMITS.delay);
  if (delay) out.delay = delay;
  if ((ANIM_EASINGS as readonly unknown[]).includes(v.easing)) out.easing = v.easing as AnimEasing;
  if (v.repeat === true) out.repeat = true;
  const stagger = ms(v.stagger, ANIM_LIMITS.stagger);
  if (stagger !== undefined) out.stagger = stagger;
  return out;
}

export function parseHover(v: unknown): HoverEffect | undefined {
  return (HOVER_EFFECTS as readonly unknown[]).includes(v) ? (v as HoverEffect) : undefined;
}

/** The theme's default timing for an entrance: its Motion's, Calm's when the Motion is None. */
export function themeAnimTiming(theme: Pick<SiteTheme, 'motion'>): {
  duration: number;
  easing: string;
} {
  const m = MOTION_SPECS[theme.motion === 'none' ? 'calm' : theme.motion];
  return { duration: m.duration, easing: m.easing };
}

/** The text styles drawn as headings, whose words Rise plays one by one. */
const HEADING_STYLES = new Set(['display', 'h1', 'h2', 'h3']);

/** Whether a text node's words rise one by one: Rise on a heading. */
export const risesByWord = (node: Pick<SiteNode, 'type' | 'props'>) =>
  node.type === 'text' &&
  node.props.anim?.effect === 'rise' &&
  HEADING_STYLES.has(node.props.textStyle ?? 'body');

/** Whether a node's children (or a Rise heading's words) play in turn rather than the node itself. */
export const playsEach = (node: Pick<SiteNode, 'type' | 'props'>) =>
  risesByWord(node) ||
  (node.props.anim?.stagger !== undefined && STAGGER_TYPES.includes(node.type));

/** A node's animation and hover attributes, each led by a space; empty for none. */
export function animAttrs(node: Pick<SiteNode, 'type' | 'props'>): string {
  const a = node.props.anim;
  let out = '';
  if (a) {
    out += ` data-anim="${a.effect}"`;
    if (playsEach(node)) out += ' data-anim-each';
    if (a.repeat) out += ' data-anim-repeat';
  }
  if (node.props.hover && HOVER_TYPES.includes(node.type))
    out += ` data-hover="${node.props.hover}"`;
  return out;
}

/** A Rise heading's words, each a span of its own (the spaces between kept as they are). */
export function riseWordsHtml(text: string, word: (w: string) => string): string {
  return text
    .split(/(\s+)/)
    .map((part, i) => (i % 2 ? part : part ? `<span class="ls-w">${word(part)}</span>` : ''))
    .join('');
}

/** How many of a node's children (or words) play in turn. */
function eachCount(node: SiteNode): number {
  if (risesByWord(node)) return (node.props.text ?? '').split(/\s+/).filter(Boolean).length;
  return (node.children ?? []).length;
}

/** A node's own animation rules: its timings as custom properties (every one written, so a node never takes its
 *  parent's), and each child's or word's place in turn. Empty for a node with no animation. */
export function animNodeRules(node: SiteNode): string[] {
  const a = node.props.anim;
  if (!a) return [];
  const sel = `.n-${node.id}`;
  const step = playsEach(node) ? (a.stagger ?? RISE_STEP_MS) : 0;
  const rules = [
    `${sel}{--ls-a-dur:${a.duration !== undefined ? `${a.duration}ms` : 'var(--ls-a-dur0)'};--ls-a-delay:${a.delay ?? 0}ms;--ls-a-ease:${a.easing ? EASING_CURVES[a.easing] : 'var(--ls-a-ease0)'};--ls-a-step:${step}ms}`,
  ];
  if (!playsEach(node)) return rules;
  const kids = node.type === 'section' ? `${sel}>.ls-in>:nth-child(` : `${sel}>:nth-child(`;
  const of = node.type === 'stack' ? ' of :not(.ls-bg)' : '';
  const n = Math.min(eachCount(node), MAX_STAGGERED);
  for (let k = 2; k <= n; k += 1) rules.push(`${kids}${k}${of}){--ls-a-i:${k - 1}}`);
  if (eachCount(node) > MAX_STAGGERED)
    rules.push(`${kids}n+${MAX_STAGGERED + 1}${of}){--ls-a-i:${MAX_STAGGERED - 1}}`);
  return rules;
}

/** Whether any node of a tree animates or has a hover. */
export function treeAnimates(node: SiteNode): boolean {
  return !!node.props.anim || !!node.props.hover || (node.children ?? []).some(treeAnimates);
}

/** Where each entrance starts from. */
const FROM: Readonly<Record<AnimEffect, string>> = {
  fade: 'none',
  'fade-up': 'translateY(24px)',
  'fade-down': 'translateY(-24px)',
  'fade-left': 'translateX(40px)',
  'fade-right': 'translateX(-40px)',
  'zoom-in': 'scale(0.9)',
  'zoom-out': 'scale(1.1)',
  'blur-in': 'none',
  'slide-up': 'translateY(72px)',
  flip: 'perspective(800px) rotateX(-70deg)',
  rise: 'translateY(40px)',
};

/** What a hover eases: its movement and shadow, and the colours a button's own hover changes. The editor's canvas
 *  writes it after its outline's own transition (SiteFrame's chrome), which would otherwise replace it. */
export const HOVER_TRANSITION =
  'translate 250ms var(--ls-a-ease0),scale 250ms var(--ls-a-ease0),transform 250ms var(--ls-a-ease0),box-shadow 250ms var(--ls-a-ease0),background-color var(--ls-hover),color var(--ls-hover),border-color var(--ls-hover)';

/** The shared rules a page with animated nodes carries, in the base layer: the theme's default timing, each effect's
 *  starting point, the waiting and playing states, reduced motion, and hovers. The same for the editor's canvas and
 *  the published page (animation.md "The editor and Preview"). */
export function animationCss(
  theme: Pick<SiteTheme, 'motion'>,
  options: { root: string; layer: string },
): string {
  const R = options.root;
  const t = themeAnimTiming(theme);
  // The targets: a node itself, or each child of one that plays them in turn (a Rise heading's words).
  const targets = (state: string, ready = '') =>
    [
      `${R}${ready} [data-anim]:not([data-anim-each])${state}`,
      `${R}${ready} .ls-stack[data-anim-each]${state}>:not(.ls-bg)`,
      `${R}${ready} .ls-sec[data-anim-each]${state}>.ls-in>*`,
      `${R}${ready} .ls-text[data-anim-each]${state}>*`,
    ].join(',');
  const rules = [
    `${R}{--ls-a-dur0:${t.duration}ms;--ls-a-ease0:${t.easing}}`,
    `${R} [data-anim]{--ls-a-from:none;--ls-a-blur:none;--ls-a-i:0}`,
    ...ANIM_EFFECTS.filter((e) => FROM[e] !== 'none').map(
      (e) => `${R} [data-anim="${e}"]{--ls-a-from:${FROM[e]}}`,
    ),
    `${R} [data-anim="rise"][data-anim-each]{--ls-a-from:translateY(0.6em)}`,
    `${R} [data-anim="blur-in"]{--ls-a-blur:blur(12px)}`,
    `${R} .ls-w{display:inline-block}`,
    // Waiting, a node is transparent over its own Opacity (an unlayered node rule); it then fades in to that opacity:
    // the keyframe names no end opacity.
    `@media screen{${targets(`:not(.${ANIM_IN_CLASS}):not(.${ANIM_SEEN_CLASS})`, `.${ANIM_READY_CLASS}`)}{opacity:0!important}}`,
    `${targets(`.${ANIM_IN_CLASS}`)}{animation:ls-a var(--ls-a-dur) var(--ls-a-ease) calc(var(--ls-a-delay) + var(--ls-a-i) * var(--ls-a-step)) backwards}`,
    `${R} [data-anim="flip"]:not([data-anim-each]),${R} [data-anim="flip"][data-anim-each]>*{transform-origin:50% 0}`,
    `@keyframes ls-a{from{opacity:0;transform:var(--ls-a-from);filter:var(--ls-a-blur)}}`,
    // Reduced motion: nothing moves; each entrance is a plain, short fade with no wait (animation.md).
    `@media (prefers-reduced-motion: reduce){${R} [data-anim]{--ls-a-from:none!important;--ls-a-blur:none!important;--ls-a-dur:200ms!important;--ls-a-delay:0ms!important;--ls-a-step:0ms!important;--ls-a-ease:linear!important}}`,
  ];
  rules.push(
    `@media (hover: hover){${R} [data-hover]{transition:${HOVER_TRANSITION}}${R} [data-hover="glow"]:hover{box-shadow:0 0 0 3px color-mix(in srgb,var(--ls-accent) 28%,transparent),0 12px 32px -10px color-mix(in srgb,var(--ls-accent) 60%,transparent)}}`,
    `@media (hover: hover) and (prefers-reduced-motion: no-preference){${R} [data-hover="lift"]:hover{translate:0 -4px;box-shadow:0 14px 30px -14px rgb(0 0 0 / 0.35)}${R} [data-hover="grow"]:hover{scale:1.03}${R} [data-hover="tilt"]:hover{transform:perspective(700px) rotateX(4deg) rotateY(-5deg)}}`,
  );
  return `@layer ${options.layer}{${rules.join('\n')}}`;
}

/** The props a node's Motion group edits, for copying between nodes (Swap Layout, carryMotion). */
export const MOTION_KEYS = [
  'anim',
  'hover',
  'reveal',
] as const satisfies readonly (keyof NodeProps)[];

/** Takes a patch's Motion props out of it, for Desktop's base: they are the same at every size. Null for none. */
export function splitMotion(patch: NodeProps): NodeProps | null {
  const out: NodeProps = {};
  for (const k of MOTION_KEYS)
    if (k in patch) {
      Object.assign(out, { [k]: patch[k] });
      delete patch[k];
    }
  return Object.keys(out).length ? out : null;
}
