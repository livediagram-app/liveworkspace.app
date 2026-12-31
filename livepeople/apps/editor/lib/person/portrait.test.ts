import { expect, it } from 'vitest';
import { PORTRAIT_SIZE, portraitOf } from './portrait';

const ids = Array.from({ length: 200 }, (_, i) => `person-${i}`);

it('is always the same for the same file, and differs between files', () => {
  expect(portraitOf('a')).toEqual(portraitOf('a'));
  expect(new Set(ids.map((id) => JSON.stringify(portraitOf(id)))).size).toBeGreaterThan(150);
});

it('stays inside its frame', () => {
  for (const { pixels } of ids.map(portraitOf))
    for (const { x, y, w, h } of pixels) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(Math.max(x + w, y + h)).toBeLessThanOrEqual(PORTRAIT_SIZE);
    }
});
