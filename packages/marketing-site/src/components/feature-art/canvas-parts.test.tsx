import { capBandBaselineY } from '@liveworkspace/icons';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Avatar } from './canvas-parts';

// The initials disc centres its letters' cap band, not a guessed offset (each product's
// docs/specs/004-interface-design/optical-alignment.md "SVG text centres on its cap band too").
describe('the canvas cards’ initials disc', () => {
  it('sets its baseline half a cap height below the disc’s centre', () => {
    const svg = renderToStaticMarkup(
      <svg>
        <Avatar cx={10} cy={20} r={5.5} color="#10b981" initials="TM" />
      </svg>,
    );
    expect(Number(/<text[^>]* y="([\d.]+)"/.exec(svg)![1])).toBeCloseTo(
      capBandBaselineY(20, 5.5 * 0.95),
      5,
    );
  });
});
