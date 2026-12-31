// CSS values for the picture (docs/specs/030-site/site-picture.md "How it draws"): custom properties, lengths with their
// arithmetic, colours with their mixes, and linear gradients.
import { splitTop } from './css-parse';

/** `value` with every `var()` read from `env`; null when one has neither a value nor a fallback. */
export function substituteVars(
  value: string,
  env: (name: string) => string | undefined,
  depth = 0,
): string | null {
  let out = '';
  let at = 0;
  for (let i = value.indexOf('var('); i !== -1; i = value.indexOf('var(', at)) {
    let end = i + 4;
    for (let open = 1; end < value.length && open > 0; end++) {
      if (value[end] === '(') open++;
      else if (value[end] === ')') open--;
    }
    const body = value.slice(i + 4, end - 1);
    const comma = body.indexOf(',');
    const name = (comma < 0 ? body : body.slice(0, comma)).trim();
    const found = depth > 12 ? undefined : env(name);
    const given =
      found ?? (comma < 0 ? null : substituteVars(body.slice(comma + 1).trim(), env, depth + 1));
    if (given === null) return null;
    out += value.slice(at, i) + given;
    at = end;
  }
  return out + value.slice(at);
}

// --- lengths ------------------------------------------------------------------------------------------------------

export type LengthCtx = {
  em: number;
  /** The page's width: a hundredth is `1cqi` and `1vw`. */
  page: number;
  /** A `0`'s width in the element's face. */
  ch: number;
  /** What a percentage is of; absent, one has no answer. */
  base?: number;
};

const VIEWPORT_HEIGHT = 900;

function unitPx(n: number, unit: string, ctx: LengthCtx): number | null {
  switch (unit) {
    case '':
    case 'px':
      return n;
    case 'em':
      return n * ctx.em;
    case 'rem':
      return n * 16;
    case 'ch':
      return n * ctx.ch;
    case 'cqi':
    case 'cqw':
    case 'vw':
      return (n * ctx.page) / 100;
    case 'vh':
    case 'dvh':
    case 'svh':
      return (n * VIEWPORT_HEIGHT) / 100;
    case '%':
      return ctx.base === undefined ? null : (n * ctx.base) / 100;
    default:
      return null;
  }
}

/** A length in px, its `calc()`, `min()`, `max()` and `clamp()` worked out; null for a word or an unknown base. */
export function lengthPx(value: string | undefined, ctx: LengthCtx): number | null {
  if (value === undefined) return null;
  const s = value.trim();
  let i = 0;
  const space = () => {
    while (s[i] === ' ' || s[i] === '\n') i++;
  };
  const args = (): (number | null)[] => {
    const out: (number | null)[] = [];
    for (;;) {
      out.push(sum());
      space();
      if (s[i] !== ',') break;
      i++;
    }
    if (s[i] === ')') i++;
    return out;
  };
  const atom = (): number | null => {
    space();
    if (s[i] === '(') {
      i++;
      return args()[0] ?? null;
    }
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)/i.exec(s.slice(i, i + 40));
    if (m) {
      i += m[0].length;
      return unitPx(Number(m[1]), m[2]!.toLowerCase(), ctx);
    }
    const fn = /^(-?)(calc|min|max|clamp)\(/.exec(s.slice(i, i + 8));
    if (!fn) {
      i = s.length + 1;
      return null;
    }
    i += fn[0].length;
    const got = args();
    if (got.some((g) => g === null)) return null;
    const n = got as number[];
    const v =
      fn[2] === 'min'
        ? Math.min(...n)
        : fn[2] === 'max'
          ? Math.max(...n)
          : fn[2] === 'clamp'
            ? Math.max(n[0]!, Math.min(n[1]!, n[2]!))
            : n[0]!;
    return fn[1] ? -v : v;
  };
  const product = (): number | null => {
    let left = atom();
    for (;;) {
      space();
      const op = s[i];
      if (op !== '*' && op !== '/') return left;
      i++;
      const right = atom();
      left = left === null || right === null ? null : op === '*' ? left * right : left / right;
    }
  };
  const sum = (): number | null => {
    let left = product();
    for (;;) {
      space();
      const op = s[i];
      if (op !== '+' && op !== '-') return left;
      i++;
      const right = product();
      left = left === null || right === null ? null : op === '+' ? left + right : left - right;
    }
  };
  const v = sum();
  space();
  return i === s.length && v !== null && Number.isFinite(v) ? v : null;
}

// --- colours ------------------------------------------------------------------------------------------------------

export type Rgba = { r: number; g: number; b: number; a: number };
const NAMED: Record<string, string> = { white: '#ffffff', black: '#000000' };

export function parseColour(value: string | undefined, current: Rgba): Rgba | null {
  const s = value?.trim().toLowerCase();
  if (!s) return null;
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (s === 'currentcolor') return current;
  const hex = NAMED[s] ?? s;
  if (/^#[0-9a-f]{3,8}$/.test(hex)) {
    const h =
      hex.length < 6 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1).padEnd(6, '0');
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length >= 8 ? n(6) / 255 : 1 };
  }
  if (s.startsWith('rgb')) {
    const n = s
      .slice(s.indexOf('(') + 1, s.lastIndexOf(')'))
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map((p) => (p.endsWith('%') ? parseFloat(p) / 100 : parseFloat(p)));
    return n.length >= 3 && n.every(Number.isFinite)
      ? { r: n[0]!, g: n[1]!, b: n[2]!, a: n[3] ?? 1 }
      : null;
  }
  if (s.startsWith('color-mix(')) return mixOf(s, current);
  return null;
}

/** `color-mix(in srgb, A p%, B q%)`, alpha weighed in as CSS does. */
function mixOf(s: string, current: Rgba): Rgba | null {
  const parts = splitTop(s.slice('color-mix('.length, s.lastIndexOf(')')), ',').slice(1);
  if (parts.length !== 2) return null;
  const read = parts.map((p) => {
    const m = /\s([\d.]+)%\s*$/.exec(p);
    return {
      colour: parseColour(m ? p.slice(0, m.index) : p, current),
      pct: m ? Number(m[1]) : null,
    };
  });
  const [a, b] = read as [(typeof read)[0], (typeof read)[0]];
  if (!a.colour || !b.colour) return null;
  const pa = a.pct ?? (b.pct === null ? 50 : 100 - b.pct);
  const pb = b.pct ?? 100 - pa;
  const total = pa + pb || 1;
  const [wa, wb] = [pa / total, pb / total];
  const alpha = a.colour.a * wa + b.colour.a * wb;
  const ch = (k: 'r' | 'g' | 'b') =>
    alpha === 0 ? 0 : (a.colour![k] * a.colour!.a * wa + b.colour![k] * b.colour!.a * wb) / alpha;
  return { r: ch('r'), g: ch('g'), b: ch('b'), a: alpha * Math.min(1, total / 100) };
}

const hex2 = (n: number) =>
  Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');
export const hexOf = (c: Rgba) => `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;

// --- gradients ----------------------------------------------------------------------------------------------------

export type Gradient = { angle: number; stops: { colour: Rgba; at: string | null }[] };

/** A `linear-gradient(...)`, or null for any other picture. */
export function parseGradient(value: string, current: Rgba): Gradient | null {
  const s = value.trim();
  if (!s.startsWith('linear-gradient(')) return null;
  const parts = splitTop(s.slice('linear-gradient('.length, s.lastIndexOf(')')), ',').map((p) =>
    p.trim(),
  );
  const turn = /^(-?[\d.]+)deg$/.exec(parts[0]!);
  const stops = (turn ? parts.slice(1) : parts).map((p) => {
    const sp = splitTop(p, ' ').filter(Boolean);
    return { colour: parseColour(sp[0], current), at: sp.slice(1).join(' ') || null };
  });
  if (stops.length < 2 || stops.some((x) => !x.colour)) return null;
  return { angle: turn ? Number(turn[1]) : 180, stops: stops as Gradient['stops'] };
}
