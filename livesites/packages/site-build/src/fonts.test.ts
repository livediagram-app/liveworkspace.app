import { describe, expect, it } from 'vitest';
import { preloadFont } from './fonts';
import type { FontFile } from './types';

const face = (over: Partial<FontFile>): FontFile => ({
  family: 'Fraunces',
  weight: 400,
  style: 'normal',
  sha: 'x',
  bytes: 1,
  ...over,
});

describe('preloadFont', () => {
  it('preloads the basic Latin subset, though Latin Extended is listed first', () => {
    const files = [
      face({ sha: 'ext', unicodeRange: 'U+0100-02BA, U+02BD-02C5' }),
      face({ sha: 'latin', unicodeRange: 'U+0000-00FF, U+0131, U+0152-0153' }),
    ];
    expect(preloadFont(files, 'Fraunces', 400)?.sha).toBe('latin');
  });

  it('takes the nearest weight first', () => {
    const files = [
      face({ sha: 'w400', unicodeRange: 'U+0000-00FF' }),
      face({ sha: 'w700ext', weight: 700, unicodeRange: 'U+0100-02BA' }),
      face({ sha: 'w700', weight: 700, unicodeRange: 'U+0000-00FF' }),
    ];
    expect(preloadFont(files, 'Fraunces', 700)?.sha).toBe('w700');
  });

  it('preloads nothing without the family', () => {
    expect(preloadFont([face({})], 'Inter', 400)).toBeNull();
    expect(preloadFont([face({})], null, 400)).toBeNull();
  });
});
