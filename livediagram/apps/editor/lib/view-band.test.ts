import { describe, expect, it } from 'vitest';
import { bandBeside } from './view-band';

const band = { left: 0, top: 0, right: 1000, bottom: 800 };

describe('bandBeside', () => {
  it('keeps the band when the panel is clear of it', () => {
    expect(bandBeside(band, { left: 1100, top: 0, right: 1400, bottom: 300 })).toBe(band);
  });

  it('takes the strip left of a panel docked bottom right', () => {
    expect(bandBeside(band, { left: 600, top: 400, right: 1000, bottom: 800 })).toEqual({
      ...band,
      right: 600,
    });
  });

  it('takes the strip above a wide, short panel', () => {
    expect(bandBeside(band, { left: 0, top: 600, right: 1000, bottom: 800 })).toEqual({
      ...band,
      bottom: 600,
    });
  });

  it('takes the right or lower strip where those are larger', () => {
    expect(bandBeside(band, { left: 0, top: 0, right: 300, bottom: 800 })).toEqual({
      ...band,
      left: 300,
    });
    expect(bandBeside(band, { left: 0, top: 0, right: 1000, bottom: 200 })).toEqual({
      ...band,
      top: 200,
    });
  });

  it('keeps the band when the panel covers all of it', () => {
    expect(bandBeside(band, { left: -10, top: -10, right: 1010, bottom: 810 })).toBe(band);
  });
});
