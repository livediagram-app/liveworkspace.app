import { describe, expect, it } from 'vitest';
import type { Element } from '@livedesign/design';
import { elementPhotoRect, RASTERIZE_MARGIN } from './rasterize-element';

const box = (x: number, y: number, width: number, height: number) =>
  ({ id: 's', type: 'shape', shape: 'square', x, y, width, height }) as unknown as Element;

describe('elementPhotoRect', () => {
  const page = { rect: { x: 100, y: 0, width: 500, height: 250 } };
  const photo = { width: 2000, height: 1000 };

  it('maps the element’s box (with room for its stroke) into the photo’s px', () => {
    const el = box(200, 50, 100, 50);
    const r = elementPhotoRect(el, [el], page, photo)!;
    expect(r.x).toBe((100 - RASTERIZE_MARGIN) * 4);
    expect(r.width).toBe((100 + RASTERIZE_MARGIN * 2) * 4);
  });

  it('clamps to the photo, and answers nothing off it', () => {
    const edge = box(90, -20, 40, 40);
    expect(elementPhotoRect(edge, [edge], page, photo)).toMatchObject({ x: 0, y: 0 });
    const off = box(5000, 5000, 10, 10);
    expect(elementPhotoRect(off, [off], page, photo)).toBeNull();
  });

  it('takes a turned element’s corners, a shadow’s reach and an arrow pinned to another element', () => {
    const turned = { ...box(200, 100, 200, 20), rotation: 90 } as Element;
    const r = elementPhotoRect(turned, [turned], page, photo)!;
    // Drawn 20 wide and 200 tall about (300, 110).
    expect(r).toMatchObject({ x: (190 - RASTERIZE_MARGIN) * 4, y: 0 });
    expect(r.height).toBe((210 + RASTERIZE_MARGIN) * 4);
    const lifted = {
      ...box(200, 100, 100, 50),
      shadow: { offsetX: 0, offsetY: 20, blur: 40, opacity: 0.4 },
    } as Element;
    expect(elementPhotoRect(lifted, [lifted], page, photo)!.height).toBe(968);
    const from = box(150, 20, 40, 40);
    const arrow = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 's', anchor: 'e' },
      to: { kind: 'free', x: 300, y: 40 },
    } as unknown as Element;
    expect(elementPhotoRect(arrow, [from, arrow], page, photo)!.x).toBe(
      (90 - RASTERIZE_MARGIN) * 4,
    );
  });
});
