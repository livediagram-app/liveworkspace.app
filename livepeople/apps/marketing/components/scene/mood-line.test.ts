import { describe, expect, it } from 'vitest';
import { MOOD_Y, moodPath, YEAR_POINTS } from '@livepeople/ui/scene/mood-line';
import { MOODS } from '@livepeople/ui/scene/mood';

describe('the mood line', () => {
  it('puts a better mood higher', () => {
    const heights = MOODS.map((mood) => MOOD_Y[mood]);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
  });

  it('runs left to right, off both edges, through every point', () => {
    const xs = YEAR_POINTS.map(([x]) => x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    const d = moodPath(YEAR_POINTS);
    expect(d).toMatch(/^M-2 /);
    for (const [x, mood] of YEAR_POINTS) expect(d).toContain(` ${x} ${MOOD_Y[mood]}`);
    expect(d).not.toMatch(/NaN|undefined/);
  });
});
