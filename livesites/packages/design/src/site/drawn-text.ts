// What a section's words and icons are painted in, and what they are painted on (docs/specs/030-site/site-model.md
// "Contrast check"): the section's tree walked at Desktop, Tablet and Phone with the very declarations the page is
// drawn from (render-css.ts `paintDecls`, render-backdrop.ts), each `var(--ls-*)` followed down the tree as a browser
// follows it. A colour is kept as the root variable it comes from, never as a hex, so a section is walked once and a
// theme edit only looks its few pairs up again (site-contrast.ts). A picture, video, gradient or design has no one
// colour: what sits straight on it is left out. Pure.
import { resolveProps } from './breakpoints';
import { isConnectedKind } from './connected';
import { groundOf } from './fills';
import {
  backdropInkDecls,
  backdropRestoreDecls,
  backdropSavedDecls,
  boxesWithGround,
  hasBackdrop,
} from './render-backdrop';
import { hiddenEverywhere, paintDecls } from './render-css';
import { safeSrc } from './render-html';
import { isLogo, logoShows } from './render-logo';
import {
  BREAKPOINTS,
  type Breakpoint,
  type ColourRef,
  type NodeProps,
  type SectionKind,
  type SiteNode,
  type TextStyleId,
} from './types';

/** A colour as it is reached: a page root variable (`text`, `band-at`), a raw colour, or one colour laid over another
 *  `t` of the way (a see-through colour, a node's opacity). `key` is equal for equal colours. */
export type Paint =
  | { key: string; root: string }
  | { key: string; hex: string }
  | { key: string; under: Paint; over: Paint; t: number };

/** Which of the page's band rules apply (render-page.ts): none, a dark theme's own (`header`), or the dark palette
 *  drawn on a light theme (`swap`: a band's text and background colours swap too). */
export type BandRules = 'plain' | 'header' | 'swap';

/** What is judged: small or large by its text style, or a mark (an icon). */
export type DrawnSize = TextStyleId | 'mark';

export type DrawnUse = {
  node: SiteNode;
  /** What it says, or null for an icon. */
  words: string | null;
  bp: Breakpoint;
  /** Whether the node's own `color` paints it (a form box's typed words take the theme's). */
  own: boolean;
  /** `ref` in its place on its ground as the pair it would be, or null where that can't be known. */
  inked: (ref: ColourRef) => { fg: Paint; bg: Paint } | null;
};

/** One pair of colours at one size, with everything in the section drawn in it. */
export type DrawnPair = { fg: Paint; bg: Paint; size: DrawnSize; bp: Breakpoint; uses: DrawnUse[] };

/** A role under a band's swapped colours is another variable at the root of this walk (site-contrast.ts gives both). */
export const SWAP = 'swap-';

const rootPaint = (name: string): Paint => ({ key: `$${name}`, root: name });
const hexPaint = (hex: string): Paint => ({ key: hex, hex });
function mixPaint(under: Paint, over: Paint, t: number): Paint {
  if (t >= 1 || under.key === over.key) return over;
  return { key: `(${under.key},${over.key},${t})`, under, over, t };
}

/** A colour that may be see-through; its paint null where it is set but can't be known from the theme's colours. */
type Tint = { paint: Paint | null; alpha: number };

type Env = {
  /** The element's custom properties, its parents' under them. */
  vars: Record<string, Tint | null>;
  color: Tint | null;
  /** The colour behind it, or null where it is a picture or can't be known. */
  ground: Paint | null;
  /** The see-through boxes it is in, outermost first: what each lies on, and how much of it shows. */
  veils: readonly { behind: Paint | null; t: number }[];
};

const ROOT_VARS = [
  'background',
  'surface',
  'text',
  'muted',
  'accent',
  'accent-ink',
  'border',
  'band-accent',
  'band-accent-ink',
  'band-at',
  'tint-light-text',
  'tint-light-muted',
  'tint-light-accent',
  'tint-light-accent-ink',
  'tint-light-border',
  'tint-light-surface',
];
const COLOUR_VAR =
  /^--ls-(?:o-)?(?:background|surface|text|muted|accent|accent-ink|border|at|atl|band-accent|band-accent-ink|band-at|btn-ink|own-ink)$/;
const solid = (paint: Paint): Tint => ({ paint, alpha: 1 });

function rootEnv(): Env {
  const vars: Env['vars'] = Object.create(null) as Env['vars'];
  for (const r of ROOT_VARS) vars[`--ls-${r}`] = solid(rootPaint(r));
  vars['--ls-at'] = vars['--ls-accent']!;
  vars['--ls-tint-accent'] = vars['--ls-accent']!;
  vars['--ls-tint-ink'] = vars['--ls-accent-ink']!;
  // Picked for each design's own colours (site-designs.ts designAccent), and handed on to a card inside one.
  vars['--ls-design-accent'] = { paint: null, alpha: 1 };
  return { vars, color: vars['--ls-text']!, ground: rootPaint('background'), veils: [] };
}

type Decls = Record<string, string>;

const VAR = /^var\((--[\w-]+)(?:,(.*))?\)$/;
const VEIL = /^color-mix\(in srgb,(.*) ([\d.]+)%,transparent\)$/;

/** A colour's declared value, read with `get` for its variables. Null: not one colour, or not set. */
function readColour(value: string, get: (name: string) => Tint | null): Tint | null {
  const ref = VAR.exec(value);
  if (ref) return get(ref[1]!) ?? (ref[2] ? readColour(ref[2], get) : null);
  const veil = VEIL.exec(value);
  if (veil) {
    const of = readColour(veil[1]!, get);
    return of && { paint: of.paint, alpha: (of.alpha * Number(veil[2])) / 100 };
  }
  if (value === '#fff') return solid(hexPaint('#ffffff'));
  if (value === '#111') return solid(hexPaint('#111111'));
  return /^#[0-9a-f]{6}$/i.test(value) ? solid(hexPaint(value.toLowerCase())) : null;
}

/** The element's custom properties: its own declarations read against each other, as a browser reads them, over
 *  its parent's. None the page draws refer to each other in a circle (palette-circles.test.ts). */
function varsOf(decls: Decls, parent: Env['vars']): Env['vars'] {
  const names = Object.keys(decls).filter((k) => COLOUR_VAR.test(k));
  if (!names.length) return parent;
  const vars = Object.create(parent) as Env['vars'];
  const own = new Set(names);
  const get = (name: string): Tint | null => {
    if (!own.has(name)) return vars[name] ?? null;
    own.delete(name);
    const value = decls[name]!;
    vars[name] = value === 'inherit' ? (parent[name] ?? null) : readColour(value, get);
    return vars[name]!;
  };
  for (const name of names) get(name);
  return vars;
}

const lay = (ground: Paint | null, over: Tint | null): Paint | null =>
  !over?.paint
    ? null
    : over.alpha >= 1
      ? over.paint
      : ground && mixPaint(ground, over.paint, over.alpha);

/** What a node's class draws before its own properties (render-css.ts `baseCss`). */
function classDecls(node: SiteNode): Decls {
  switch (node.type) {
    case 'button':
      // Its variant's class is its Desktop one's (render-html.ts).
      return (node.props.variant ?? 'primary') === 'primary'
        ? {
            background: 'var(--ls-accent)',
            color: 'var(--ls-accent-ink)',
            '--ls-btn-ink': 'var(--ls-accent-ink)',
          }
        : {};
    case 'link':
      return node.props.variant === 'ghost'
        ? {}
        : { color: 'var(--ls-at)', '--ls-own-ink': 'var(--ls-at)' };
    case 'icon':
      return { color: 'var(--ls-accent)', '--ls-own-ink': 'var(--ls-accent)' };
    default:
      return {};
  }
}

const paintsText = (p: NodeProps) => {
  const ground = groundOf(p.background);
  return !!ground && 'token' in ground && ground.token === 'text';
};

/** The page's own rules for a band, which win over the node's (render-page.ts headerBandCss, bandDarkCss). */
function bandDecls(node: SiteNode, header: boolean, rules: BandRules): Decls {
  if (rules === 'plain' || !paintsText(node.props)) return {};
  if (header)
    return {
      background: 'var(--ls-surface)',
      color: 'var(--ls-text)',
      '--ls-accent': 'inherit',
      '--ls-accent-ink': 'inherit',
      '--ls-at': 'inherit',
      '--ls-atl': 'inherit',
    };
  return rules === 'swap' ? { [SWAP]: 'on' } : {};
}
const SWAPPED = ['text', 'background', 'band-accent', 'band-accent-ink', 'band-at'];

export type DrawnSection = { root: SiteNode; kind: SectionKind };

/** Every pair of colours a section's words and icons are drawn in, at each width. */
export function drawnPairs({ root, kind }: DrawnSection, rules: BandRules): DrawnPair[] {
  const pairs = new Map<string, DrawnPair>();
  // The boxes with their own colour inside a background whose words follow its overlay (render-css.ts sectionCss).
  const grounded = new Set<string>();
  const banded = !isConnectedKind(kind);

  const add = (
    env: Env,
    use: Pick<DrawnUse, 'node' | 'words' | 'bp'>,
    size: DrawnSize,
    typed?: { fg: Tint | null; bg: Tint | null },
  ) => {
    const pairOf = (color: Tint | null, ground: Paint | null) => {
      let fg = lay(ground, color);
      let bg = ground;
      for (let i = env.veils.length - 1; i >= 0; i--) {
        const { behind, t } = env.veils[i]!;
        if (!behind || !fg || !bg) return null;
        fg = mixPaint(behind, fg, t);
        bg = mixPaint(behind, bg, t);
      }
      return fg && bg && { fg, bg };
    };
    const pair = typed
      ? pairOf(typed.fg, lay(env.ground, typed.bg))
      : pairOf(env.color, env.ground);
    if (!pair) return;
    const mark = size === 'mark';
    const key = `${pair.fg.key}|${pair.bg.key}|${size}|${use.bp}`;
    let at = pairs.get(key);
    if (!at) pairs.set(key, (at = { ...pair, size, bp: use.bp, uses: [] }));
    at.uses.push({
      ...use,
      own: !typed,
      inked: (ref) => {
        const out: Decls = {};
        paintDecls({ color: ref, textStyle: mark ? undefined : size }, out, mark);
        return pairOf(
          readColour(out.color!, (n) => env.vars[n] ?? null),
          env.ground,
        );
      },
    });
  };

  const walk = (node: SiteNode, parent: Env, bp: Breakpoint, handed: Decls, inked: boolean) => {
    if (node !== root && hiddenEverywhere(node)) return;
    const p = resolveProps(node, bp);
    if (p.hidden) return;
    const header = node === root && kind === 'header';
    const own: Decls = {};
    paintDecls(p, own, node.type === 'icon');
    // A background picture or video (drawn from the Desktop's, render-html.ts), and whether its overlay turns the words.
    const backdrop = hasBackdrop(node.props);
    const inks =
      backdrop && BREAKPOINTS.some((b) => backdropInkDecls(resolveProps(node, b)) !== null);
    if (inks) {
      const boxes = boxesWithGround(node);
      if (boxes.length && !inked) backdropSavedDecls(own);
      for (const b of boxes) grounded.add(b.id);
    }
    if (grounded.has(node.id)) backdropRestoreDecls(own);
    const band = banded || header ? bandDecls(node, header, rules) : {};
    const decls: Decls = { ...classDecls(node), ...handed, ...own, ...band };

    let base = parent.vars;
    if (SWAP in band) {
      base = Object.create(parent.vars) as Env['vars'];
      for (const r of SWAPPED) {
        base[`--ls-${r}`] = solid(rootPaint(`${SWAP}${r}`));
        delete decls[`--ls-${r}`];
      }
    }
    const vars = varsOf(decls, base);
    const get = (name: string) => vars[name] ?? null;
    // A colour that reads nothing is its parent's, as in a browser.
    const color = (decls.color && readColour(decls.color, get)) || parent.color;
    const ground = backdrop
      ? null
      : decls.background
        ? lay(parent.ground, readColour(decls.background, get))
        : parent.ground;
    const t = p.opacity === undefined || p.logo ? 1 : Math.max(0, Math.min(100, p.opacity)) / 100;
    const veils = t < 1 ? [...parent.veils, { behind: parent.ground, t }] : parent.veils;
    if (t === 0) return;
    let env: Env = { vars, color, ground, veils };

    const words = node.props.text?.trim() ?? '';
    switch (node.type) {
      case 'text':
        if (words) add(env, { node, words, bp }, p.textStyle ?? 'body');
        return;
      case 'button':
      case 'link':
        if (words) add(env, { node, words, bp }, node.props.textStyle ?? 'body');
        return;
      case 'icon':
        add(env, { node, words: null, bp }, 'mark');
        return;
      case 'nav':
        // Its links in the header, and its menus' on a panel of the page's colour.
        add(env, { node, words: '', bp }, 'body');
        add(env, { node, words: '', bp }, 'body', {
          fg: get('--ls-text'),
          bg: get('--ls-background'),
        });
        return;
      case 'field':
        add(env, { node, words: words || 'Field', bp }, 'small');
        add(env, { node, words: words || 'Field', bp }, 'body', {
          fg: get('--ls-text'),
          bg: get('--ls-background'),
        });
        return;
      case 'section':
      case 'stack':
        break;
      default:
        return;
    }

    const ink = inks ? (backdropInkDecls(p) ?? {}) : {};
    let toKids = ink;
    if (node.type === 'section' && Object.keys(ink).length) {
      // A section's content sits in one inner box, which takes the overlay's colours and hands them down.
      const inner = varsOf(ink, vars);
      env = {
        ...env,
        vars: inner,
        color: ink.color ? readColour(ink.color, (n) => inner[n] ?? null) : color,
      };
      toKids = {};
    }
    // A logo that shows stands in for its item's words.
    const kids = node.children ?? [];
    const logo = kids.find(isLogo);
    const drawn = logo && logoShows(logo, safeSrc) && !hiddenEverywhere(logo);
    for (const c of kids)
      if (!(drawn && c.type === 'text')) walk(c, env, bp, toKids, inked || inks);
  };
  for (const bp of BREAKPOINTS) walk(root, rootEnv(), bp, {}, false);
  return [...pairs.values()];
}
