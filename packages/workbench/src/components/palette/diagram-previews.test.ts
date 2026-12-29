import { describe, expect, it, vi } from 'vitest';
import { createDiagramPreviews, isStripSvg, previewLookKey } from './diagram-previews';

// The shared side of a Diagrams (Concepts) gallery's pictures (Work Trackers 1922 and 1955): drawn once per tile,
// look and appearance and kept, bounded; a strip known by its size; a look named by its fields.

const svg = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"></svg>`;

describe('the preview cache', () => {
  it('draws each tile once per look and appearance, as an image source on its paper', () => {
    const draw = vi.fn((_action: string, look: { theme?: string }) => ({
      svg: svg(100, 100),
      paper: look.theme ?? '#fff',
    }));
    const previews = createDiagramPreviews({ draw, lookKey: (l) => l.theme ?? '' });
    const first = previews.preview('a', 'shape', {}, 'light');
    expect(first).toEqual({
      src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg(100, 100))}`,
      paper: '#fff',
      wide: false,
    });
    expect(previews.preview('a', 'shape', {}, 'light')).toBe(first);
    expect(previews.preview('a', 'shape', {}, 'dark')).not.toBe(first);
    expect(previews.preview('a', 'shape', { theme: 'x' }, 'light').paper).toBe('x');
    expect(draw).toHaveBeenCalledTimes(3);
    previews.clear();
    expect(previews.size()).toBe(0);
  });

  it('keeps at most its limit, dropping the oldest', () => {
    const previews = createDiagramPreviews({
      draw: () => ({ svg: svg(10, 10), paper: '#fff' }),
      lookKey: (l: { n: number }) => String(l.n),
      limit: 3,
    });
    const first = previews.preview('a', null, { n: 0 }, 'light');
    for (let n = 1; n <= 3; n++) previews.preview('a', null, { n }, 'light');
    expect(previews.size()).toBe(3);
    expect(previews.preview('a', null, { n: 0 }, 'light')).not.toBe(first);
  });
});

describe('a strip', () => {
  it('is a big picture two and a half times as wide as tall', () => {
    expect(isStripSvg(svg(600, 200))).toBe(true);
    expect(isStripSvg(svg(400, 100))).toBe(false);
    expect(isStripSvg(svg(600, 300))).toBe(false);
    expect(isStripSvg('<svg></svg>')).toBe(false);
  });
});

describe('a look’s key', () => {
  it('reads every field it is drawn in, unset as empty', () => {
    expect(previewLookKey({ theme: 'a', font: undefined }, ['theme', 'font'])).toBe('a|');
    const unset: { theme?: string } = {};
    expect(previewLookKey({ theme: 'a' }, ['theme'])).not.toBe(previewLookKey(unset, ['theme']));
  });
});
