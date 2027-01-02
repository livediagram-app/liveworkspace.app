// The bodies round eighteen devices (device-body.ts) and what they look like (device-body-drawing.ts): one row each,
// the screen exactly its own, turned and back, every drawing its own and ours.
import { describe, expect, it } from 'vitest';
import {
  BUTTON_OUT,
  DEVICE_BODIES,
  FLUSH_OUT,
  STRIP_GAP,
  bodyGeometry,
  bodyReach,
  cameraInScreen,
  deviceBody,
  stripOf,
  turnedBody,
  type DeviceBody,
  type DeviceBodyId,
} from './device-body';
import { bodyCamera, bodyDrawing, bodyPicture, svgMarkup } from './device-body-drawing';
import { BODY_METALS, bodyShadow } from './device-body-finish';
import { deviceScreenPath } from './wireframe-device';

const ROWS = Object.entries(DEVICE_BODIES) as [DeviceBodyId, DeviceBody][];
const each = ROWS.flatMap(([id, row]) =>
  [false, true].map((landscape) => ({ id, row, landscape, g: bodyGeometry(row, landscape) })),
);
const drawn = (g: ReturnType<typeof bodyGeometry>, finish: 'silver' | 'graphite' = 'silver') =>
  svgMarkup([...bodyDrawing(g, { finish, id: 'x' }), ...bodyCamera(g)]);

describe('a body’s geometry', () => {
  it('has the eighteen devices, and none by another name', () => {
    expect(ROWS).toHaveLength(18);
    expect(deviceBody('custom')).toBeNull();
    expect(deviceBody('toString')).toBeNull();
    expect(deviceBody('iphone-17')).toBe(DEVICE_BODIES['iphone-17']);
  });

  it.each(each)('$id keeps its exact screen inside its edges (turned: $landscape)', (c) => {
    const { row, g, landscape } = c;
    const turned = landscape && row.turns;
    expect(g.landscape).toBe(turned);
    expect({ width: g.screen.width, height: g.screen.height }).toEqual(
      turned ? { width: row.screen.height, height: row.screen.width } : row.screen,
    );
    const [t, r, b, l] = row.edges;
    const edges = [
      g.screen.y,
      g.width - g.screen.x - g.screen.width,
      g.height - g.screen.y - g.screen.height,
      g.screen.x,
    ];
    // Top, right, bottom, left become right, bottom, left, top.
    expect(edges).toEqual(turned ? [r, b, l, t] : [t, r, b, l]);
  });

  it.each(ROWS)('%s turned twice is the original', (_id, row) => {
    const upright = bodyGeometry(row);
    expect(turnedBody(turnedBody(upright))).toEqual(upright);
  });

  it('turns the camera to the left, and a button on the right to the top', () => {
    const g = bodyGeometry(DEVICE_BODIES['iphone-17'], true);
    expect(g.camera!.side).toBe('left');
    expect(cameraInScreen(g)).toEqual({ x: 14, y: (402 - 125) / 2, width: 37, height: 125 });
    expect(new Set(g.buttons.map((b) => b.side))).toEqual(new Set(['bottom', 'top']));
  });

  it.each(each)('$id’s buttons stand out of its own sides (turned: $landscape)', ({ g }) => {
    for (const { side, rect, flush } of g.buttons) {
      const out = {
        top: -rect.y,
        left: -rect.x,
        right: rect.x + rect.width - g.width,
        bottom: rect.y + rect.height - g.height,
      }[side];
      expect(out).toBeCloseTo(flush ? FLUSH_OUT : BUTTON_OUT, 6);
      const along = side === 'left' || side === 'right';
      const from = along ? rect.y : rect.x;
      expect(from).toBeGreaterThan(0);
      expect(from + (along ? rect.height : rect.width)).toBeLessThan(along ? g.height : g.width);
    }
  });

  it('reaches past its edges by its stand or its base', () => {
    expect(bodyReach(bodyGeometry(DEVICE_BODIES.desktop)).bottom).toBe(44 + 150 + 15);
    expect(bodyReach(bodyGeometry(DEVICE_BODIES.laptop))).toEqual({
      top: 24,
      right: 18 + 86,
      bottom: 30 + 30,
      left: 18 + 86,
    });
    expect(bodyReach(bodyGeometry(DEVICE_BODIES['iphone-se'], true))).toEqual({
      top: 28,
      right: 110,
      bottom: 28,
      left: 110,
    });
  });
});

describe('the strip under the camera', () => {
  it.each(each)('$id keeps its camera’s room, upright alone (turned: $landscape)', ({ g, row }) => {
    const kind = row.camera?.kind;
    if (g.landscape || !kind || kind === 'dot') {
      expect(stripOf(g)).toBe(0);
      return;
    }
    const camera = cameraInScreen(g)!;
    const under = stripOf(g) - camera.y - camera.height;
    expect(under).toBe(STRIP_GAP);
    expect(stripOf(g)).toBeLessThan(g.screen.height / 10);
  });

  it('is as tall as an iPhone 17’s own status bar', () => {
    expect(stripOf(bodyGeometry(DEVICE_BODIES['iphone-17']))).toBe(62);
  });
});

describe('a body’s drawing', () => {
  it.each(each)('$id is a ring with the screen cut out, whole numbers and all', ({ g }) => {
    const svg = drawn(g);
    expect(svg).toContain(`${deviceScreenPath(g)}" fill-rule="evenodd"`);
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    // Our own shapes alone: no picture, no words, no filter to draw again at every zoom.
    expect(svg).not.toMatch(/<(image|text|filter|use|foreignObject)/);
  });

  it('gives every gradient the id it is asked for, and uses each', () => {
    for (const { g } of each) {
      const svg = svgMarkup(bodyDrawing(g, { finish: 'silver', id: 'body-7' }));
      const made = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
      const used = new Set([...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!));
      expect(new Set(made).size).toBe(made.length);
      expect(made.every((id) => id.startsWith('body-7-'))).toBe(true);
      expect(used).toEqual(new Set(made));
    }
  });

  it('draws no two devices alike', () => {
    const pictures = ROWS.map(([, row]) => drawn(bodyGeometry(row)));
    expect(new Set(pictures).size).toBe(ROWS.length);
  });

  it('has two finishes, silver and graphite, each with its own shadow', () => {
    const g = bodyGeometry(DEVICE_BODIES['galaxy-s25']);
    expect(drawn(g, 'silver')).toContain(BODY_METALS.silver.highlight);
    expect(drawn(g, 'graphite')).toContain(BODY_METALS.graphite.highlight);
    expect(drawn(g, 'graphite')).not.toContain(BODY_METALS.silver.highlight);
    expect(bodyShadow('silver')).not.toBe(bodyShadow('graphite'));
  });

  it('drops the antenna lines and the light on its buttons when small, and keeps the rest', () => {
    const g = bodyGeometry(DEVICE_BODIES['iphone-17']);
    const big = svgMarkup(bodyDrawing(g, { finish: 'silver', id: 'x' }));
    const small = svgMarkup(bodyDrawing(g, { finish: 'silver', id: 'x', detail: false }));
    expect(big).toContain('x-button-0');
    expect(small).not.toContain('x-button-0');
    expect(small.length).toBeLessThan(big.length);
    expect(small).toContain('x-metal');
  });

  it('opens its camera to an outline, where the camera is in the screen', () => {
    const phone = bodyGeometry(DEVICE_BODIES['iphone-17']);
    expect(svgMarkup(bodyCamera(phone))).toContain('#000000');
    const open = svgMarkup(bodyCamera(phone, true));
    expect(open).toContain('stroke-dasharray');
    expect(open).toContain('fill-opacity="0.04"');
    expect(open).not.toContain('#000000');
    // An iPad's is in its edge: it covers nothing, so it never opens.
    const pad = bodyGeometry(DEVICE_BODIES.ipad);
    expect(cameraInScreen(pad)).toBeNull();
    expect(bodyCamera(pad, true)).toEqual(bodyCamera(pad));
  });

  it('writes a whole picture at the size asked for', () => {
    const svg = bodyPicture(bodyGeometry(DEVICE_BODIES.laptop), {
      finish: 'silver',
      id: 'x',
      scale: 0.5,
    });
    expect(svg).toMatch(/^<svg [^>]*width="768" height="466" viewBox="-110 -24 1536 932">/);
  });
});
