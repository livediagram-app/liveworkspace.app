import { describe, expect, it } from 'vitest';
import { setLayer, type PixelLayer } from '@livedesign/photo-engine';
import { rotateQuarterTurn } from './image-ops';
import { placePicture } from './layer-ops';
import { at, harness, lastCommit, photoOf, pixel, pixelLayer, solid } from './photo-test-utils';
import { toolHandler } from './tools';

// docs/specs/031-photo/photo-pages.md "Collaboration": what lands while a gesture or a commit is under way (a peer's
// change, the last stroke's tiles, the preview) is kept by it, and never carries half a gesture with it.
const RED: [number, number, number, number] = [255, 0, 0, 255];

function scene() {
  const h = harness(photoOf(10, 10, [pixelLayer('bg'), pixelLayer('top')]), {
    bg: solid(10, 10, [255, 255, 255, 255]),
    top: solid(4, 2, RED),
  });
  h.s.choose('top', 'layer');
  h.state.options.move = { ...h.state.options.move, autoSelect: false };
  return h;
}
type H = ReturnType<typeof scene>;
const layer = (p: H['s']['photo'], id: string) => p.layers.find((l) => l.id === id) as PixelLayer;

describe('a drag of a layer with something landing mid-way', () => {
  it('keeps a peer’s change made during it', () => {
    const h = scene();
    const t = toolHandler('move', h.ctx);
    t.down(at(1, 1));
    t.move!(at(3, 1));
    h.s.setPhoto(setLayer(photoOf(10, 10, h.s.photo.layers), 'bg', { opacity: 0.5 }));
    expect(layer(h.s.photo, 'top').offset).toEqual({ x: 2, y: 0 });
    t.up!(at(4, 1));
    const made = lastCommit(h)!.photo;
    expect(layer(made, 'bg').opacity).toBe(0.5);
    expect(layer(made, 'top').offset).toEqual({ x: 3, y: 0 });
  });

  it('keeps the last stroke’s tiles, and leaves its half-way place out of that commit', async () => {
    const h = scene();
    h.s.raster('bg').write(solid(1, 1, RED), 9, 9);
    h.s.commitPixels('Brush', [{ layerId: 'bg', target: 'layer' }]);
    const t = toolHandler('move', h.ctx);
    t.down(at(1, 1));
    t.move!(at(3, 1));
    await h.s.settled();
    expect(layer(lastCommit(h)!.photo, 'top').offset).toBeUndefined();
    const tiles = layer(lastCommit(h)!.photo, 'bg').pixels.tiles;
    t.move!(at(4, 1));
    t.up!(at(4, 1));
    expect(h.commits.map((c) => c.label)).toEqual(['Brush', 'Move']);
    expect(layer(lastCommit(h)!.photo, 'bg').pixels.tiles).toEqual(tiles);
    expect(pixel(h, 9, 9)).toEqual(RED);
  });

  it('is not saved half-way with the preview', () => {
    const h = scene();
    const t = toolHandler('move', h.ctx);
    t.down(at(1, 1));
    t.move!(at(3, 1));
    h.s.commitPreview('b1');
    expect(lastCommit(h)).toMatchObject({ label: 'Preview', undoable: false });
    expect(layer(lastCommit(h)!.photo, 'top').offset).toBeUndefined();
    expect(layer(h.s.photo, 'top').offset).toEqual({ x: 2, y: 0 });
    t.cancel!();
    expect(layer(h.s.photo, 'top').offset).toBeUndefined();
    expect(h.s.photo.preview).toBe('b1');
  });
});

describe('a commit still encoding', () => {
  it('keeps a setting changed while a turn encodes, and a layer moved meanwhile', async () => {
    const h = scene();
    rotateQuarterTurn(h.s, 90);
    h.s.commitStack(setLayer(h.s.photo, 'top', { opacity: 0.4 }), 'Opacity');
    h.s.commitStack(setLayer(h.s.photo, 'bg', { offset: { x: 5, y: 5 } }), 'Move');
    await h.s.settled();
    const made = lastCommit(h)!.photo;
    expect(layer(made, 'top')).toMatchObject({ opacity: 0.4, offset: { x: 8, y: 0 } });
    expect(layer(made, 'bg').offset).toEqual({ x: 5, y: 5 });
  });

  it('lands two turns one after the other, each whole', async () => {
    const h = scene();
    rotateQuarterTurn(h.s, 90);
    rotateQuarterTurn(h.s, 90);
    await h.s.settled();
    expect(h.commits.map((c) => layer(c.photo, 'top').offset)).toEqual([
      { x: 8, y: 0 },
      { x: 6, y: 8 },
    ]);
  });

  it('keeps a new layer’s pixels through a peer’s change', async () => {
    const h = scene();
    const before = h.s.photo;
    const id = placePicture(h.s, solid(2, 2, [0, 0, 255, 255]), 'Layer', { x: 6, y: 6 });
    h.s.setPhoto(setLayer(before, 'bg', { opacity: 0.5 }));
    expect(h.s.layer(id)).toBeDefined();
    await h.s.settled();
    expect(layer(lastCommit(h)!.photo, 'bg').opacity).toBe(0.5);
    expect(pixel(h, 6, 6)).toEqual([0, 0, 255, 255]);
  });
});
