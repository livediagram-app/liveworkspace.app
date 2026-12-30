// @vitest-environment jsdom
// A site's placeholder (docs/specs/006-site/site-snapshots.md "The sketch is a site's, never a diagram's").
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SITE_SKETCH_CYCLE_MS, SiteSketch, sketchPhaseMs } from './SiteSketch';

afterEach(cleanup);

describe('SiteSketch', () => {
  it('draws a browser window with a header, a hero and two cards, dashed while nothing is drawn', () => {
    render(<SiteSketch caption="Nothing drawn yet" />);
    const svg = document.querySelector('[data-site-sketch="empty"] svg')!;
    expect(svg.querySelectorAll('rect')).toHaveLength(5);
    expect(svg.querySelector('rect')!.getAttribute('stroke-dasharray')).toBe('3 2.5');
    // No connector paths with arrowheads: one line, the window's bar.
    expect(svg.querySelectorAll('path')).toHaveLength(1);
    expect(document.body.textContent).toContain('Nothing drawn yet');
  });

  it('lights its blocks in turn while loading, reduced motion keeping them still', () => {
    render(<SiteSketch loading seed="site-1" />);
    const blocks = [
      ...document.querySelectorAll('[data-site-sketch="loading"] rect.animate-pulse'),
    ];
    expect(blocks).toHaveLength(4);
    expect(
      blocks.every((b) => b.getAttribute('class')!.includes('motion-reduce:animate-none')),
    ).toBe(true);
    const delays = blocks.map((b) => (b as SVGElement).style.animationDelay);
    expect(new Set(delays).size).toBe(4);
  });

  it('starts each site at its own point in the loop', () => {
    expect(sketchPhaseMs('a')).toBeLessThan(SITE_SKETCH_CYCLE_MS);
    expect(sketchPhaseMs('a')).toBe(sketchPhaseMs('a'));
    expect(sketchPhaseMs('a')).not.toBe(sketchPhaseMs('b'));
  });
});
