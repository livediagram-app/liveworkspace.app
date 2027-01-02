// What a device's body looks like (livesites' docs/specs/004-interface-design/device-preview.md "The device round the
// page"): device-body.ts's geometry as SVG nodes, in two finishes. The ring is the body's outline less the screen,
// drawn OVER what the screen shows, so nothing under it is clipped; a monitor's stand and a laptop's base are shapes
// of their own outside it. Our own drawing: no logo, no mark, no copied picture.
//
// Nodes rather than markup, so an app draws them with its own elements and sets no raw HTML; `svgMarkup` writes them
// out for a file. Everything is in the device's own px: the caller sizes the picture, so it is sharp at any zoom.
import { FOOT_HEIGHT, bodyReach, type BodySide, type DeviceBodyGeometry } from './device-body';
import { BODY_METALS, type BodyFinish, type BodyMetal as Metal } from './device-body-finish';
import {
  deviceScreenPath,
  roundedRectPath,
  type CornerRadii,
  type DeviceRect as Rect,
} from './wireframe-device';

/** The camera while what is under it is hovered or selected: see through, in the selection's colour. */
export const CAMERA_OPEN = '#0891b2';

/** An SVG node: a tag, its attributes by their React names, and its children. */
export type SvgNode = {
  tag: string;
  attrs: Readonly<Record<string, string | number>>;
  children?: readonly SvgNode[];
};

const n = (v: number) => Math.round(v * 100) / 100;
const node = (tag: string, attrs: SvgNode['attrs'], children?: readonly SvgNode[]): SvgNode => ({
  tag,
  attrs,
  ...(children ? { children } : {}),
});
const box = (r: Rect) => ({ x: n(r.x), y: n(r.y), width: n(r.width), height: n(r.height) });
const inset = (r: Rect, by: number): Rect => ({
  x: r.x + by,
  y: r.y + by,
  width: r.width - 2 * by,
  height: r.height - 2 * by,
});
const lessRound = (r: CornerRadii, by: number): CornerRadii => [
  Math.max(0, r[0] - by),
  Math.max(0, r[1] - by),
  Math.max(0, r[2] - by),
  Math.max(0, r[3] - by),
];

type Stop = readonly [offset: number, colour: string, opacity?: number];

/** A gradient in the drawing's own px, from one point to another. */
function gradient(
  id: string,
  [x1, y1, x2, y2]: readonly [number, number, number, number],
  stops: readonly Stop[],
): SvgNode {
  return node(
    'linearGradient',
    { id, gradientUnits: 'userSpaceOnUse', x1: n(x1), y1: n(y1), x2: n(x2), y2: n(y2) },
    stops.map(([offset, colour, opacity]) =>
      node('stop', {
        offset: Math.round(offset * 1e5) / 1e5,
        stopColor: colour,
        ...(opacity === undefined ? {} : { stopOpacity: opacity }),
      }),
    ),
  );
}

export type BodyDrawingOptions = {
  finish: BodyFinish;
  /** Starts every gradient's id, so two bodies on one page never share one. */
  id: string;
  /** Antenna lines and the light across a button: left out when small (under half size). */
  detail?: boolean;
};

/** The zoom under which a body drops its finest marks. */
export const BODY_DETAIL_ZOOM = 0.5;

/** The body, back to front, all but its camera (bodyCamera). */
export function bodyDrawing(g: DeviceBodyGeometry, options: BodyDrawingOptions): SvgNode[] {
  const { finish, id, detail = true } = options;
  const m = BODY_METALS[finish];
  const { width: W, height: H } = g;
  const whole: Rect = { x: 0, y: 0, width: W, height: H };
  const screen = deviceScreenPath(g);
  const outline = roundedRectPath(whole, g.bodyRadii);
  const [mt, mr, mb, ml] = g.metal;
  const glass: Rect = { x: ml, y: mt, width: W - ml - mr, height: H - mt - mb };
  const glassRadii = glassCorners(g);
  const glassPath = roundedRectPath(glass, glassRadii);
  const url = (name: string) => `url(#${id}-${name})`;
  // The band is as wide as its narrowest side; a spine is the same band with more of its middle showing.
  const band = Math.min(mt, mr, mb, ml) / W;
  const soft = Math.max(...g.bodyRadii, 24) / H;
  const defs: SvgNode[] = [
    gradient(
      `${id}-metal`,
      [0, 0, W, 0],
      [
        [0, m.edge],
        [band / 3, m.highlight],
        [(band * 2) / 3, m.mid],
        [band, m.low],
        [band * 3, m.mid],
        [1 - band * 3, m.mid],
        [1 - band, m.low],
        [1 - (band * 2) / 3, m.mid],
        [1 - band / 3, m.highlight],
        [1, m.edge],
      ],
    ),
    gradient(
      `${id}-light`,
      [0, 0, 0, H],
      [
        [0, '#ffffff', finish === 'silver' ? 0.7 : 0.26],
        [soft, '#ffffff', 0],
        [1 - soft, '#000000', 0],
        [1, '#000000', 0.28],
      ],
    ),
    gradient(
      `${id}-glass`,
      [0, 0, Math.min(W, H) * 0.7, Math.min(W, H) * 0.7],
      [
        [0, '#23272c'],
        [0.45, '#0e1013'],
        [1, '#050607'],
      ],
    ),
  ];
  const under: SvgNode[] = [];
  const over: SvgNode[] = [];
  if (g.stand) under.push(...standDrawing(g, m, id, defs, finish));
  if (g.base) under.push(...baseDrawing(g, m, id, defs, finish));
  for (const [i, b] of g.buttons.entries()) under.push(...buttonDrawing(b, i, m, id, defs, detail));

  over.push(
    node('path', { d: outline + screen, fillRule: 'evenodd', fill: url('metal') }),
    node('path', { d: outline + glassPath, fillRule: 'evenodd', fill: url('light') }),
  );
  if (g.hinge) over.push(...hingeDrawing(g, m));
  if (detail)
    over.push(
      ...g.antennas.map((a) => node('rect', { ...box(a.rect), fill: m.line, fillOpacity: 0.5 })),
    );
  over.push(
    node('path', { d: glassPath + screen, fillRule: 'evenodd', fill: url('glass') }),
    // Where the glass meets the band: a dark seam, then the light its edge catches.
    node('path', {
      d: glassPath,
      fill: 'none',
      stroke: '#000000',
      strokeOpacity: 0.55,
      strokeWidth: 0.8,
    }),
    node('path', {
      d: roundedRectPath(inset(glass, 1), lessRound(glassRadii, 1)),
      fill: 'none',
      stroke: '#ffffff',
      strokeOpacity: 0.16,
      strokeWidth: 0.8,
    }),
  );
  if (g.fold) over.push(...foldDrawing(g, m, id, defs));
  if (g.earpiece) over.push(...earpieceDrawing(g.earpiece, g.landscape));
  if (g.homeButton) over.push(...homeButtonDrawing(g.homeButton, id, defs));
  over.push(
    node('path', {
      d: outline,
      fill: 'none',
      stroke: m.line,
      strokeOpacity: 0.8,
      strokeWidth: 0.8,
    }),
  );
  return [node('defs', {}, defs), ...under, ...over];
}

// The glass's corners: the body's, less the band beside each.
function glassCorners(g: DeviceBodyGeometry): CornerRadii {
  const [t, r, b, l] = g.metal;
  const [tl, tr, br, bl] = g.bodyRadii;
  const less = (radius: number, a: number, c: number) => Math.max(0, radius - Math.min(a, c));
  return [less(tl, t, l), less(tr, t, r), less(br, b, r), less(bl, b, l)];
}

const upDown = (side: BodySide) => side === 'left' || side === 'right';

function buttonDrawing(
  b: DeviceBodyGeometry['buttons'][number],
  i: number,
  m: Metal,
  id: string,
  defs: SvgNode[],
  detail: boolean,
): SvgNode[] {
  const { rect: r, side } = b;
  const shape = { ...box(r), rx: Math.min(1.8, r.width / 2, r.height / 2) };
  const edge = { stroke: m.line, strokeOpacity: 0.8, strokeWidth: 0.7 };
  if (!detail) return [node('rect', { ...shape, fill: m.low, ...edge })];
  // Across the button, from its outer face in.
  const across: Record<BodySide, readonly [number, number, number, number]> = {
    left: [r.x, 0, r.x + r.width, 0],
    right: [r.x + r.width, 0, r.x, 0],
    top: [0, r.y, 0, r.y + r.height],
    bottom: [0, r.y + r.height, 0, r.y],
  };
  defs.push(
    gradient(`${id}-button-${i}`, across[side], [
      [0, m.edge],
      [0.4, m.highlight],
      [1, m.low],
    ]),
  );
  // Each end falls away into shadow.
  const end = (from: number): SvgNode =>
    node('rect', {
      ...(upDown(side)
        ? { x: n(r.x), y: n(from), width: n(r.width), height: 1.4 }
        : { x: n(from), y: n(r.y), width: 1.4, height: n(r.height) }),
      fill: '#000000',
      fillOpacity: 0.22,
    });
  const start = upDown(side) ? r.y : r.x;
  const length = upDown(side) ? r.height : r.width;
  return [
    node('rect', { ...shape, fill: `url(#${id}-button-${i})`, ...edge }),
    ...(b.flush ? [] : [end(start + 1.2), end(start + length - 2.6)]),
  ];
}

// A shut foldable's spine: the band's extra width, a fine line where the two halves meet.
function hingeDrawing(g: DeviceBodyGeometry, m: Metal): SvgNode[] {
  const at = { top: 0, right: 1, bottom: 2, left: 3 }[g.hinge!];
  const wide = g.metal[at]!;
  const line = wide * 0.52;
  const pos: Record<BodySide, Rect> = {
    left: { x: line, y: 0, width: 0.9, height: g.height },
    right: { x: g.width - line, y: 0, width: 0.9, height: g.height },
    top: { x: 0, y: line, width: g.width, height: 0.9 },
    bottom: { x: 0, y: g.height - line, width: g.width, height: 0.9 },
  };
  const r = pos[g.hinge!];
  // Kept clear of the corners, whose curve the line would cross.
  const clear = Math.max(...g.bodyRadii) * 0.55;
  const run = upDown(g.hinge!)
    ? { ...r, y: clear, height: r.height - 2 * clear }
    : { ...r, x: clear, width: r.width - 2 * clear };
  return [
    node('rect', { ...box(run), rx: 0.45, fill: m.line, fillOpacity: 0.85 }),
    node('rect', {
      ...box(upDown(g.hinge!) ? { ...run, x: run.x + 1 } : { ...run, y: run.y + 1 }),
      rx: 0.45,
      fill: m.highlight,
      fillOpacity: 0.5,
    }),
  ];
}

// An open foldable's crease: barely there over the screen, a notch in the band at each end.
function foldDrawing(g: DeviceBodyGeometry, m: Metal, id: string, defs: SvgNode[]): SvgNode[] {
  const { axis, rect: r } = g.fold!;
  const s = g.screen;
  const down = axis === 'down';
  const crease: Rect = down
    ? { x: r.x, y: s.y, width: r.width, height: s.height }
    : { x: s.x, y: r.y, width: s.width, height: r.height };
  defs.push(
    gradient(`${id}-fold`, down ? [r.x, 0, r.x + r.width, 0] : [0, r.y, 0, r.y + r.height], [
      [0, '#0f172a', 0],
      [0.42, '#0f172a', 0.04],
      [0.5, '#0f172a', 0.065],
      [0.56, '#ffffff', 0.12],
      [1, '#ffffff', 0],
    ]),
  );
  const [t, right, b, l] = g.metal;
  const mid = down ? g.width / 2 : g.height / 2;
  const ends: Rect[] = down
    ? [
        { x: mid - 11, y: 0, width: 22, height: t },
        { x: mid - 11, y: g.height - b, width: 22, height: b },
      ]
    : [
        { x: 0, y: mid - 11, width: l, height: 22 },
        { x: g.width - right, y: mid - 11, width: right, height: 22 },
      ];
  return [
    node('rect', { ...box(crease), fill: `url(#${id}-fold)` }),
    ...ends.flatMap((e) => [
      node('rect', { ...box(e), fill: m.low }),
      node('rect', {
        ...box(down ? { ...e, x: mid - 0.5, width: 1 } : { ...e, y: mid - 0.5, height: 1 }),
        fill: m.line,
      }),
      ...[-11, 10.2].map((d) =>
        node('rect', {
          ...box(down ? { ...e, x: mid + d, width: 0.8 } : { ...e, y: mid + d, height: 0.8 }),
          fill: m.line,
          fillOpacity: 0.7,
        }),
      ),
    ]),
  ];
}

function earpieceDrawing(r: Rect, landscape: boolean): SvgNode[] {
  const round = Math.min(r.width, r.height) / 2;
  const lens = landscape
    ? { cx: r.x + r.width / 2, cy: r.y + r.height + 24 }
    : { cx: r.x - 24, cy: r.y + r.height / 2 };
  return [
    node('rect', { ...box(r), rx: n(round), fill: '#000000' }),
    node('rect', {
      ...box(r),
      rx: n(round),
      fill: 'none',
      stroke: '#ffffff',
      strokeOpacity: 0.14,
      strokeWidth: 0.8,
    }),
    ...lensDrawing(lens.cx, lens.cy, 5),
  ];
}

function homeButtonDrawing(r: Rect, id: string, defs: SvgNode[]): SvgNode[] {
  const c = { cx: n(r.x + r.width / 2), cy: n(r.y + r.height / 2) };
  const radius = r.width / 2;
  defs.push(
    gradient(
      `${id}-home`,
      [r.x, r.y, r.x + r.width, r.y + r.height],
      [
        [0, '#07080a'],
        [1, '#1b1e23'],
      ],
    ),
    gradient(
      `${id}-home-ring`,
      [r.x, r.y, r.x + r.width, r.y + r.height],
      [
        [0, '#7b838c'],
        [0.5, '#2f343a'],
        [1, '#9aa2ab'],
      ],
    ),
  );
  return [
    node('circle', { ...c, r: n(radius), fill: `url(#${id}-home)` }),
    node('circle', {
      ...c,
      r: n(radius - 1),
      fill: 'none',
      stroke: `url(#${id}-home-ring)`,
      strokeWidth: 2,
    }),
  ];
}

/** A lens: a near-black disc, a dark blue middle, a small pale glint. */
function lensDrawing(cx: number, cy: number, r: number): SvgNode[] {
  return [
    node('circle', { cx: n(cx), cy: n(cy), r: n(r), fill: '#0a0c10' }),
    node('circle', {
      cx: n(cx),
      cy: n(cy),
      r: n(r),
      fill: 'none',
      stroke: '#ffffff',
      strokeOpacity: 0.1,
      strokeWidth: n(Math.max(0.5, r * 0.09)),
    }),
    node('circle', { cx: n(cx), cy: n(cy), r: n(r * 0.56), fill: '#14223f' }),
    node('circle', { cx: n(cx), cy: n(cy), r: n(r * 0.26), fill: '#05070c' }),
    node('circle', {
      cx: n(cx - r * 0.24),
      cy: n(cy - r * 0.28),
      r: n(r * 0.15),
      fill: '#c9d8f2',
      fillOpacity: 0.75,
    }),
  ];
}

/** The camera. `open`, while what is under it is hovered, focused or selected, it is an outline the page shows
 *  through; a dot in the body's edge covers nothing, so it never opens. */
export function bodyCamera(g: DeviceBodyGeometry, open = false): SvgNode[] {
  const c = g.camera;
  if (!c) return [];
  const { rect: r } = c;
  const mid = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  if (c.kind === 'dot') return lensDrawing(mid.x, mid.y, r.width / 2);
  const round = Math.min(r.width, r.height) / 2;
  const path =
    c.kind === 'notch' ? notchPath(r, c.side) : roundedRectPath(r, [round, round, round, round]);
  if (open)
    return [
      node('path', {
        d: path,
        fill: CAMERA_OPEN,
        fillOpacity: 0.04,
        stroke: CAMERA_OPEN,
        strokeWidth: 1.5,
        strokeDasharray: '5 4',
      }),
    ];
  const out: SvgNode[] = [node('path', { d: path, fill: '#000000' })];
  if (c.kind === 'hole') out.push(...lensDrawing(mid.x, mid.y, round * 0.72));
  else {
    // One lens at the pill's right end, as held upright: at its top once turned to the left.
    const from = c.kind === 'notch' ? Math.max(r.width, r.height) * 0.28 : round;
    const at =
      c.side === 'left' ? { x: mid.x, y: r.y + from } : { x: r.x + r.width - from, y: mid.y };
    out.push(...lensDrawing(at.x, at.y, round * (c.kind === 'notch' ? 0.34 : 0.4)));
  }
  return out;
}

// A notch hangs from the screen's edge: round at its foot, and eased into the edge at its shoulders.
function notchPath(r: Rect, side: BodySide): string {
  const foot = 20;
  const ease = 6;
  // Upright from (0, 0), `a` along the edge and `d` down from it.
  const long = side === 'top' ? r.width : r.height;
  const deep = side === 'top' ? r.height : r.width;
  const p = (a: number, d: number) =>
    side === 'top' ? `${n(r.x + a)} ${n(r.y + d)}` : `${n(r.x + d)} ${n(r.y + long - a)}`;
  const arc = (radius: number, sweep: 0 | 1, a: number, d: number) =>
    `A${radius} ${radius} 0 0 ${sweep} ${p(a, d)}`;
  return (
    `M${p(-ease, 0)}${arc(ease, 1, 0, ease)}L${p(0, deep - foot)}${arc(foot, 0, foot, deep)}` +
    `L${p(long - foot, deep)}${arc(foot, 0, long, deep - foot)}L${p(long, ease)}${arc(ease, 1, long + ease, 0)}Z`
  );
}

function standDrawing(
  g: DeviceBodyGeometry,
  m: Metal,
  id: string,
  defs: SvgNode[],
  finish: BodyFinish,
): SvgNode[] {
  const { neckWidth, neckHeight, footWidth } = g.stand!;
  const mid = g.width / 2;
  const neck: Rect = {
    x: mid - neckWidth / 2,
    y: g.height - 2,
    width: neckWidth,
    height: neckHeight + 2,
  };
  const foot: Rect = {
    x: mid - footWidth / 2,
    y: g.height + neckHeight,
    width: footWidth,
    height: FOOT_HEIGHT,
  };
  const dark = finish === 'silver' ? 0.42 : 0.6;
  defs.push(
    gradient(
      `${id}-neck`,
      [neck.x, 0, neck.x + neck.width, 0],
      [
        [0, m.low],
        [0.06, m.highlight],
        [0.2, m.mid],
        [0.72, m.mid],
        [0.94, m.low],
        [1, m.edge],
      ],
    ),
    gradient(
      `${id}-neck-shade`,
      [0, neck.y, 0, neck.y + neck.height],
      [
        [0, '#000000', dark],
        [0.3, '#000000', 0.12],
        [0.62, '#000000', 0],
        [0.9, '#000000', 0],
        [1, '#000000', 0.16],
      ],
    ),
    gradient(
      `${id}-foot`,
      [0, foot.y, 0, foot.y + foot.height],
      [
        [0, m.highlight],
        [0.16, m.mid],
        [0.7, m.low],
        [1, m.edge],
      ],
    ),
    groundShade(`${id}-ground`, finish),
  );
  return [
    groundShadow(mid, foot.y + foot.height - 1, footWidth * 0.56, 15, `${id}-ground`),
    node('rect', { ...box(neck), fill: `url(#${id}-neck)` }),
    node('rect', { ...box(neck), fill: `url(#${id}-neck-shade)` }),
    node('path', {
      d: roundedRectPath(foot, [5, 5, 7, 7]),
      fill: `url(#${id}-foot)`,
      stroke: m.line,
      strokeOpacity: 0.6,
      strokeWidth: 0.8,
    }),
  ];
}

// A soft oval on the desk, a gradient rather than a blur: a filter would be drawn again at every step of a zoom.
function groundShade(id: string, finish: BodyFinish): SvgNode {
  const most = finish === 'silver' ? 0.34 : 0.62;
  return node('radialGradient', { id }, [
    node('stop', { offset: 0, stopColor: '#0f172a', stopOpacity: most }),
    node('stop', { offset: 0.55, stopColor: '#0f172a', stopOpacity: most * 0.4 }),
    node('stop', { offset: 1, stopColor: '#0f172a', stopOpacity: 0 }),
  ]);
}
const groundShadow = (cx: number, cy: number, rx: number, ry: number, id: string): SvgNode =>
  node('ellipse', { cx: n(cx), cy: n(cy), rx: n(rx), ry: n(ry), fill: `url(#${id})` });

function baseDrawing(
  g: DeviceBodyGeometry,
  m: Metal,
  id: string,
  defs: SvgNode[],
  finish: BodyFinish,
): SvgNode[] {
  const { height, past, notch } = g.base!;
  const deck: Rect = { x: -past, y: g.height, width: g.width + 2 * past, height };
  const mid = g.width / 2;
  defs.push(
    gradient(
      `${id}-deck`,
      [deck.x, 0, deck.x + deck.width, 0],
      [
        [0, m.edge],
        [0.012, m.highlight],
        [0.05, m.mid],
        [0.5, m.highlight],
        [0.95, m.mid],
        [0.988, m.highlight],
        [1, m.edge],
      ],
    ),
    gradient(
      `${id}-deck-shade`,
      [0, deck.y, 0, deck.y + deck.height],
      [
        [0, '#000000', 0],
        [0.35, '#000000', finish === 'silver' ? 0.05 : 0.14],
        [1, '#000000', finish === 'silver' ? 0.36 : 0.55],
      ],
    ),
    gradient(
      `${id}-thumb`,
      [mid - notch / 2, 0, mid + notch / 2, 0],
      [
        [0, '#000000', 0.42],
        [0.08, '#000000', 0.16],
        [0.92, '#000000', 0.16],
        [1, '#000000', 0.42],
      ],
    ),
    groundShade(`${id}-ground`, finish),
  );
  const d = wedgePath(deck, 22);
  return [
    groundShadow(mid, deck.y + deck.height, deck.width * 0.52, 16, `${id}-ground`),
    node('path', { d, fill: `url(#${id}-deck)` }),
    node('path', {
      d,
      fill: `url(#${id}-deck-shade)`,
      stroke: m.line,
      strokeOpacity: 0.6,
      strokeWidth: 0.8,
    }),
    node('path', {
      d: roundedRectPath(
        { x: mid - notch / 2, y: deck.y, width: notch, height: 11 },
        [0, 0, 10, 10],
      ),
      fill: `url(#${id}-thumb)`,
    }),
    node('rect', {
      x: n(deck.x + 2),
      y: n(deck.y + 0.4),
      width: n(deck.width - 4),
      height: 1.2,
      fill: '#ffffff',
      fillOpacity: finish === 'silver' ? 0.85 : 0.3,
    }),
  ];
}

const wedgePath = (r: Rect, round: number): string => {
  const x2 = r.x + r.width;
  const y2 = r.y + r.height;
  return (
    `M${n(r.x)} ${n(r.y)}H${n(x2)}V${n(y2 - round)}A${round} ${round} 0 0 1 ${n(x2 - round)} ${n(y2)}` +
    `H${n(r.x + round)}A${round} ${round} 0 0 1 ${n(r.x)} ${n(y2 - round)}Z`
  );
};

const KEBAB = /[A-Z]/g;
// SVG's own names that are camelCase in markup too.
const AS_WRITTEN = new Set(['gradientUnits', 'viewBox']);
const escape = (v: string | number) =>
  String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The nodes written out as markup, for a file or a test. */
export function svgMarkup(nodes: readonly SvgNode[]): string {
  return nodes
    .map(({ tag, attrs, children }) => {
      const words = Object.entries(attrs)
        .map(([k, v]) => {
          const name = AS_WRITTEN.has(k) ? k : k.replace(KEBAB, (c) => `-${c.toLowerCase()}`);
          return ` ${name}="${escape(v)}"`;
        })
        .join('');
      return children ? `<${tag}${words}>${svgMarkup(children)}</${tag}>` : `<${tag}${words}/>`;
    })
    .join('');
}

/** A body and its camera as one SVG picture `scale` times the device's size, its stand or base and shadows in it. */
export function bodyPicture(
  g: DeviceBodyGeometry,
  options: BodyDrawingOptions & { scale?: number },
): string {
  const { scale = 1 } = options;
  const reach = bodyReach(g);
  const out = 24;
  const x = -(reach.left - g.screen.x) - out;
  const y = -out;
  const width = reach.left + g.screen.width + reach.right + 2 * out;
  const height = reach.top + g.screen.height + reach.bottom + 2 * out;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width * scale)}" height="${n(height * scale)}" ` +
    `viewBox="${n(x)} ${n(y)} ${n(width)} ${n(height)}">` +
    `${svgMarkup([...bodyDrawing(g, options), ...bodyCamera(g)])}</svg>`
  );
}
