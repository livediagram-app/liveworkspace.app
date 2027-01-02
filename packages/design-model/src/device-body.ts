// The body round a real device's screen (livesites' docs/specs/004-interface-design/device-preview.md "The device
// round the page"): eighteen devices, each ONE row of measures, and the geometry they make, upright or turned. The
// numbers are close to the real things, drawn by eye and from public sizes, never maker data; the laptop and the
// monitors are our own. The nine generic devices a wireframe page is framed as are wireframe-device.ts's: this takes
// its rect, its radii, its turning rule and its rounded path. What a body looks like is device-body-drawing.ts's.
//
// Pure data and geometry, in the device's own CSS px. A new device is one more row in DEVICE_BODIES.
import {
  turnedRect,
  type CornerRadii,
  type DeviceGeometry,
  type DeviceRect as Rect,
} from './wireframe-device';

/** What the body takes past each edge of the screen: top, right, bottom, left, the metal band included. */
export type BodyEdges = readonly [top: number, right: number, bottom: number, left: number];

export type BodySide = 'top' | 'right' | 'bottom' | 'left';

/** The camera: in the screen (a pill, a notch, a round hole), or a dot in the body's edge. */
export type BodyCamera =
  | { kind: 'pill'; width: number; height: number; down: number }
  | { kind: 'notch'; width: number; height: number }
  /** `across` is how far over the screen it sits, 0 to 1: the middle when left out. */
  | { kind: 'hole'; size: number; down: number; across?: number }
  | { kind: 'dot'; side: 'top' | 'right' };

/** A button on a side, `at` from the body's top or left, `length` long. A flush one barely stands out. */
export type BodyButton = { side: BodySide; at: number; length: number; flush?: true };

export type DeviceBody = {
  screen: { width: number; height: number };
  edges: BodyEdges;
  /** The screen's corner radius, or each corner's own. */
  radius: number | CornerRadii;
  /** The body's, where it isn't the screen's plus the edge. */
  bodyRadius?: number | CornerRadii;
  /** How wide the metal band is, outermost in the edge. */
  metal: number;
  camera?: BodyCamera;
  buttons?: readonly BodyButton[];
  /** A foldable's spine, seen along the left edge when shut. */
  hinge?: true;
  /** An open foldable's crease: down the middle, or across it. */
  fold?: 'down' | 'across';
  /** A home button in the foot and an earpiece in the top (the iPhone SE). */
  homeButton?: { radius: number };
  /** The lines that break a phone's metal band near its corners. */
  antennas?: true;
  /** A monitor's stand. */
  stand?: { neckWidth: number; neckHeight: number; footWidth: number };
  /** A laptop's base: `past` the lid at each side, a thumb `notch` in its top edge. */
  base?: { height: number; past: number; notch: number };
  /** Whether it turns to landscape. */
  turns: boolean;
};

const at = (side: BodySide, from: number, length: number): BodyButton => ({
  side,
  at: from,
  length,
});
const flush = (side: BodySide, from: number, length: number): BodyButton => ({
  side,
  at: from,
  length,
  flush: true,
});

export const DEVICE_BODIES = {
  'iphone-17': {
    screen: { width: 402, height: 874 },
    edges: [15, 15, 15, 15],
    radius: 62,
    metal: 4.5,
    camera: { kind: 'pill', width: 125, height: 37, down: 14 },
    buttons: [
      at('left', 150, 34),
      at('left', 214, 62),
      at('left', 292, 62),
      at('right', 244, 102),
      flush('right', 576, 64),
    ],
    antennas: true,
    turns: true,
  },
  'iphone-17-pro-max': {
    screen: { width: 440, height: 956 },
    edges: [15, 15.5, 15, 15.5],
    radius: 62,
    metal: 5.5,
    camera: { kind: 'pill', width: 125, height: 37, down: 14 },
    buttons: [
      at('left', 164, 34),
      at('left', 232, 66),
      at('left', 314, 66),
      at('right', 262, 112),
      flush('right', 640, 66),
    ],
    antennas: true,
    turns: true,
  },
  'iphone-17e': {
    screen: { width: 390, height: 844 },
    edges: [21, 21, 21, 21],
    radius: 47,
    metal: 5,
    camera: { kind: 'notch', width: 162, height: 33 },
    buttons: [at('left', 146, 34), at('left', 208, 62), at('left', 286, 62), at('right', 236, 100)],
    antennas: true,
    turns: true,
  },
  'iphone-se': {
    screen: { width: 375, height: 667 },
    edges: [110, 28, 110, 28],
    radius: 2,
    bodyRadius: 62,
    metal: 4,
    homeButton: { radius: 36 },
    buttons: [at('left', 118, 30), at('left', 178, 56), at('left', 250, 56), at('right', 178, 62)],
    antennas: true,
    turns: true,
  },
  'iphone-duo-folded': {
    screen: { width: 466, height: 678 },
    edges: [14, 14, 14, 24],
    radius: 54,
    metal: 5,
    camera: { kind: 'pill', width: 112, height: 34, down: 13 },
    hinge: true,
    buttons: [at('top', 330, 64), at('right', 150, 92), flush('right', 470, 62)],
    antennas: true,
    turns: true,
  },
  'pixel-10': {
    screen: { width: 412, height: 924 },
    edges: [22, 22, 22, 22],
    radius: 46,
    metal: 6,
    camera: { kind: 'hole', size: 25, down: 16 },
    buttons: [at('right', 232, 66), at('right', 334, 136)],
    antennas: true,
    turns: true,
  },
  'fold7-folded': {
    screen: { width: 411, height: 960 },
    edges: [21, 18, 21, 28],
    radius: 20,
    bodyRadius: 30,
    metal: 5,
    camera: { kind: 'hole', size: 22, down: 15 },
    hinge: true,
    buttons: [at('right', 232, 124), at('right', 396, 70)],
    antennas: true,
    turns: true,
  },
  'galaxy-s25': {
    screen: { width: 360, height: 780 },
    edges: [11, 12.5, 11, 12.5],
    radius: 30,
    metal: 4.5,
    camera: { kind: 'hole', size: 19, down: 13 },
    buttons: [at('right', 176, 112), at('right', 322, 58)],
    antennas: true,
    turns: true,
  },
  'ipad-pro-13': {
    screen: { width: 1032, height: 1376 },
    edges: [44, 44, 44, 44],
    radius: 26,
    metal: 4,
    camera: { kind: 'dot', side: 'right' },
    buttons: [at('top', 974, 58), at('right', 86, 52), at('right', 150, 52)],
    turns: true,
  },
  'ipad-pro-11': {
    screen: { width: 834, height: 1210 },
    edges: [44, 44, 44, 44],
    radius: 26,
    metal: 4,
    camera: { kind: 'dot', side: 'right' },
    buttons: [at('top', 778, 58), at('right', 86, 52), at('right', 150, 52)],
    turns: true,
  },
  ipad: {
    screen: { width: 820, height: 1180 },
    edges: [56, 56, 56, 56],
    radius: 22,
    metal: 5,
    camera: { kind: 'dot', side: 'right' },
    buttons: [at('top', 784, 62), at('right', 96, 50), at('right', 158, 50)],
    turns: true,
  },
  'ipad-mini': {
    screen: { width: 744, height: 1133 },
    edges: [60, 60, 60, 60],
    radius: 22,
    metal: 5,
    camera: { kind: 'dot', side: 'top' },
    buttons: [at('top', 88, 58), at('top', 158, 58), at('top', 736, 64)],
    turns: true,
  },
  'fold7-open': {
    screen: { width: 750, height: 832 },
    edges: [21, 20.5, 21, 20.5],
    radius: 16,
    bodyRadius: 28,
    metal: 4.5,
    camera: { kind: 'hole', size: 20, down: 15, across: 0.75 },
    fold: 'down',
    buttons: [at('right', 186, 112), at('right', 330, 62)],
    antennas: true,
    turns: true,
  },
  'iphone-duo-open': {
    screen: { width: 669, height: 951 },
    edges: [20, 20, 20, 20],
    radius: 42,
    metal: 5,
    fold: 'across',
    buttons: [at('right', 90, 92), flush('right', 330, 56), at('left', 100, 60)],
    antennas: true,
    turns: true,
  },
  laptop: {
    screen: { width: 1280, height: 800 },
    edges: [24, 18, 30, 18],
    radius: [10, 10, 0, 0],
    bodyRadius: [24, 24, 4, 4],
    metal: 4,
    camera: { kind: 'dot', side: 'top' },
    base: { height: 30, past: 86, notch: 220 },
    turns: false,
  },
  desktop: {
    screen: { width: 1440, height: 900 },
    edges: [18, 18, 44, 18],
    radius: 5,
    bodyRadius: 20,
    metal: 4,
    camera: { kind: 'dot', side: 'top' },
    stand: { neckWidth: 250, neckHeight: 150, footWidth: 470 },
    turns: false,
  },
  widescreen: {
    screen: { width: 1920, height: 1080 },
    edges: [16, 16, 26, 16],
    radius: 4,
    bodyRadius: 16,
    metal: 4,
    stand: { neckWidth: 180, neckHeight: 170, footWidth: 600 },
    turns: false,
  },
  ultrawide: {
    screen: { width: 2560, height: 1080 },
    edges: [16, 16, 26, 16],
    radius: 4,
    bodyRadius: 16,
    metal: 4,
    stand: { neckWidth: 200, neckHeight: 170, footWidth: 860 },
    turns: false,
  },
} as const satisfies Readonly<Record<string, DeviceBody>>;

export type DeviceBodyId = keyof typeof DEVICE_BODIES;

export const deviceBody = (id: string): DeviceBody | null =>
  Object.hasOwn(DEVICE_BODIES, id) ? DEVICE_BODIES[id as DeviceBodyId] : null;

/** How far a button stands out of the body, and a flush one. */
export const BUTTON_OUT = 3.2;
export const FLUSH_OUT = 1.1;
/** A stand's foot. */
export const FOOT_HEIGHT = 15;

/** A mark on the body: a button, or an antenna line, on the side it now sits on. */
type OnSide = { side: BodySide; rect: Rect };

/** Everything a body is drawn from, in px from the body's own top-left. */
export type DeviceBodyGeometry = Pick<
  DeviceGeometry,
  'landscape' | 'width' | 'height' | 'screen' | 'radii'
> & {
  bodyRadii: CornerRadii;
  /** The metal band at each side: wider along a foldable's spine. */
  metal: BodyEdges;
  camera: { kind: BodyCamera['kind']; side: BodySide; rect: Rect } | null;
  buttons: readonly (OnSide & { flush: boolean })[];
  antennas: readonly OnSide[];
  /** The side a shut foldable's spine is on. */
  hinge: BodySide | null;
  fold: { axis: 'down' | 'across'; rect: Rect } | null;
  homeButton: Rect | null;
  earpiece: Rect | null;
  stand: DeviceBody['stand'] | null;
  base: DeviceBody['base'] | null;
};

const corners = (r: number | CornerRadii): CornerRadii =>
  typeof r === 'number' ? [r, r, r, r] : r;

/** The body round the screen, upright, or turned when `landscape` and the device turns. */
export function bodyGeometry(body: DeviceBody, landscape = false): DeviceBodyGeometry {
  const upright = uprightGeometry(body);
  return landscape && body.turns ? turnedBody(upright) : upright;
}

const DOT = 9;
const ANTENNA = 4;

function uprightGeometry(body: DeviceBody): DeviceBodyGeometry {
  const [top, right, bottom, left] = body.edges;
  const width = body.screen.width + left + right;
  const height = body.screen.height + top + bottom;
  const screen: Rect = { x: left, y: top, ...body.screen };
  const radii = corners(body.radius);
  const bodyRadii: CornerRadii =
    body.bodyRadius !== undefined
      ? corners(body.bodyRadius)
      : [
          radii[0] + Math.min(top, left),
          radii[1] + Math.min(top, right),
          radii[2] + Math.min(bottom, right),
          radii[3] + Math.min(bottom, left),
        ];
  // The spine is the part of the left edge the other sides don't have.
  const metal: BodyEdges = [
    body.metal,
    body.metal,
    body.metal,
    body.hinge ? body.metal + left - right : body.metal,
  ];
  const onSide = (side: BodySide, from: number, length: number, out: number): Rect => {
    // It runs under the band, so no gap shows between the two.
    const deep = out + body.metal / 2;
    switch (side) {
      case 'left':
        return { x: -out, y: from, width: deep, height: length };
      case 'right':
        return { x: width - body.metal / 2, y: from, width: deep, height: length };
      case 'top':
        return { x: from, y: -out, width: length, height: deep };
      case 'bottom':
        return { x: from, y: height - body.metal / 2, width: length, height: deep };
    }
  };
  const buttons = (body.buttons ?? []).map((b) => ({
    side: b.side,
    flush: b.flush === true,
    rect: onSide(b.side, b.at, b.length, b.flush ? FLUSH_OUT : BUTTON_OUT),
  }));
  const antennas: OnSide[] = [];
  if (body.antennas) {
    // Just past where each corner's curve ends, top and foot, on both sides; a spine has none.
    const from = Math.max(...bodyRadii) + 12;
    for (const side of body.hinge ? (['right'] as const) : (['left', 'right'] as const)) {
      const x = side === 'left' ? 0 : width - body.metal;
      for (const y of [from, height - from - ANTENNA])
        antennas.push({ side, rect: { x, y, width: body.metal, height: ANTENNA } });
    }
  }
  const mid = (w: number) => (width - w) / 2;
  return {
    landscape: false,
    width,
    height,
    screen,
    radii,
    bodyRadii,
    metal,
    camera: body.camera ? cameraOf(body.camera, screen, body.edges, metal) : null,
    buttons,
    antennas,
    hinge: body.hinge ? 'left' : null,
    fold: body.fold
      ? {
          axis: body.fold,
          rect:
            body.fold === 'down'
              ? { x: width / 2 - 12, y: 0, width: 24, height }
              : { x: 0, y: height / 2 - 12, width, height: 24 },
        }
      : null,
    homeButton: body.homeButton
      ? {
          x: mid(2 * body.homeButton.radius),
          y: height - bottom / 2 - body.homeButton.radius,
          width: 2 * body.homeButton.radius,
          height: 2 * body.homeButton.radius,
        }
      : null,
    earpiece: body.homeButton ? { x: mid(64), y: top / 2 - 3, width: 64, height: 7 } : null,
    stand: body.stand ?? null,
    base: body.base ?? null,
  };
}

function cameraOf(
  c: BodyCamera,
  s: Rect,
  [top, right]: BodyEdges,
  metal: BodyEdges,
): NonNullable<DeviceBodyGeometry['camera']> {
  const middle = s.x + s.width / 2;
  switch (c.kind) {
    case 'pill':
      return {
        kind: c.kind,
        side: 'top',
        rect: { x: middle - c.width / 2, y: s.y + c.down, width: c.width, height: c.height },
      };
    case 'notch':
      return {
        kind: c.kind,
        side: 'top',
        rect: { x: middle - c.width / 2, y: s.y, width: c.width, height: c.height },
      };
    case 'hole':
      return {
        kind: c.kind,
        side: 'top',
        rect: {
          x: s.x + s.width * (c.across ?? 0.5) - c.size / 2,
          y: s.y + c.down,
          width: c.size,
          height: c.size,
        },
      };
    case 'dot': {
      // In the middle of the glass between the band and the screen.
      const centre =
        c.side === 'top'
          ? { x: middle, y: metal[0] + (top - metal[0]) / 2 }
          : { x: s.x + s.width + (right - metal[1]) / 2, y: s.y + s.height / 2 };
      return {
        kind: c.kind,
        side: c.side,
        rect: { x: centre.x - DOT / 2, y: centre.y - DOT / 2, width: DOT, height: DOT },
      };
    }
  }
}

// A quarter anticlockwise: what was at the top is at the left, what was at the right is at the top.
const TURNED_SIDE: Readonly<Record<BodySide, BodySide>> = {
  top: 'left',
  right: 'top',
  bottom: 'right',
  left: 'bottom',
};
const SIDES: readonly BodySide[] = ['top', 'right', 'bottom', 'left'];
const UPRIGHT_SIDE = Object.fromEntries(SIDES.map((s) => [TURNED_SIDE[s], s])) as Record<
  BodySide,
  BodySide
>;

/** The body turned: an upright one a quarter anticlockwise (its camera to the left), a turned one back again. */
export function turnedBody(g: DeviceBodyGeometry): DeviceBodyGeometry {
  const back = g.landscape;
  // Turning back is the same quarter the other way: (x, y) turned came from (height - y, x).
  const rect = (r: Rect): Rect =>
    back
      ? { x: g.height - r.y - r.height, y: r.x, width: r.height, height: r.width }
      : turnedRect(r, g.width);
  const side = (s: BodySide) => (back ? UPRIGHT_SIDE : TURNED_SIDE)[s];
  const round = ([a, b, c, d]: CornerRadii): CornerRadii => (back ? [d, a, b, c] : [b, c, d, a]);
  const edges = ([a, b, c, d]: BodyEdges): BodyEdges => (back ? [d, a, b, c] : [b, c, d, a]);
  return {
    ...g,
    landscape: !g.landscape,
    width: g.height,
    height: g.width,
    screen: rect(g.screen),
    radii: round(g.radii),
    bodyRadii: round(g.bodyRadii),
    metal: edges(g.metal),
    camera: g.camera && { ...g.camera, side: side(g.camera.side), rect: rect(g.camera.rect) },
    buttons: g.buttons.map((b) => ({ ...b, side: side(b.side), rect: rect(b.rect) })),
    antennas: g.antennas.map((a) => ({ side: side(a.side), rect: rect(a.rect) })),
    hinge: g.hinge && side(g.hinge),
    fold: g.fold && { axis: g.fold.axis === 'down' ? 'across' : 'down', rect: rect(g.fold.rect) },
    homeButton: g.homeButton && rect(g.homeButton),
    earpiece: g.earpiece && rect(g.earpiece),
  };
}

/** What the body takes past each edge of the screen as it now stands, a stand's or a base's reach included. */
export function bodyReach(g: DeviceBodyGeometry): {
  top: number;
  right: number;
  bottom: number;
  left: number;
} {
  const past = g.base?.past ?? 0;
  const under = g.stand ? g.stand.neckHeight + FOOT_HEIGHT : (g.base?.height ?? 0);
  return {
    top: g.screen.y,
    right: g.width - g.screen.x - g.screen.width + past,
    bottom: g.height - g.screen.y - g.screen.height + under,
    left: g.screen.x + past,
  };
}

/** The camera's box from the screen's top-left, where it sits in the screen; null where it covers none of it. */
export function cameraInScreen(g: DeviceBodyGeometry): Rect | null {
  if (!g.camera || g.camera.kind === 'dot') return null;
  const { rect } = g.camera;
  return { ...rect, x: rect.x - g.screen.x, y: rect.y - g.screen.y };
}

/** The room a phone keeps under its camera before a page starts, in CSS px. */
export const STRIP_GAP = 11;

/** How much of the screen's top a phone held upright keeps for its camera and its own status bar, which a browser's
 *  page starts below: 0 turned, and where no camera is cut into the screen. */
export function stripOf(g: DeviceBodyGeometry): number {
  const camera = g.landscape ? null : cameraInScreen(g);
  return camera ? camera.y + camera.height + STRIP_GAP : 0;
}
