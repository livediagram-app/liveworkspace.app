import { describe, expect, it } from 'vitest';
import {
  WIREFRAME_DEVICES,
  deviceGeometry,
  deviceScreenPath,
  wireframeAddress,
  type WireframeDeviceId,
} from './wireframe-device';
import {
  layOutPages,
  pageLabel,
  pagesOf,
  pageDimensions,
  pageHasOrientation,
  type Page,
} from './testing/model';
import { wireframeFrameSvg } from './wireframe-page';
import { pageExportFrame } from './page-frame';

const inside = (
  inner: { x: number; y: number; width: number; height: number },
  outer: { x: number; y: number; width: number; height: number },
) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

describe('wireframe devices', () => {
  it.each(Object.keys(WIREFRAME_DEVICES) as WireframeDeviceId[])(
    '%s: its screen is its real size, inside its frame',
    (id) => {
      const g = deviceGeometry(id);
      expect(g.screen.width).toBe(WIREFRAME_DEVICES[id].screen.width);
      expect(g.screen.height).toBe(WIREFRAME_DEVICES[id].screen.height);
      expect(inside(g.screen, { x: 0, y: 0, width: g.width, height: g.height })).toBe(true);
    },
  );

  it('opens the iPhone Duo to one screen, 890 x 626 held landscape, its bars kept', () => {
    const open = deviceGeometry('iphone-duo', true);
    expect([open.screen.width, open.screen.height]).toEqual([890, 626]);
    expect(open.bars.top).toBeGreaterThan(0);
    expect(deviceScreenPath(open).match(/M/g)).toHaveLength(1);
  });

  it('turns a phone or tablet, never a computer or the watch', () => {
    const g = deviceGeometry('iphone', true);
    expect(g.landscape).toBe(true);
    expect([g.width, g.height]).toEqual([
      deviceGeometry('iphone').height,
      deviceGeometry('iphone').width,
    ]);
    expect(g.screen.width).toBe(852);
    expect(g.bars.top).toBe(0);
    expect(deviceGeometry('laptop', true).landscape).toBe(false);
    expect(deviceGeometry('watch', true).landscape).toBe(false);
  });

  it('names a browser page by its address', () => {
    expect(wireframeAddress(undefined)).toBe('example.com');
    expect(wireframeAddress('Pricing & Plans')).toBe('example.com/pricing-plans');
    expect(wireframeAddress('Café')).toBe('example.com/cafe');
    // Cut to 40 characters, never left ending in a dash.
    expect(wireframeAddress(`${'a'.repeat(39)} plan`)).toBe(`example.com/${'a'.repeat(39)}`);
  });
});

describe('wireframe pages', () => {
  const tab = (pages: Page[]) => ({ elements: [], pages });

  it('reads a stored page as its device, an unknown one as the iPhone', () => {
    const [p] = pagesOf(
      tab([
        {
          id: 'a',
          orientation: 'landscape',
          kind: 'wireframe',
          device: 'laptop',
          frameLook: 'outline',
        },
      ]),
    );
    expect(p).toMatchObject({
      kind: 'wireframe',
      device: 'laptop',
      size: 'device',
      orientation: 'portrait',
      frameLook: 'outline',
    });
    // A stored page from a newer build: its device and look unknown here.
    const [q] = pagesOf(
      tab([
        {
          id: 'b',
          orientation: 'portrait',
          kind: 'wireframe',
          device: 'flip-phone',
          frameLook: 'neon',
        } as unknown as Page,
      ]),
    );
    expect(q).toMatchObject({ device: 'iphone' });
    expect(q!.frameLook).toBeUndefined();
    expect(pageDimensions(q!)).toEqual({ width: 423, height: 876 });
    expect(pageHasOrientation(q!)).toBe(true);
    expect(pageLabel({ ...q!, orientation: 'landscape' }, 0, 1)).toBe(
      'iPhone · Landscape · Wireframe',
    );
  });

  it('draws its frame, and exports see-through round the device with its content clipped', () => {
    const [page] = layOutPages(
      pagesOf(
        tab([
          { id: 'a', orientation: 'portrait', kind: 'wireframe', device: 'browser', name: 'Docs' },
        ]),
      ),
    );
    const svg = wireframeFrameSvg(page!, { dark: false })!;
    expect(svg.under).toContain('example.com/docs');
    const frame = pageExportFrame(page!);
    expect(frame.transparent).toBe(true);
    expect(frame.clipPath).toBeTruthy();
    expect(frame.backgroundSvg).toContain('clip-path');
  });
});
