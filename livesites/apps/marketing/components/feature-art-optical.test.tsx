import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { capBandBaselineY } from '@liveworkspace/icons';
import { Avatar as SceneAvatar } from './site-scene/scene-kit';

// The scenes' initials discs centre their letters' cap band, not a guessed offset
// (docs/specs/004-interface-design/optical-alignment.md "SVG text centres on its cap band too"); the Sites audit read
// the collaboration page's "TM" disc 0.51px low (the hero's comment thread, after the feature art's Avatars).
const textY = (svg: string) => Number(/<text[^>]* y="([\d.]+)"/.exec(svg)![1]);

describe('the scenes’ initials discs', () => {
  it('set each baseline half a cap height below the disc’s centre', () => {
    const scene = renderToStaticMarkup(
      <svg>
        <SceneAvatar x={10} y={20} r={13} initials="SW" color="#7c3aed" />
      </svg>,
    );
    expect(textY(scene)).toBeCloseTo(capBandBaselineY(0, 13 * 0.78), 5);
  });
});
