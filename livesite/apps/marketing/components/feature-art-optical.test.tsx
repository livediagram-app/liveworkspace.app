import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { capBandBaselineY } from '@liveworkspace/icons';
import { Avatar as CanvasAvatar } from './feature-art/canvas-parts';
import { Avatar as ModeAvatar } from './feature-art/mode-parts';
import { CursorMark } from './hero-cursor';
import { Avatar as SceneAvatar } from './site-scene/scene-chrome';

// The feature art's initials discs centre their letters' cap band, not a guessed offset
// (docs/specs/004-interface-design/optical-alignment.md "SVG text centres on its cap band too"); the Sites audit read
// the collaboration page's "TM" disc 0.51px low (the hero's comment thread, after the feature art's Avatars).
const textY = (svg: string) => Number(/<text[^>]* y="([\d.]+)"/.exec(svg)![1]);

describe('the feature art’s initials discs', () => {
  it('set each baseline half a cap height below the disc’s centre, at any size', () => {
    const canvas = renderToStaticMarkup(
      <svg>
        <CanvasAvatar cx={10} cy={20} r={5.5} color="#10b981" initials="TM" />
      </svg>,
    );
    expect(textY(canvas)).toBeCloseTo(capBandBaselineY(20, 5.5 * 0.95), 5);
    const mode = renderToStaticMarkup(
      <svg>
        <ModeAvatar x={10} y={30} r={4} colour="#10b981" initials="TM" />
      </svg>,
    );
    expect(textY(mode)).toBeCloseTo(capBandBaselineY(30, 4 * 0.95), 5);
  });

  it('set the scenes’ avatar discs and the cursor badges the same way', () => {
    const scene = renderToStaticMarkup(
      <svg>
        <SceneAvatar x={10} y={20} r={13} initials="SW" color="#7c3aed" />
      </svg>,
    );
    expect(textY(scene)).toBeCloseTo(capBandBaselineY(0, 13 * 0.78), 5);
    for (const badge of ['initials', 'name', 'wide-name'] as const) {
      const cursor = renderToStaticMarkup(
        <svg>
          <CursorMark colour="#ec4899" label="JR" badge={badge} />
        </svg>,
      );
      const [, top, height] = /<rect x="10" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/.exec(
        cursor,
      )!;
      const size = Number(/font-size="([\d.]+)"/.exec(cursor)![1]);
      expect(textY(cursor)).toBeCloseTo(
        capBandBaselineY(Number(top) + Number(height) / 2, size),
        5,
      );
    }
  });
});
