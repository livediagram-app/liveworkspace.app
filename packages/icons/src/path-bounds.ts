// The bounding box of an SVG path's drawn line: every command, relative or not, arcs and curves measured at their own
// extrema (a control point never counts). First-party and small because every page with a glyph on it carries it
// (ink.ts, liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits"); path-bounds.test.ts holds it
// to `svg-path-bbox`'s answer over every vendored glyph.
export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

// How many numbers each command takes at a time.
const ARGS: Readonly<Record<string, number>> = {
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
const GAP = /[\s,]*/y;
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy;
// An arc's two flags are one character each, so `a2 2 0 012 2` runs them into the number after.
const FLAG = /[01]/y;

/** The box round `d`'s line. Reads up to the first thing that isn't path data; with nothing read, the empty box
 *  (Infinity to -Infinity). */
export function pathBounds(d: string): Bounds {
  const box: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  // The pen, the current subpath's start, and the last curve's control point, which S and T mirror.
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let controlX = 0;
  let controlY = 0;
  let last = '';
  let at = 0;

  const read = (token: RegExp): string | null => {
    GAP.lastIndex = at;
    GAP.exec(d);
    token.lastIndex = GAP.lastIndex;
    const found = token.exec(d);
    if (!found) return null;
    at = token.lastIndex;
    return found[0];
  };
  const add = (px: number, py: number) => {
    box.minX = Math.min(box.minX, px);
    box.minY = Math.min(box.minY, py);
    box.maxX = Math.max(box.maxX, px);
    box.maxY = Math.max(box.maxY, py);
  };
  // A cubic from the pen: its ends, and each axis where its slope is zero in between.
  const cubic = (x1: number, y1: number, x2: number, y2: number, ex: number, ey: number) => {
    const point = (t: number) => {
      const u = 1 - t;
      const [a, b, c, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      add(a * x + b * x1 + c * x2 + e * ex, a * y + b * y1 + c * y2 + e * ey);
    };
    for (const t of [...turns(x, x1, x2, ex), ...turns(y, y1, y2, ey)]) point(t);
    add(ex, ey);
  };

  while (at < d.length) {
    const letter = read(/[a-z]/iy);
    const command = letter?.toUpperCase() ?? '';
    const count = ARGS[command];
    if (letter === null || count === undefined || (last === '' && command !== 'M')) break;
    const relative = letter !== command;
    if (command === 'Z') {
      x = startX;
      y = startY;
      last = 'Z';
      continue;
    }
    // A command's numbers repeat without its letter; after a move, the rest are lines.
    for (let run = 0; ; run += 1) {
      const n: number[] = [];
      const from = at;
      while (n.length < count) {
        const token = read(command === 'A' && (n.length === 3 || n.length === 4) ? FLAG : NUMBER);
        if (token === null) break;
        n.push(Number(token));
      }
      if (n.length < count) {
        // Nothing more to repeat, or a command cut short: carry on from the next letter, or stop at junk.
        if (n.length === 0 && run > 0) at = from;
        else return box;
        break;
      }
      const ox = relative ? x : 0;
      const oy = relative ? y : 0;
      const ex = command === 'V' ? x : ox + n[command === 'H' ? 0 : count - 2]!;
      const ey = command === 'H' ? y : oy + n[count - 1]!;
      if (command === 'C' || command === 'S') {
        const smooth = command === 'S';
        const mirrors = last === 'C' || last === 'S';
        const x1 = smooth ? (mirrors ? 2 * x - controlX : x) : ox + n[0]!;
        const y1 = smooth ? (mirrors ? 2 * y - controlY : y) : oy + n[1]!;
        controlX = ox + n[count - 4]!;
        controlY = oy + n[count - 3]!;
        cubic(x1, y1, controlX, controlY, ex, ey);
      } else if (command === 'Q' || command === 'T') {
        const mirrors = last === 'Q' || last === 'T';
        controlX = command === 'Q' ? ox + n[0]! : mirrors ? 2 * x - controlX : x;
        controlY = command === 'Q' ? oy + n[1]! : mirrors ? 2 * y - controlY : y;
        // The same curve as a cubic, its control points two thirds of the way to the one it has.
        cubic(
          x + (2 / 3) * (controlX - x),
          y + (2 / 3) * (controlY - y),
          ex + (2 / 3) * (controlX - ex),
          ey + (2 / 3) * (controlY - ey),
          ex,
          ey,
        );
      } else {
        if (command === 'A') arcExtremes(x, y, n, ex, ey, add);
        add(ex, ey);
      }
      if (command === 'M' && run === 0) {
        startX = ex;
        startY = ey;
      }
      x = ex;
      y = ey;
      last = command;
    }
  }
  return box;
}

// Where a cubic's one axis turns round, strictly between its ends: the roots of its derivative.
function turns(p0: number, p1: number, p2: number, p3: number): number[] {
  const a = p3 - 3 * p2 + 3 * p1 - p0;
  const b = 2 * (p2 - 2 * p1 + p0);
  const c = p1 - p0;
  let roots: number[];
  if (Math.abs(a) < 1e-9) roots = b === 0 ? [] : [-c / b];
  else {
    const inside = b * b - 4 * a * c;
    if (inside < 0) return [];
    const root = Math.sqrt(inside);
    roots = [(-b + root) / (2 * a), (-b - root) / (2 * a)];
  }
  return roots.filter((t) => t > 0 && t < 1);
}

// An arc's leftmost, rightmost, top and bottom points, where it reaches them (SVG 2, "Conversion from endpoint to
// center parameterization"). `n` is the command's own numbers: the radii, the tilt, large and sweep.
function arcExtremes(
  x: number,
  y: number,
  n: readonly number[],
  ex: number,
  ey: number,
  add: (x: number, y: number) => void,
): void {
  let rx = Math.abs(n[0]!);
  let ry = Math.abs(n[1]!);
  // No radius draws a line, and no distance draws nothing: the ends say it all.
  if (rx === 0 || ry === 0 || (x === ex && y === ey)) return;
  const tilt = (n[2]! * Math.PI) / 180;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const dx = (x - ex) / 2;
  const dy = (y - ey) / 2;
  const px = cos * dx + sin * dy;
  const py = cos * dy - sin * dx;
  // Radii too short to reach are grown until they do.
  const short = (px / rx) ** 2 + (py / ry) ** 2;
  if (short > 1) {
    rx *= Math.sqrt(short);
    ry *= Math.sqrt(short);
  }
  const reach = (rx * py) ** 2 + (ry * px) ** 2;
  const lift = Math.sqrt(Math.max(0, (rx * ry) ** 2 / reach - 1)) * (n[3] === n[4] ? -1 : 1);
  const qx = (lift * rx * py) / ry;
  const qy = (-lift * ry * px) / rx;
  const cx = cos * qx - sin * qy + (x + ex) / 2;
  const cy = sin * qx + cos * qy + (y + ey) / 2;
  const from = Math.atan2((py - qy) / ry, (px - qx) / rx);
  const to = Math.atan2((-py - qy) / ry, (-px - qx) / rx);
  const full = 2 * Math.PI;
  // How far round an angle is from the start, in the direction drawn.
  const along = (angle: number) => (((n[4] ? angle - from : from - angle) % full) + full) % full;
  const swept = along(to);
  const acrossX = Math.atan2(-ry * sin, rx * cos);
  const acrossY = Math.atan2(ry * cos, rx * sin);
  for (const angle of [acrossX, acrossX + Math.PI, acrossY, acrossY + Math.PI]) {
    if (along(angle) >= swept) continue;
    const u = rx * Math.cos(angle);
    const v = ry * Math.sin(angle);
    add(cx + cos * u - sin * v, cy + sin * u + cos * v);
  }
}
