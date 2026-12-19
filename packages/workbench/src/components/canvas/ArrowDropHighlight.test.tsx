// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ArrowDropHighlight } from './ArrowDropHighlight';

// livediagram docs/specs/008-canvas/canvas-and-palette.md "Drop zones while drawing": the shape an arrow
// attaches to, ringed in client coordinates at any zoom and pan.

const ring = (c: HTMLElement) => c.querySelector('svg[data-arrow-drop-highlight] rect')!;

describe('ArrowDropHighlight', () => {
  it('rings the box a few pixels off it, through the pan and the zoom', () => {
    const { container } = render(
      <ArrowDropHighlight
        box={{ x: 100, y: 50, width: 40, height: 20, rotation: 0 }}
        origin={{ left: 10, top: 20 }}
        zoom={2}
      />,
    );
    const rect = ring(container);
    // Centre (10 + 120 * 2, 20 + 60 * 2) = (250, 140); size (80 + 8) x (40 + 8).
    expect(rect.getAttribute('x')).toBe('206');
    expect(rect.getAttribute('y')).toBe('116');
    expect(rect.getAttribute('width')).toBe('88');
    expect(rect.getAttribute('height')).toBe('48');
    expect(rect.getAttribute('transform')).toBeNull();
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('class')).toContain('pointer-events-none');
  });

  it('turns with a turned shape, about its centre', () => {
    const { container } = render(
      <ArrowDropHighlight
        box={{ x: 0, y: 0, width: 100, height: 100, rotation: 45 }}
        origin={{ left: 0, top: 0 }}
        zoom={1}
      />,
    );
    expect(ring(container).getAttribute('transform')).toBe('rotate(45 50 50)');
  });
});
