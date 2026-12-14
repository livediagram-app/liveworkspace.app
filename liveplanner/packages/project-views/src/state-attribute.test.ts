import { describe, expect, it } from 'vitest';
import { shapeAt } from './__fixtures__/build';
import { stateAttributeOf } from './state-attribute';

const state = (kind: Parameters<typeof shapeAt>[0], extra: Record<string, unknown> = {}) =>
  stateAttributeOf({ ...shapeAt(kind, 'x', 0, 0), ...extra })
    .map((a) => a.text)
    .join(' ');

describe('stateAttributeOf (R14, VW22)', () => {
  it('names a pick only when set', () => {
    expect(state('picker', { pickerResult: 'Sam Lee' })).toBe('picked="Sam Lee"');
    expect(state('picker', { pickerResult: undefined })).toBe('');
    // Remove Once Drawn (picker.md): how many have had their turn.
    expect(
      state('picker', {
        pickerResult: 'Sam',
        pickerRemoveDrawn: true,
        pickerDrawn: ['Ada', 'Sam'],
      }),
    ).toBe('picked=Sam drawn=2');
    expect(state('picker', { pickerRemoveDrawn: true })).toBe('drawn=0');
  });

  it('gives every other kind none', () => {
    expect(state('square')).toBe('');
  });

  it('says what a session button starts', () => {
    expect(state('session-button', { session: { tool: 'timer', minutes: 10 } })).toBe(
      'session=timer:10m',
    );
    expect(state('session-button', { session: { tool: 'vote', dots: 3 } })).toBe('session=vote:3');
    expect(state('session-button', { session: { tool: 'stopwatch' } })).toBe('session=stopwatch');
  });
});
