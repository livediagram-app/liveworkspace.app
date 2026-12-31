// Words on lines (docs/specs/030-site/site-picture.md "Type"): broken where a browser breaks them (at spaces, after a
// hyphen or a dash, at a `<wbr>`, between letters only when a word is wider than its column), balanced in a heading,
// cut with an ellipsis where the style says so.
import { isOut, type BoxNode } from './box-tree';
import type { LayoutEngine } from './layout';
import {
  marginsOf,
  px,
  type Fragment,
  type Inside,
  type Placed,
  type Run,
  type Waiting,
} from './layout-types';
import type { Style } from './style';

type Token = {
  w: number;
  style: Style;
  text?: string;
  box?: BoxNode;
  /** The inline boxes it is in, for their ground and border. */
  within: readonly BoxNode[];
};
/** Tokens no line may break between, and the space after them. */
type Unit = { tokens: Token[]; w: number; space: number; breakAfter: boolean };

const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
/** The most lines a browser balances. */
const BALANCE_MAX = 6;

function cased(text: string, s: Style): string {
  const t = s.get('text-transform');
  return t === 'uppercase' ? text.toUpperCase() : t === 'lowercase' ? text.toLowerCase() : text;
}

/** A word cut where a line may break inside it: after a hyphen or a dash, and either side of a CJK character. */
export function breakable(word: string): string[] {
  const out: string[] = [];
  let part = '';
  const chars = [...word];
  chars.forEach((c, i) => {
    if (part && CJK.test(c)) {
      out.push(part);
      part = '';
    }
    part += c;
    const next = chars[i + 1];
    if (next === undefined) return;
    const dash = (c === '-' && i > 0 && !/\d/.test(next)) || c === '\u2013' || c === '\u2014';
    if (dash || CJK.test(c)) {
      out.push(part);
      part = '';
    }
  });
  if (part) out.push(part);
  return out;
}

/** The space between two words, the pairs it makes with their letters kerned too. */
function spaceBetween(engine: LayoutEngine, before: string, after: string, style: Style): number {
  const [a, b] = [[...before].pop() ?? '', [...after][0] ?? ''];
  const w = (text: string) => engine.setter.width(text, style.type);
  return w(`${a} ${b}`) - (a ? w(a) : 0) - (b ? w(b) : 0);
}

/** The words of a box as units, in order. */
function unitsOf(engine: LayoutEngine, kids: readonly BoxNode[], base: number): Unit[] {
  const units: Unit[] = [];
  let open: Token[] = [];
  const close = (space = 0, breakAfter = false) => {
    if (open.length)
      units.push({ tokens: open, w: open.reduce((n, t) => n + t.w, 0), space, breakAfter });
    else if (breakAfter) units.push({ tokens: [], w: 0, space: 0, breakAfter });
    else if (space && units.length) {
      const last = units[units.length - 1]!;
      last.space = Math.max(last.space, space);
    }
    open = [];
  };
  const words = (n: BoxNode, within: readonly BoxNode[]) => {
    const { style } = n;
    const space = style.get('white-space') ?? 'normal';
    const lines = space.startsWith('pre') ? n.text!.split('\n') : [n.text!];
    lines.forEach((line, i) => {
      if (i > 0) close(0, true);
      if (space === 'pre') {
        const text = cased(line, style);
        if (text) open.push({ text, style, within, w: engine.setter.width(text, style.type) });
        return;
      }
      const parts = cased(line, style).split(/([ \t\n\r]+)/);
      parts.forEach((part, at) => {
        if (!part) return;
        if (/^[ \t\n\r]/.test(part)) {
          const gap = spaceBetween(engine, parts[at - 1]!, parts[at + 1] ?? '', style);
          // Under nowrap a space holds its words together.
          if (space === 'nowrap' && open.length) open.push({ text: ' ', style, within, w: gap });
          else close(gap);
          return;
        }
        const pieces = space === 'nowrap' ? [part] : breakable(part);
        pieces.forEach((text, k) => {
          open.push({ text, style, within, w: engine.setter.width(text, style.type) });
          if (k < pieces.length - 1) close();
        });
      });
    });
  };
  const walk = (list: readonly BoxNode[], within: readonly BoxNode[]) => {
    for (const n of list) {
      if (isOut(n)) continue;
      if (n.text !== undefined) words(n, within);
      else if (n.el.tag === 'br') close(0, true);
      else if (n.el.tag === 'wbr') close();
      else if (n.style.display === 'inline' && !n.leaf) {
        const inner = [...within, n];
        const pad = (side: 'left' | 'right') => {
          const w =
            (n.style.px(`padding-${side}`, base) ?? 0) + (n.style.px(`margin-${side}`, base) ?? 0);
          if (w) open.push({ style: n.style, within: inner, w });
        };
        pad('left');
        walk(n.kids, inner);
        pad('right');
      } else {
        const m = marginsOf(n.style, base);
        close();
        open.push({
          box: n,
          style: n.style,
          within,
          w: engine.fitWidth(n, base) + px(m.left) + px(m.right),
        });
        close();
      }
    }
  };
  walk(kids, []);
  close();
  return units;
}

type Line = { units: Unit[]; w: number };

/** The units on lines at most `limit` wide. */
function fill(units: readonly Unit[], limit: number): Line[] {
  const lines: Line[] = [];
  let line: Line = { units: [], w: 0 };
  let gap = 0;
  const flush = () => {
    lines.push(line);
    line = { units: [], w: 0 };
    gap = 0;
  };
  for (const u of units) {
    if (line.units.length && line.w + gap + u.w > limit + 0.01) flush();
    line.w += gap + u.w;
    line.units.push(u);
    gap = u.space;
    if (u.breakAfter) flush();
  }
  if (line.units.length) lines.push(line);
  return lines;
}

/** A unit wider than its column cut between letters, as many to a line as fit. */
function cutWide(engine: LayoutEngine, units: Unit[], limit: number): Unit[] {
  return units.flatMap((u) => {
    if (u.w <= limit + 0.01 || u.tokens.length !== 1 || !u.tokens[0]!.text || limit <= 0)
      return [u];
    const token = u.tokens[0]!;
    if (token.style.get('white-space') === 'nowrap') return [u];
    const out: Unit[] = [];
    const push = (text: string) => {
      const w = engine.setter.width(text, token.style.type);
      out.push({ tokens: [{ ...token, text, w }], w, space: 0, breakAfter: false });
    };
    let part = '';
    for (const c of token.text!) {
      if (part && engine.setter.width(part + c, token.style.type) > limit) {
        push(part);
        part = '';
      }
      part += c;
    }
    push(part);
    const last = out[out.length - 1]!;
    last.space = u.space;
    last.breakAfter = u.breakAfter;
    return out;
  });
}

function balance(units: readonly Unit[], limit: number, lines: Line[]): Line[] {
  if (lines.length < 2 || lines.length > BALANCE_MAX) return lines;
  let [lo, hi] = [limit / lines.length / 2, limit];
  let best = lines;
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2;
    const tried = fill(units, mid);
    if (tried.length <= lines.length && tried.every((l) => l.w <= limit + 0.01)) {
      best = tried;
      hi = mid;
    } else lo = mid;
  }
  return best;
}

/** `text-wrap: pretty`: a last line of one word takes the word before it down too, where that leaves the line over it
 *  more than one. */
function pretty(lines: Line[], limit: number): Line[] {
  const [over, last] = lines.slice(-2);
  if (!over || !last || last.units.length !== 1 || over.units.length < 3) return lines;
  const down = over.units[over.units.length - 1]!;
  if (down.breakAfter || last.w > limit / 3 || down.w + down.space + last.w > limit) return lines;
  const kept = fill(over.units.slice(0, -1), Infinity)[0]!;
  return [...lines.slice(0, -2), kept, fill([down, ...last.units], Infinity)[0]!];
}

/** The last line of a clamped or cut run, ending in an ellipsis within `limit`. */
function withEllipsis(engine: LayoutEngine, line: Line, limit: number): Line {
  const tokens: Token[] = [];
  line.units.forEach((u, i) => {
    tokens.push(...u.tokens);
    const t = u.tokens[u.tokens.length - 1];
    if (u.space && i < line.units.length - 1 && t)
      tokens.push({ text: ' ', style: t.style, within: t.within, w: u.space });
  });
  const last = tokens.findLast((t) => t.text !== undefined);
  if (!last) return line;
  const mark = engine.setter.width('\u2026', last.style.type);
  let w = tokens.reduce((n, t) => n + t.w, 0);
  while (tokens.length && w + mark > limit) {
    const t = tokens[tokens.length - 1]!;
    if (!t.text || t.text.length < 2) {
      tokens.pop();
      w -= t.w;
      continue;
    }
    const text = t.text.slice(0, -1);
    const cut = { ...t, text, w: engine.setter.width(text, t.style.type) };
    w += cut.w - t.w;
    tokens[tokens.length - 1] = cut;
  }
  tokens.push({ text: '\u2026', style: last.style, within: last.within, w: mark });
  return { units: [{ tokens, w: w + mark, space: 0, breakAfter: false }], w: w + mark };
}

/** The narrowest and widest an inline run can be. */
export function inlineSizes(
  engine: LayoutEngine,
  kids: readonly BoxNode[],
): { min: number; max: number } {
  const units = unitsOf(engine, kids, 0);
  const lines = fill(units, Infinity);
  return {
    min: units.reduce((n, u) => Math.max(n, u.w), 0),
    max: lines.reduce((n, l) => Math.max(n, l.w), 0),
  };
}

const drawsGround = (s: Style) =>
  (s.colourOf('background-color')?.a ?? 0) > 0 || (s.get('border-top-style') ?? 'none') !== 'none';

export function layoutInline(
  engine: LayoutEngine,
  kids: readonly BoxNode[],
  style: Style,
  width: number,
): Inside {
  const units = cutWide(engine, unitsOf(engine, kids, width), width);
  let lines = fill(units, width);
  const wrap = style.get('text-wrap');
  if (wrap === 'balance') lines = balance(units, width, lines);
  else if (wrap === 'pretty') lines = pretty(lines, width);
  const clamp = Number(style.get('-webkit-line-clamp') ?? 0);
  if (clamp > 0 && lines.length > clamp) {
    lines = lines.slice(0, clamp);
    lines[clamp - 1] = withEllipsis(engine, lines[clamp - 1]!, width);
  }
  if (style.get('text-overflow') === 'ellipsis')
    lines = lines.map((l) => (l.w > width + 0.5 ? withEllipsis(engine, l, width) : l));

  const align = style.get('text-align') ?? 'start';
  const runs: Run[] = [];
  const placed: Placed[] = [];
  const fragments: Fragment[] = [];
  let y = 0;
  for (const line of lines) {
    // How far the line stands over and under its baseline: its box's own line, then each token's.
    const strut = engine.lineOf(style);
    let { above, below } = strut;
    const boxes = new Map<Token, { box: ReturnType<LayoutEngine['layout']>; rise: number }>();
    for (const u of line.units)
      for (const t of u.tokens) {
        if (!t.box) {
          const l = engine.lineOf(t.style);
          above = Math.max(above, l.above);
          below = Math.max(below, l.below);
          continue;
        }
        const m = marginsOf(t.style, width);
        const box = engine.layout(t.box, t.w - px(m.left) - px(m.right), null, null);
        const middle = t.style.get('vertical-align') === 'middle';
        const rise = middle
          ? box.h / 2 + style.type.size * 0.25
          : (box.baseline ?? box.h + px(m.bottom)) + px(m.top);
        boxes.set(t, { box, rise });
        above = Math.max(above, rise);
        below = Math.max(below, box.h + px(m.top) + px(m.bottom) - rise);
      }
    // Words wider than their box start at its edge and run over the far one.
    const free = Math.max(0, width - line.w);
    let x = align === 'center' ? free / 2 : align === 'end' || align === 'right' ? free : 0;
    const base = y + above;
    const spans = new Map<BoxNode, { from: number; to: number }>();
    line.units.forEach((u, i) => {
      for (const t of u.tokens) {
        for (const w of t.within) {
          const s = spans.get(w);
          if (s) s.to = x + t.w;
          else spans.set(w, { from: x, to: x + t.w });
        }
        const laid = boxes.get(t);
        if (laid) {
          const m = marginsOf(t.style, width);
          placed.push({ box: laid.box, x: x + px(m.left), y: base - laid.rise + px(m.top) });
        } else if (t.text) {
          const last = runs[runs.length - 1];
          // Joined to the words before it when nothing sets them apart, so a line is one run.
          if (last && last.y === base && last.style === t.style && joins(last, x, t))
            Object.assign(last, {
              text: `${last.text}${x - last.x - last.width > 0.01 ? ' ' : ''}${t.text}`,
              width: x + t.w - last.x,
            });
          else runs.push({ text: t.text, x, y: base, width: t.w, style: t.style });
        }
        x += t.w;
      }
      if (i < line.units.length - 1) x += u.space;
    });
    for (const [n, s] of spans)
      if (drawsGround(n.style)) {
        const m = engine.setter.metrics(n.style.type);
        const top = m.ascent + (n.style.px('padding-top', width) ?? 0);
        const foot = m.descent + (n.style.px('padding-bottom', width) ?? 0);
        fragments.push({
          style: n.style,
          x: s.from,
          y: base - top,
          w: s.to - s.from,
          h: top + foot,
        });
      }
    y += above + below;
  }
  return { kids: placed, runs, fragments, waiting: outOf(kids), height: y };
}

/** Whether a token follows the run before it at a plain space or none. */
function joins(last: Run, x: number, t: Token): boolean {
  const gap = x - last.x - last.width;
  return gap < 0.01 || (gap < t.style.type.size && !t.box);
}

/** The boxes out of the flow among the words, from the run's top left. */
function outOf(kids: readonly BoxNode[]): Waiting[] {
  return kids.flatMap((n) =>
    isOut(n)
      ? [{ node: n, x: 0, y: 0 }]
      : n.style.display === 'inline' && n.text === undefined
        ? outOf(n.kids)
        : [],
  );
}
