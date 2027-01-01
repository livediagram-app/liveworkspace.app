import { describe, expect, it } from 'vitest';
import { waveOf } from './wave';

describe('a sound’s waveform', () => {
  it('is the same for a name each time, and another for another', () => {
    expect(waveOf('Client Call.m4a', 80)).toEqual(waveOf('Client Call.m4a', 80));
    expect(waveOf('Client Call.m4a', 80)).not.toEqual(waveOf('Client Call 2.m4a', 80));
  });

  it('stays within its height, and varies', () => {
    for (const name of ['', 'a', 'Client Call 8 Dec.m4a', '日本語.mp3']) {
      const bars = waveOf(name, 80);
      expect(bars).toHaveLength(80);
      expect(Math.min(...bars)).toBeGreaterThanOrEqual(14);
      expect(Math.max(...bars)).toBeLessThanOrEqual(80);
      expect(new Set(bars).size).toBeGreaterThan(10);
    }
  });
});
