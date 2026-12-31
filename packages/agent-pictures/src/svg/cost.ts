// What a drawing would cost to draw at a size, worked out before it is (liveworkspace/docs/specs/021-mcp/mcp.md "An SVG
// logo"). It is walked as the renderer will walk it, every use, pattern, mask, clip, marker and filter followed, so a few
// lines that unfold into millions are counted and refused at the limit. The renderer cannot be stopped once it has begun.
//
// The prices are resvg's, measured in Node at 1024 x 1024 (2026-12-31), rounded up. A small thing costs its own small
// area; a long curve that is stroked costs far more than one that is filled.
import {
  IDENTITY,
  lengthOf,
  mapped,
  numbersOf,
  pathOutline,
  times,
  transformOf,
  union,
  type Box,
  type Matrix,
  type Outline,
} from './geometry';
import { linkOf, type Allowed, type Shape } from './allow';
import {
  SVG_MAX_DASHES,
  SVG_MAX_DRAWN,
  SVG_MAX_FILTER_STEPS,
  SVG_MAX_PICTURE_PIXELS,
} from './limits';
import { SvgRefusal } from './refusal';

const MS_PER_MEGAPIXEL = {
  solid: 3,
  clear: 14,
  gradient: 22,
  layer: 60,
  stencil: 110,
  step: 450,
  blur: 600,
  shadow: 900,
};
const MS_PER_ELEMENT = 0.1;
const MS_PER_CORNER = 0.02;
const BYTES_PER_CORNER = 1024;
// What a curve this long on the picture costs; another by the square root of how much longer or shorter it is.
const LONG_CURVE_PX = 400;
const MS_PER_CURVE = { filled: 0.07, stroked: 0.35 };
const BYTES_PER_CURVE = 9 * 1024;
const MS_PER_DASH = 0.05;
const BYTES_PER_DASH = 3 * 1024;
const MS_PER_LETTER = 0.7;
const BYTES_PER_PIXEL = 4;
// A filter's steps are all kept until it is done, with what it was given and what it is put together in.
const FILTER_OWN_LAYERS = 3;
// Deeper than any file nests by itself: something leads back to itself.
const FOLLOWED_MAX = 160;

// The furthest from its own origin a shape may lie, in the drawing's units or on the picture. Past the renderer's single
// precision (from about 1e30) one arc can keep it busy for minutes; it was measured quick to 1e7. Safe range: up to 1e7.
const FURTHEST = 1_000_000;

// How many times the picture's longest side a stroke may be wide.
const WIDEST_STROKE = 8;

export type Cost = {
  ms: number;
  bytes: number;
  // What is drawn through a layer and lies wholly off the picture. The renderer stops dead on one (resvg 0.34 finds no
  // place for the layer), so it is written as a definition: kept for what names it, and not drawn.
  unseen: Set<Shape>;
};
type Walked = {
  box: Box | null;
  bytes: number;
  // It is drawn by a `use`, and a layer of it lies off the picture there: only that `use` as a whole can be left out.
  stuck: boolean;
};
/** Where the drawing's own units fall on the picture. */
export type View = { width: number; height: number; matrix: Matrix };

const tooMuch = (what: string): never => {
  throw new SvgRefusal(
    'svg_too_complex',
    `That SVG is too complex to draw: ${what}.`,
    'simplify it, or send a PNG of it',
  );
};

const of = (shape: Shape, name: string) => shape.style.get(name) ?? shape.attrs.get(name);
const length = (shape: Shape, name: string, or = 0) => {
  const given = shape.attrs.get(name);
  return given === undefined ? or : lengthOf(given);
};

// A shape's outline in its own units; null when its size can't be told here (a percentage).
function outlineOf(shape: Shape): Outline | null {
  const { tag, attrs } = shape;
  if (tag === 'path') return pathOutline(attrs.get('d') ?? '');
  if (tag === 'polyline' || tag === 'polygon') {
    const v = numbersOf(attrs.get('points') ?? '');
    let path = '';
    for (let i = 0; i + 1 < v.length; i += 2) path += `${i === 0 ? 'M' : 'L'}${v[i]!} ${v[i + 1]!}`;
    return pathOutline(tag === 'polygon' ? `${path}Z` : path);
  }
  const edges = (l: number | null, t: number | null, w: number | null, h: number | null) =>
    l === null || t === null || w === null || h === null
      ? null
      : {
          box: [
            Math.min(l, l + w),
            Math.min(t, t + h),
            Math.max(l, l + w),
            Math.max(t, t + h),
          ] as Box,
          length: 2 * (Math.abs(w) + Math.abs(h)),
          corners: 4,
          curves: tag === 'circle' || tag === 'ellipse' ? 4 : 0,
          sound: 0,
        };
  if (tag === 'rect' || tag === 'image')
    return edges(
      length(shape, 'x'),
      length(shape, 'y'),
      tag === 'image' && !attrs.has('width') ? null : length(shape, 'width'),
      tag === 'image' && !attrs.has('height') ? null : length(shape, 'height'),
    );
  if (tag === 'circle' || tag === 'ellipse') {
    const [cx, cy] = [length(shape, 'cx'), length(shape, 'cy')];
    const rx = tag === 'circle' ? length(shape, 'r') : length(shape, 'rx', NaN);
    const ry = tag === 'circle' ? rx : length(shape, 'ry', NaN);
    if (cx === null || cy === null || rx === null || ry === null) return null;
    // One radius left out is the other's.
    const [a, b] = [Number.isNaN(rx) ? ry : rx, Number.isNaN(ry) ? rx : ry];
    return edges(cx - (a || 0), cy - (b || 0), 2 * (a || 0), 2 * (b || 0));
  }
  if (tag === 'line') {
    const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => length(shape, k));
    return edges(
      x1!,
      y1!,
      x1 == null || x2 == null ? null : x2 - x1,
      y1 == null || y2 == null ? null : y2 - y1,
    );
  }
  return null;
}

// Read once, however many sizes and copies are priced.
const outlines = new WeakMap<Shape, Outline | null>();

// What an element takes from those it sits in: its stroke, and whether its place is still known.
const EVERYWHERE: Box = [-Infinity, -Infinity, Infinity, Infinity];
const scaled = (by: number): Matrix => [by, 0, 0, by, 0, 0];

type Held = {
  matrix: Matrix;
  // Its place can't be told: it is taken to cover all of this, the whole picture or what it is seen through.
  anywhere: Box | null;
  // Its fill and stroke, as they are written.
  fill: string;
  stroke: string;
  // Whether anything it sits in makes its paint see-through.
  clear: boolean;
  strokeWidth: number | null;
  miter: number;
  // The length of one round of its dashes, and how many dashes that is.
  dash: { round: number; count: number } | null;
  markers: readonly (string | undefined)[];
  followed: number;
  // It is a copy, drawn by a `use`.
  copied: boolean;
};

// What is not made of numbers, or is another's name: an id of digits is no size.
const NUMERIC = new Set(
  (
    'x y width height cx cy r rx ry x1 y1 x2 y2 fx fy fr points transform viewBox gradientTransform patternTransform ' +
    'markerWidth markerHeight refX refY dx dy rotate textLength startOffset stdDeviation k1 k2 k3 k4 tableValues ' +
    'slope intercept amplitude exponent offset values stroke-width stroke-miterlimit stroke-dasharray ' +
    'stroke-dashoffset font font-size letter-spacing word-spacing baseline-shift'
  ).split(' '),
);
const MARKERS = ['marker-start', 'marker-mid', 'marker-end'] as const;
const OUTLINED = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);

/** What `drawing` costs at `view`, or an SvgRefusal when it unfolds past a limit at any size. */
export function costOf({ root, byId }: Allowed, view: View): Cost {
  const whole: Box = [0, 0, view.width, view.height];
  let ms = 0;
  let drawn = 0;
  let steps = 0;
  let dashes = 0;
  let pictures = 0;
  let tiles = 0;
  const unseen = new Set<Shape>();

  // The part of the picture a box covers, and its megapixels. A box that is not numbers is all of it.
  const shown = (box: Box | null, within: Box = whole): Box | null => {
    if (!box) return null;
    if (!box.every(Number.isFinite)) return whole;
    // A pixel of room, for what is drawn soft at its edge.
    const cut: Box = [
      Math.max(within[0], box[0] - 1),
      Math.max(within[1], box[1] - 1),
      Math.min(within[2], box[2] + 1),
      Math.min(within[3], box[3] + 1),
    ];
    return cut[2] > cut[0] && cut[3] > cut[1] ? cut : null;
  };
  const pixels = (box: Box | null) => (box ? (box[2] - box[0]) * (box[3] - box[1]) : 0);
  const spend = (box: Box | null, price: number) => {
    ms += (pixels(box) / 1_000_000) * price;
  };

  const near = (values: readonly number[]) => {
    if (!values.every((v) => Math.abs(v) <= FURTHEST))
      throw new SvgRefusal(
        'svg_bad_number',
        'That SVG can’t be drawn: it has a number far outside any drawing.',
        'export the SVG again, or send a PNG of it',
      );
  };
  // Every number an element gives, read as the renderer reads them, whatever it is for.
  const sane = (shape: Shape) => {
    for (const [name, value] of [...shape.attrs, ...shape.style])
      if (NUMERIC.has(name)) near(numbersOf(value));
  };

  const target = (value: string | undefined): Shape | null => {
    const link = value === undefined ? null : linkOf(value);
    return link ? (byId.get(link.id) ?? null) : null;
  };

  const unknown = (held: Held, seen: Box, own: boolean): Held => ({
    // Only its scale matters now. Units that are shares of a box are at most the picture's own size.
    matrix: own ? times(held.matrix, scaled(Math.max(view.width, view.height))) : held.matrix,
    anywhere: seen,
    fill: 'black',
    stroke: 'none',
    clear: false,
    strokeWidth: 1,
    miter: 4,
    dash: null,
    markers: [],
    followed: held.followed + 1,
    copied: true,
  });

  // What is drawn inside a pattern, mask, clip or marker, taken to cover all of `seen`.
  const inside = (shape: Shape, held: Held, seen: Box): number => {
    let deepest = 0;
    // A pattern may take what it draws from another it names.
    const from =
      shape.children.length > 0
        ? shape
        : (byId.get(shape.attrs.get('href')?.slice(1) ?? '') ?? shape);
    const units = ['patternContentUnits', 'maskContentUnits', 'clipPathUnits'];
    const own = units.some((name) => shape.attrs.get(name) === 'objectBoundingBox');
    const next = unknown(held, seen, own);
    if (next.followed > FOLLOWED_MAX) tooMuch('part of it leads back to itself');
    for (const child of from.children)
      if (typeof child !== 'string') deepest = Math.max(deepest, walk(child, next).bytes);
    return deepest;
  };

  // A filter's steps: each a picture as large as the filter's own area, which is what it is told to be.
  const filtered = (filter: Shape, box: Box | null, held: Held): number => {
    const own = filter.children.filter((c) => typeof c !== 'string');
    const bad = own.find((c) => c.undrawn);
    if (bad)
      throw new SvgRefusal(
        'svg_unsupported',
        `That SVG uses a filter effect that isn’t drawn here (${bad.undrawn}).`,
        'send a PNG of it',
      );
    steps += own.length;
    if (steps > SVG_MAX_FILTER_STEPS)
      tooMuch(`its filters take more than ${SVG_MAX_FILTER_STEPS} steps`);
    // The renderer works on all of a filter's area, on the picture or off it.
    let area: Box | null = whole;
    const sized = ['x', 'y', 'width', 'height'].map((k) => filter.attrs.get(k));
    if (filter.attrs.get('filterUnits') === 'userSpaceOnUse') {
      const [x, y, w, h] = sized.map((v) => lengthOf(v));
      if (x != null && y != null && w != null && h != null && !held.anywhere)
        area = shown(mapped(held.matrix, [x, y, x + w, y + h]), EVERYWHERE);
    } else if (box) {
      const part = (v: string | undefined, or: number) =>
        v === undefined ? or : v.trim().endsWith('%') ? parseFloat(v) / 100 : (lengthOf(v) ?? NaN);
      const [w, h] = [box[2] - box[0], box[3] - box[1]];
      const [x, y] = [part(sized[0], -0.1), part(sized[1], -0.1)];
      const [pw, ph] = [part(sized[2], 1.2), part(sized[3], 1.2)];
      // A turned one reaches a little further than its box says: half as much room again.
      const turned = held.anywhere || held.matrix[1] !== 0 || held.matrix[2] !== 0;
      const room = turned ? 0.5 * Math.max(w * pw, h * ph) : 0;
      area = shown(
        [
          box[0] + x * w - room,
          box[1] + y * h - room,
          box[0] + (x + pw) * w + room,
          box[1] + (y + ph) * h + room,
        ],
        EVERYWHERE,
      );
    }
    for (const step of own) {
      const price =
        step.tag === 'feDropShadow' ? 'shadow' : step.tag === 'feGaussianBlur' ? 'blur' : 'step';
      spend(area, MS_PER_MEGAPIXEL[price]);
    }
    return pixels(area) * (own.length + FILTER_OWN_LAYERS) * BYTES_PER_PIXEL;
  };

  // The box an element covers on the picture, and the most its layers hold at once.
  const walk = (shape: Shape, above: Held): Walked => {
    const { tag } = shape;
    if (++drawn > SVG_MAX_DRAWN)
      tooMuch(
        `it draws more than ${SVG_MAX_DRAWN.toLocaleString('en')} shapes once its copies are counted`,
      );
    if (above.followed > FOLLOWED_MAX) tooMuch('part of it leads back to itself');
    ms += MS_PER_ELEMENT;
    sane(shape);
    // What is only drawn when something names it.
    if (['defs', 'pattern', 'mask', 'clipPath', 'marker', 'filter'].includes(tag))
      return { box: null, bytes: 0, stuck: false };
    if (tag === 'symbol' && above.followed === 0) return { box: null, bytes: 0, stuck: false };
    if (of(shape, 'display') === 'none') return { box: null, bytes: 0, stuck: false };

    const held: Held = { ...above, followed: above.followed + 1 };
    const move = of(shape, 'transform');
    const moved = move === undefined ? IDENTITY : transformOf(move);
    if (moved) held.matrix = times(held.matrix, moved);
    else held.anywhere ??= whole;
    held.fill = of(shape, 'fill') ?? held.fill;
    held.stroke = of(shape, 'stroke') ?? held.stroke;
    held.clear ||= ['fill-opacity', 'stroke-opacity'].some(
      (name) => (of(shape, name) ?? '1') !== '1',
    );
    const width = of(shape, 'stroke-width');
    if (width !== undefined) held.strokeWidth = lengthOf(width);
    const miter = of(shape, 'stroke-miterlimit');
    if (miter !== undefined) held.miter = Math.max(1, Math.abs(lengthOf(miter) ?? 100));
    const dash = of(shape, 'stroke-dasharray');
    if (dash !== undefined) {
      const lengths = numbersOf(dash);
      const round = lengths.reduce((sum, v) => sum + Math.abs(v), 0);
      // A percentage is of the picture, so never less than a hundredth of a unit is assumed.
      held.dash = round > 0 ? { round, count: lengths.length } : null;
    }
    near(held.matrix);
    held.markers = MARKERS.map((name, i) => of(shape, name) ?? held.markers[i]);

    let box: Box | null = null;
    let bytes = 0;
    let stuck = false;
    const include = (child: Shape, at: Held) => {
      const got = walk(child, at);
      stuck ||= got.stuck;
      box = union(box, got.box);
      bytes = Math.max(bytes, got.bytes);
    };

    if (tag === 'use') {
      const named = byId.get(shape.attrs.get('href')?.slice(1) ?? '');
      const [x, y] = [length(shape, 'x'), length(shape, 'y')];
      if (x === null || y === null) held.anywhere ??= whole;
      else held.matrix = times(held.matrix, [1, 0, 0, 1, x, y]);
      if (named) include(named, { ...held, copied: true });
      if (!held.copied) {
        if (!box) unseen.add(shape);
        else if (stuck)
          throw new SvgRefusal(
            'svg_not_drawn',
            'That SVG can’t be drawn: a copy in it (a <use>) has a see-through or masked part that lies outside the picture.',
            'export it with its copies expanded, or send a PNG of it',
          );
        stuck = false;
      }
    } else if (tag === 'g' || tag === 'switch' || tag === 'svg' || tag === 'symbol') {
      // One with a view of its own places what it holds by rules not worked out here.
      if (tag === 'symbol' || (tag === 'svg' && shape !== root)) {
        held.anywhere ??= whole;
        held.matrix = times(held.matrix, scaled(viewScale(shape)));
      }
      for (const child of shape.children) if (typeof child !== 'string') include(child, held);
    } else if (tag === 'text') {
      const letters = lettersIn(shape);
      ms += letters * MS_PER_LETTER;
      box = held.anywhere ?? whole;
      painted(held, box);
    } else if (OUTLINED.has(tag) || tag === 'image') {
      let outline = outlines.get(shape);
      if (outline === undefined) outlines.set(shape, (outline = outlineOf(shape)));
      const line = held.strokeWidth;
      if (outline?.box) {
        near(outline.box);
        near(mapped(held.matrix, outline.box));
      }
      if (held.anywhere || !outline || line === null) box = held.anywhere ?? whole;
      else if (outline.box) {
        const pad = (Math.abs(line) / 2) * held.miter;
        const [l, t, r, b] = outline.box;
        box = shown(mapped(held.matrix, [l - pad, t - pad, r + pad, b + pad]));
      }
      const corners = outline?.corners ?? 4;
      const curves = outline?.curves ?? 4;
      const stroked = held.stroke !== 'none' && line !== 0;
      const [a, b, c, d] = held.matrix;
      const scale = Math.max(Math.hypot(a, b), Math.hypot(c, d));
      // One far wider than the picture is no line of it, and its cost outgrows any estimate.
      if (stroked && (line ?? 0) * scale > WIDEST_STROKE * Math.max(view.width, view.height))
        near([Infinity]);
      // A stroke is cut as finely as it is wide, or its curve is long.
      const across = Math.max(
        (outline?.length ?? 0) / Math.max(1, corners),
        stroked ? (line ?? 0) : 0,
      );
      const long =
        !outline || line === null
          ? 1
          : Math.sqrt(Math.max(across * scale, held.anywhere ? LONG_CURVE_PX : 0) / LONG_CURVE_PX);
      ms += corners * MS_PER_CORNER;
      ms += curves * long * (stroked ? MS_PER_CURVE.stroked : MS_PER_CURVE.filled);
      let making = corners * BYTES_PER_CORNER + (stroked ? curves * long * BYTES_PER_CURVE : 0);
      if (held.dash && stroked) {
        const around = outline?.length ?? 4 * Math.max(view.width, view.height);
        const more = (around / held.dash.round) * held.dash.count;
        dashes += more;
        if (!(dashes <= SVG_MAX_DASHES)) tooMuch('its dashed lines have too many dashes');
        ms += more * MS_PER_DASH;
        making += more * BYTES_PER_DASH;
      }
      bytes = Math.max(bytes, making);
      if (tag === 'image') {
        pictures += shape.pixels ?? 0;
        if (pictures > SVG_MAX_PICTURE_PIXELS)
          tooMuch(
            `the pictures inside it come to over ${SVG_MAX_PICTURE_PIXELS / 1_000_000} megapixels`,
          );
        ms += ((shape.pixels ?? 0) / 1_000_000) * 60;
        spend(box, MS_PER_MEGAPIXEL.gradient);
      } else painted(held, box);
      // A marker is drawn whole at every corner.
      for (const name of new Set(held.markers)) {
        const marker = target(name);
        if (!marker) continue;
        const [drawnBefore, msBefore, stepsBefore] = [drawn, ms, steps];
        bytes = Math.max(bytes, inside(marker, held, whole));
        drawn += (drawn - drawnBefore) * (corners - 1);
        ms += (ms - msBefore) * (corners - 1);
        steps += (steps - stepsBefore) * (corners - 1);
        if (drawn > SVG_MAX_DRAWN || steps > SVG_MAX_FILTER_STEPS)
          tooMuch('it draws a marker at too many corners');
      }
    }
    return layered(shape, held, box, bytes, stuck);
  };

  // Its fill and its stroke, each laid over what it covers; a pattern's tile is drawn first.
  const painted = (held: Held, box: Box | null): void => {
    for (const paint of [held.fill, held.stroke]) {
      if (paint === 'none' || paint === 'transparent') continue;
      const named = target(paint);
      if (named?.tag === 'pattern') {
        inside(named, held, whole);
        spend(box, MS_PER_MEGAPIXEL.layer);
        tiles = Math.max(tiles, tileBytes(named, held));
      } else if (named) spend(box, MS_PER_MEGAPIXEL.gradient);
      // A colour may be see-through by itself (rgba, #rrggbbaa): only plain ones are taken to be solid.
      else if (held.clear || !/^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|[a-z]+)$/i.test(paint))
        spend(box, MS_PER_MEGAPIXEL.clear);
      else spend(box, MS_PER_MEGAPIXEL.solid);
    }
  };

  // A pattern's tile is a picture of its own, as large as it is told to be.
  const tileBytes = (pattern: Shape, held: Held): number => {
    const [a, b, c, d] = times(
      held.matrix,
      transformOf(pattern.attrs.get('patternTransform') ?? '') ?? IDENTITY,
    );
    const share = pattern.attrs.get('patternUnits') !== 'userSpaceOnUse';
    const side = (name: 'width' | 'height', most: number, scale: number) => {
      const given = pattern.attrs.get(name)?.trim();
      const n = given?.endsWith('%') ? parseFloat(given) / 100 : lengthOf(given);
      if (n === null || Number.isNaN(n)) return most;
      return share || given?.endsWith('%') ? Math.abs(n) * most : Math.abs(n) * scale;
    };
    return (
      side('width', view.width, Math.hypot(a, b)) *
      side('height', view.height, Math.hypot(c, d)) *
      BYTES_PER_PIXEL
    );
  };

  // What an element is drawn through: each makes a layer as large as what it covers.
  const layered = (
    shape: Shape,
    held: Held,
    box: Box | null,
    bytes: number,
    stuck: boolean,
  ): Walked => {
    let most = bytes;
    let layers = 0;
    const opacity = of(shape, 'opacity');
    const blend = of(shape, 'mix-blend-mode');
    if (
      (opacity !== undefined && parseFloat(opacity) !== 1) ||
      (blend !== undefined && blend !== 'normal') ||
      of(shape, 'isolation') === 'isolate'
    ) {
      layers++;
      spend(box, MS_PER_MEGAPIXEL.layer);
    }
    for (const name of ['mask', 'clip-path']) {
      // A mask or a clip may be cut by another in turn.
      let stencil = target(of(shape, name));
      for (let i = 0; stencil; i++) {
        if (i > 16) tooMuch('part of it leads back to itself');
        layers += 2;
        spend(box, MS_PER_MEGAPIXEL.stencil);
        if (box) most = Math.max(most, inside(stencil, held, box));
        stencil = target(of(stencil, name));
      }
    }
    const filter = target(of(shape, 'filter'));
    if (filter) {
      layers++;
      const made = filtered(filter, box, held);
      if (made === 0) box = null;
      most += made;
    }
    const gone = layers > 0 && !box && !held.anywhere;
    if (gone && !held.copied) unseen.add(shape);
    return {
      box,
      bytes: most + layers * pixels(box) * BYTES_PER_PIXEL,
      stuck: held.copied && (stuck || gone),
    };
  };

  const { bytes } = walk(root, {
    matrix: view.matrix,
    anywhere: null,
    fill: 'black',
    stroke: 'none',
    clear: false,
    strokeWidth: 1,
    miter: 4,
    dash: null,
    markers: [],
    followed: 0,
    copied: false,
  });
  const picture = view.width * view.height * BYTES_PER_PIXEL;
  // The picture, and either its layers or, once they are let go, the copy its PNG is written from.
  return {
    ms,
    bytes: picture + Math.max(bytes, picture) + tiles + pictures * BYTES_PER_PIXEL,
    unseen,
  };
}

// The most a symbol's or an inner svg's own view enlarges what it holds.
function viewScale(shape: Shape): number {
  const box = numbersOf(shape.attrs.get('viewBox') ?? '');
  if (box.length !== 4) return 1;
  const side = (name: 'width' | 'height') => lengthOf(shape.attrs.get(name)) ?? FURTHEST / 1000;
  return Math.max(1, Math.abs(side('width') / box[2]!), Math.abs(side('height') / box[3]!));
}

function lettersIn(shape: Shape): number {
  return shape.children.reduce<number>(
    (sum, c) => sum + (typeof c === 'string' ? c.length : lettersIn(c)),
    0,
  );
}
