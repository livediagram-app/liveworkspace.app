import { COARSE_PICTURE, SHARP_PICTURE } from '@liveworkspace/model-core/testing/pictures';
import { describe, expect, it } from 'vitest';
import { planPalette } from '@liveplanner/project';
import { embedArt } from './dashboard-card-art';

// docs/specs/013-workspace/embeds.md "Embed File on a Dashboard": an export draws the slot's snapshot under the file's
// name, never the live file.
const r = { x: 0, y: 0, width: 400, height: 300 };
const p = planPalette('light');

describe('an Embed File’s picture', () => {
  it('says no file is chosen yet when the slot is empty', () => {
    expect(embedArt({}, r, p)).toContain('No file chosen yet');
  });

  it('draws the name over the snapshot', () => {
    const svg = embedArt({ liveName: 'Roadmap', livePoster: COARSE_PICTURE }, r, p);
    expect(svg).toContain('Roadmap');
    expect(svg).toContain(`<image href="${COARSE_PICTURE}"`);
    expect(svg).toContain('y="24"');
  });

  it('draws the file’s own picture when the export was given it, and never a stored one that is not coarse', () => {
    const embed = {
      liveItem: { app: 'livediagram', itemId: 'd1' } as const,
      liveName: 'Roadmap',
      livePoster: COARSE_PICTURE,
    };
    expect(embedArt(embed, r, p, new Map([['d1', SHARP_PICTURE]]))).toContain(SHARP_PICTURE);
    expect(embedArt(embed, r, p, new Map())).toContain(COARSE_PICTURE);
    expect(embedArt({ ...embed, livePoster: SHARP_PICTURE }, r, p)).not.toContain('<image');
  });

  it('draws the name alone when there is no snapshot', () => {
    const svg = embedArt({ liveName: 'Roadmap' }, r, p);
    expect(svg).toContain('Roadmap');
    expect(svg).not.toContain('<image');
  });

  it('escapes a poster that is not a plain data URL', () => {
    expect(embedArt({ liveName: 'x', livePoster: 'a"b' }, r, p)).not.toContain('a"b');
  });
});
