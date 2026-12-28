import { describe, expect, it } from 'vitest';
import { flattenPath, outlineFromPaths, ringArea } from './outline';

describe('flattenPath', () => {
  it('reads lines, relative moves and closes', () => {
    expect(flattenPath('M0 0 L10 0 L10 10 Z m20 0 h5 v5 h-5 z')).toEqual([
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
      [
        [20, 0],
        [25, 0],
        [25, 5],
        [20, 5],
      ],
    ]);
    // Pairs after a move are lines; a closing line back to the start is not repeated.
    expect(flattenPath('M0,0 10,0 10,10 0,0')).toEqual([
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
    ]);
    expect(flattenPath('M0 0 H10 V10')).toEqual([
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
    ]);
  });

  it('flattens curves and arcs', () => {
    const [c] = flattenPath('M0 0 C0 10 10 10 10 0 S20 -10 20 0 Z');
    expect(c!.length).toBeGreaterThan(6);
    const [q] = flattenPath('M0 0 Q5 10 10 0 T20 0 Z');
    expect(q!.length).toBeGreaterThan(4);
    const [a] = flattenPath('M0 0 A5 5 0 0 1 10 0 A5 5 0 0 1 0 0 Z');
    expect(Math.abs(ringArea(a!)) / (Math.PI * 25)).toBeGreaterThan(0.99);
    // An arc too small for its ends grows to reach them; one with no radius is a line.
    expect(flattenPath('M0 0 A1 1 0 1 0 10 0 L5 -5 Z')[0]!.length).toBeGreaterThan(3);
    expect(flattenPath('M0 0 A0 0 0 0 1 10 0 L5 5 Z')[0]).toEqual([
      [0, 0],
      [10, 0],
      [5, 5],
    ]);
    // Smooth curves without a curve before take the current point.
    expect(flattenPath('M0 0 S10 10 20 0 T30 0 L15 -10 Z')[0]!.length).toBeGreaterThan(3);
    expect(flattenPath('M0 0 c0 10 10 10 10 0 q5 -5 0 -10 z')[0]!.length).toBeGreaterThan(4);
  });

  it('reads an arc’s flags run into what follows them, and lines after a close', () => {
    const spaced = flattenPath('M0 0 a5 5 0 0 1 10 0 a5 5 0 0 1 -10 0 z');
    expect(flattenPath('M0 0a5 5 0 0110 0 5 5 0 01-10 0z')).toEqual(spaced);
    expect(flattenPath('M0 0a5 5 0 01 10 0 5 5 0 0 1-10 0z')).toEqual(spaced);
    // A subpath after a close with no move of its own starts where the last one did.
    expect(flattenPath('M0 0 h10 v10 z l0 -5 h5 z')[1]).toEqual([
      [0, 0],
      [0, -5],
      [5, -5],
    ]);
  });

  it('keeps a finely drawn curve round', () => {
    const n = 4000;
    const d = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return `${i ? 'L' : 'M'}${(500 + 500 * Math.cos(a)).toFixed(3)} ${(500 + 500 * Math.sin(a)).toFixed(3)}`;
    }).join('');
    const [ring] = outlineFromPaths([{ d: `${d}Z` }])!.outline.contours;
    expect(ring!.length).toBeLessThan(400);
    // A circle's share of its square.
    expect(Math.abs(ringArea(ring!))).toBeGreaterThan((Math.PI / 4) * 0.998);
  });

  it('keeps what was read from a broken path', () => {
    expect(flattenPath('M0 0 L10 0 L10 10 L')).toEqual([
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
    ]);
    expect(flattenPath('10 10')).toEqual([]);
    expect(flattenPath('M0 0 L10 0 L10 10 X 5')).toEqual([
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
    ]);
  });
});

describe('outlineFromPaths', () => {
  it('cuts the curves of a path drawn small as finely as the same path drawn large', () => {
    const disc = (r: number) => {
      const k = r * 0.5523;
      return `M0 ${-r} C${k} ${-r} ${r} ${-k} ${r} 0 S${k} ${r} 0 ${r} S${-r} ${k} ${-r} 0 S${-k} ${-r} 0 ${-r} Z`;
    };
    // How far the ring strays inside the true circle, as a share of its radius: at each edge's middle.
    const flat = (r: number) => {
      const ring = outlineFromPaths([{ d: disc(r) }])!.outline.contours[0]!;
      return Math.max(
        ...ring.map(([x, y], i) => {
          const [u, v] = ring[(i + 1) % ring.length]!;
          return 1 - 2 * Math.hypot((x + u) / 2 - 0.5, (y + v) / 2 - 0.5);
        }),
      );
    };
    expect(flat(100)).toBeLessThan(0.005);
    expect(flat(12)).toBeLessThan(0.005);
    expect(flat(0.5)).toBeLessThan(0.005);
  });

  it('fits the drawing in the unit square, y up, with its aspect', () => {
    const r = outlineFromPaths([{ d: 'M0 0 H20 V10 H0 Z' }], 'evenodd')!;
    expect(r.aspect).toBe(2);
    expect(r.outline.fill).toBe('evenodd');
    expect(r.outline.contours[0]).toEqual([
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ]);
  });

  it("applies each path's transform", () => {
    const r = outlineFromPaths([
      { d: 'M0 0 H10 V10 H0 Z' },
      { d: 'M0 0 H10 V10 H0 Z', transform: [1, 0, 0, 1, 30, 0] },
    ])!;
    expect(r.aspect).toBe(4);
    expect(r.outline.contours).toHaveLength(2);
  });

  it('thins long straight runs and answers null for nothing drawn', () => {
    const pts = Array.from({ length: 50 }, (_, i) => `L${i} 0`).join(' ');
    const r = outlineFromPaths([{ d: `M0 0 ${pts} L49 10 L0 10 Z` }])!;
    expect(r.outline.contours[0]!.length).toBeLessThan(10);
    expect(outlineFromPaths([{ d: 'M0 0 L10 0 L20 0 Z' }])).toBeNull();
    expect(outlineFromPaths([])).toBeNull();
  });
});
