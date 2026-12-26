import { describe, expect, it } from 'vitest';
import { modelSketchSvg } from './sketch';

const rect = { x: 10, y: 20, width: 400, height: 300 };

describe('modelSketchSvg', () => {
  it('draws the plate and each solid, leaving holes and unlettered text out', () => {
    const svg = modelSketchSvg(
      {
        parts: [
          { id: 'a', shape: 'box', size: [40, 20, 10], at: [0, 0, 0], colour: '#f97316' },
          { id: 'b', shape: 'sphere', size: [10, 10, 10], at: [30, 0, 0], colour: '#3b82f6' },
          {
            id: 'h',
            shape: 'cylinder',
            size: [5, 5, 30],
            at: [0, 0, 0],
            colour: '#000000',
            hole: true,
          },
          {
            id: 't',
            shape: 'text',
            size: [30, 8, 3],
            at: [0, 0, 10],
            colour: '#111111',
            text: 'Hi',
          },
        ],
      },
      rect,
    );
    expect(svg).toContain('data-model-sketch');
    // The plate (clipped to the page) and the box's three faces.
    expect(svg.match(/<path /g)).toHaveLength(4);
    expect(svg).toContain('fill="#f97316"');
    expect(svg).toContain('<circle');
    expect(svg).not.toContain('#000000');
    expect(svg).not.toContain('#111111');
    expect(svg).toContain('<rect x="10" y="20" width="400" height="300"/>');
  });

  it('draws an outline turned as its part is', () => {
    // A square with a corner cut, 40 x 40 x 4, flat and stood up facing the front.
    const ring: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 0.5],
      [0.5, 1],
      [0, 1],
    ];
    const face = (turn?: [number, number, number]) => {
      const svg = modelSketchSvg(
        {
          parts: [
            {
              id: 'o',
              shape: 'outline',
              size: [40, 40, 4],
              at: [0, 0, 0],
              colour: '#f97316',
              outline: { contours: [ring], fill: 'nonzero' },
              ...(turn ? { turn } : {}),
            },
          ],
        },
        rect,
      );
      const last = svg.match(/ d="M([^"]*)Z"\/>(?!.*<path)/)![1]!;
      return last.split('L').map((p) => p.split(' ').map(Number) as [number, number]);
    };
    const side = ([a, b]: [number, number][], [c, d]: [number, number][]) =>
      Math.hypot(a![0] - b![0], a![1] - b![1]) / Math.hypot(c![0] - d![0], c![1] - d![1]);
    const flat = face();
    const stood = face([90, 0, 0]);
    // Flat, its left edge runs back across the plate; stood up, it is upright on the page.
    expect(Math.abs(flat[0]![0] - flat[4]![0])).toBeGreaterThan(20);
    expect(Math.abs(stood[0]![0] - stood[4]![0])).toBeLessThan(0.2);
    expect(stood[4]![1]).toBeLessThan(stood[0]![1]);
    // Turned a quarter about its middle, the cut corner goes round with it.
    const quarter = face([0, 0, 90]);
    expect(side([quarter[2]!, quarter[3]!], [quarter[0]!, quarter[1]!])).not.toBeCloseTo(
      side([flat[2]!, flat[3]!], [flat[0]!, flat[1]!]),
      1,
    );
    // Turned over, it is still drawn from its far side to the near one.
    expect(face([180, 0, 0])).toHaveLength(5);
  });

  it('draws the empty plate for a model with no parts', () => {
    const svg = modelSketchSvg({ parts: [] }, rect, { dark: true });
    expect(svg.match(/<path /g)).toHaveLength(1);
    // The sheet in its surface's colour: the default Textured PEI, then a Cool Plate.
    expect(svg).toContain('#a8834e');
    expect(modelSketchSvg({ parts: [], surface: 'cool' }, rect)).toContain('#34363a');
  });
});
