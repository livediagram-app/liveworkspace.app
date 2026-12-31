// Where a shape lies and how long its outline is, near enough to say what drawing it costs: never smaller than it is.

/** x' = a x + c y + e, y' = b x + d y + f. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
export type Box = readonly [left: number, top: number, right: number, bottom: number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

export function mapped(m: Matrix, [l, t, r, b]: Box): Box {
  const xs = [l, r].flatMap((x) => [t, b].map((y) => m[0] * x + m[2] * y + m[4]));
  const ys = [l, r].flatMap((x) => [t, b].map((y) => m[1] * x + m[3] * y + m[5]));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export const union = (a: Box | null, b: Box | null): Box | null =>
  a && b
    ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]
    : (a ?? b);

const SEPARATORS = ' ,\t\n\r\f';
const digit = (c: number) => c >= 48 && c <= 57;

/** The numbers in a list, however they are run together ("1.5.5-3" is three), up to the first thing that is not one, a
 *  letter, space or comma. `each` hears each with where it ends, and `letter` the letters between them, where either
 *  may answer false to stop; an exponent's `e` is part of its number. */
export function scanNumbers(
  text: string,
  each: (value: number, end: number) => boolean | void,
  letter: (c: string, end: number) => boolean | void = () => false,
  // Whether the next is an arc's flag, a lone 0 or 1 that may touch what follows it ("a1 1 0 01.5 3").
  flag: () => boolean = () => false,
): void {
  const n = text.length;
  for (let i = 0; i < n;) {
    const c = text.charCodeAt(i);
    if ((c === 48 || c === 49) && flag()) {
      if (each(c - 48, ++i) === false) return;
      continue;
    }
    const from = i;
    let j = i;
    if (c === 43 || c === 45) j++;
    const whole = j;
    while (j < n && digit(text.charCodeAt(j))) j++;
    let digits = j - whole;
    if (text.charCodeAt(j) === 46) {
      const point = ++j;
      while (j < n && digit(text.charCodeAt(j))) j++;
      digits += j - point;
    }
    if (digits === 0) {
      const isLetter = (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
      i++;
      if (isLetter ? letter(text[from]!, i) === false : !SEPARATORS.includes(text[from]!)) return;
      continue;
    }
    const e = text.charCodeAt(j);
    if (e === 101 || e === 69) {
      let k = j + 1;
      if (text.charCodeAt(k) === 43 || text.charCodeAt(k) === 45) k++;
      if (digit(text.charCodeAt(k))) {
        while (k < n && digit(text.charCodeAt(k))) k++;
        j = k;
      }
    }
    i = j;
    if (each(Number(text.slice(from, j)), i) === false) return;
  }
}

export function numbersOf(text: string): number[] {
  const out: number[] = [];
  scanNumbers(text, (v) => {
    out.push(v);
  });
  return out;
}

const RADIANS = Math.PI / 180;

/** A transform list as one matrix; null for one this can't read. */
export function transformOf(text: string): Matrix | null {
  let m = IDENTITY;
  for (let at = 0; at < text.length;) {
    const open = text.indexOf('(', at);
    if (open < 0) return text.slice(at).trim() ? null : m;
    const close = text.indexOf(')', open);
    if (close < 0) return null;
    const name = text.slice(at, open).replace(/[\s,]/g, '');
    // Numbers, and CSS's px and deg, which are the units they already are.
    if (!/^(?:[\s,.+\-0-9eE]|px|deg)*$/.test(text.slice(open + 1, close))) return null;
    const v = numbersOf(text.slice(open + 1, close).replace(/px|deg/g, ' '));
    at = close + 1;
    const [a = 0, b = 0, c = 0] = v;
    if (name === 'matrix' && v.length === 6) m = times(m, v as unknown as Matrix);
    else if (name === 'translate') m = times(m, [1, 0, 0, 1, a, b]);
    else if (name === 'scale') m = times(m, [a, 0, 0, v.length > 1 ? b : a, 0, 0]);
    else if (name === 'rotate') {
      const [cos, sin] = [Math.cos(a * RADIANS), Math.sin(a * RADIANS)];
      m = times(times(times(m, [1, 0, 0, 1, b, c]), [cos, sin, -sin, cos, 0, 0]), [
        1,
        0,
        0,
        1,
        -b,
        -c,
      ]);
    } else if (name === 'skewX') m = times(m, [1, 0, Math.tan(a * RADIANS), 1, 0, 0]);
    else if (name === 'skewY') m = times(m, [1, Math.tan(a * RADIANS), 0, 1, 0, 0]);
    else return null;
  }
  return m;
}

/** A length in the drawing's own units; null for a percentage or a unit that hangs on something else. */
export function lengthOf(value: string | undefined): number | null {
  const found =
    /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(px|pt|pc|mm|cm|in|em|rem|ex)?$/.exec(
      value?.trim() ?? '',
    );
  if (!found) return null;
  const units: Readonly<Record<string, number>> = {
    px: 1,
    pt: 4 / 3,
    pc: 16,
    mm: 96 / 25.4,
    cm: 96 / 2.54,
    in: 96,
    em: 16,
    rem: 16,
    ex: 8,
  };
  const n = Number(found[1]) * (units[found[2] ?? 'px'] ?? 1);
  return Number.isFinite(n) ? n : null;
}

/** An outline: the box its points and handles lie in, at most how long it is, how many corners it has, and how many of
 *  its pieces are curves. `sound`: how much of a path is well formed, which is as much of it as is drawn. */
export type Outline = {
  box: Box | null;
  length: number;
  corners: number;
  curves: number;
  sound: number;
};

// The renderer was measured quick with an arc of this radius.
const ARC_RADIUS_MAX = 10_000_000;

// How many numbers each path command takes.
const TAKES: Readonly<Record<string, number>> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};

/** A path's outline, from its points and handles: a curve lies within them, and is no longer than they are. */
export function pathOutline(d: string): Outline {
  let box: Box | null = null;
  let length = 0;
  let corners = 0;
  let curves = 0;
  let command = '';
  let held: number[] = [];
  let [x, y, startX, startY] = [0, 0, 0, 0];
  // The last handle's distance, which a smooth curve (S, T) mirrors without naming.
  let reach = 0;
  const to = (px: number, py: number, pad = 0) => {
    box = union(box, [px - pad, py - pad, px + pad, py + pad]);
  };
  const run = () => {
    const upper = command.toUpperCase();
    const [dx, dy] = command === upper ? [0, 0] : [x, y];
    const at = (i: number): [number, number] => [held[i]! + dx, held[i + 1]! + dy];
    const [fromX, fromY] = [x, y];
    corners++;
    if ('CSQTA'.includes(upper)) curves++;
    if (upper === 'H') x = held[0]! + dx;
    else if (upper === 'V') y = held[0]! + dy;
    else if (upper === 'A') {
      const [rx, ry] = [Math.abs(held[0]!), Math.abs(held[1]!)];
      [x, y] = at(5);
      const across = Math.hypot(x - fromX, y - fromY);
      // Radii too small are grown to half the way across. The arc lies within two of them of its ends.
      const grown = Math.max(rx, ry, across / 2);
      // The shorter way round bulges no further than its ends are apart, stretched as the ellipse is: a line drawn as an
      // arc of a circle half a million wide is still a line.
      const bulge =
        held[3] === 0 ? across * (Math.max(rx, ry) / Math.max(Math.min(rx, ry), 1e-9)) : Infinity;
      const pad = grown > ARC_RADIUS_MAX ? grown : Math.min(2 * grown, bulge);
      to(fromX, fromY, pad);
      to(x, y, pad);
      length += Math.min(2 * Math.PI * grown, 2 * bulge);
      reach = 0;
      return;
    } else {
      let [lastX, lastY] = [x, y];
      const smooth = upper === 'S' || upper === 'T';
      if (smooth) to(x, y, reach);
      length += smooth ? 2 * reach : 0;
      for (let i = 0; i < held.length; i += 2) {
        const [px, py] = at(i);
        length += Math.hypot(px - lastX, py - lastY);
        to(px, py);
        reach = Math.hypot(px - lastX, py - lastY) + (upper === 'T' ? reach : 0);
        [lastX, lastY] = [px, py];
      }
      [x, y] = [lastX, lastY];
      if (upper === 'M') [startX, startY] = [x, y];
      if (upper === 'M' || upper === 'L') reach = 0;
      return;
    }
    reach = 0;
    to(x, y);
    length += Math.hypot(x - fromX, y - fromY);
  };
  let sound = 0;
  scanNumbers(
    d,
    (value, end) => {
      const takes = TAKES[command.toUpperCase()] ?? 0;
      if (takes === 0) return false;
      held.push(value);
      if (held.length < takes) return true;
      run();
      held = [];
      sound = end;
      if (command === 'M') command = 'L';
      else if (command === 'm') command = 'l';
      return true;
    },
    (letter, end) => {
      // A path begins by moving somewhere, and each command has all its numbers before the next.
      const begun = sound > 0 || letter === 'M' || letter === 'm';
      if (held.length > 0 || !begun || TAKES[letter.toUpperCase()] === undefined) return false;
      if (letter === 'Z' || letter === 'z') {
        length += Math.hypot(x - startX, y - startY);
        [x, y] = [startX, startY];
        corners++;
        sound = end;
      }
      command = letter;
      return true;
    },
    () => (command === 'A' || command === 'a') && (held.length === 3 || held.length === 4),
  );
  return { box, length, corners, curves, sound };
}
