// @vitest-environment jsdom
// How far a lesson left part-way got, kept in this browser (liveworkspace/docs/specs/011-workbench/learn.md
// "Starting a lesson").
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  LEARN_PROGRESS_KEY,
  parseLearnProgress,
  recordLearnProgress,
  stepProgress,
  useLearnProgress,
  watchedProgress,
} from './learn-progress';
import { writeLocalStorageValue } from '../../hooks/ui/useLocalStorageValue';

afterEach(() => {
  writeLocalStorageValue(LEARN_PROGRESS_KEY, '{}');
  localStorage.clear();
});

describe('learn progress', () => {
  it('records how far a lesson got, reads it back live, and clears it once finished', () => {
    const { result } = renderHook(() => useLearnProgress());
    expect(result.current).toEqual({});
    act(() => recordLearnProgress('watch:tidy', { value: 0.6, label: '6 s of 10 s watched' }));
    expect(result.current['watch:tidy']).toEqual({ value: 0.6, label: '6 s of 10 s watched' });
    act(() => recordLearnProgress('watch:tidy', null));
    expect(result.current['watch:tidy']).toBeUndefined();
  });

  it('clears nothing it never had', () => {
    recordLearnProgress('watch:a', { value: 0.1, label: 'a' });
    recordLearnProgress('watch:b', null);
    expect(Object.keys(parseLearnProgress(localStorage.getItem(LEARN_PROGRESS_KEY)))).toEqual([
      'watch:a',
    ]);
  });

  it('leaves out anything malformed and holds a share between 0 and 1', () => {
    expect(parseLearnProgress(null)).toEqual({});
    expect(parseLearnProgress('not json')).toEqual({});
    expect(parseLearnProgress('[1]')).toEqual({});
    expect(parseLearnProgress('"x"')).toEqual({});
    expect(
      parseLearnProgress(
        JSON.stringify({
          ok: { value: 2, label: 'over' },
          low: { value: -1, label: 'under' },
          bad: { value: 'x', label: 'y' },
          inf: { value: null, label: 'z' },
          none: null,
        }),
      ),
    ).toEqual({ ok: { value: 1, label: 'over' }, low: { value: 0, label: 'under' } });
  });

  it('says how much of a replay was watched, and which step a tour was left on', () => {
    expect(watchedProgress(6200, 10)).toEqual({ value: 0.6, label: '6 s of 10 s watched' });
    expect(watchedProgress(99000, 10).label).toBe('10 s of 10 s watched');
    expect(watchedProgress(-5, 0).label).toBe('0 s of 1 s watched');
    expect(stepProgress(1, 5)).toEqual({ value: 0.2, label: 'Step 2 of 5' });
    expect(stepProgress(-3, 0)).toEqual({ value: 0, label: 'Step 1 of 1' });
    expect(stepProgress(9, 4).label).toBe('Step 4 of 4');
  });
});
