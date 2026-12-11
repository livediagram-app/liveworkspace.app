import { describe, expect, it } from 'vitest';
import { DEFAULT_ESTIMATE_MS, stageProgress, stageWords } from './progress';

// liveworkspace/docs/specs/011-workbench/remove-background.md "In the editor": the bar's stages, always moving forward.

describe('stageProgress', () => {
  it('gives each stage its span, in order', () => {
    const preparing = stageProgress({ stage: 'preparing' });
    const downloadStart = stageProgress({ stage: 'downloading', received: 0, total: 10 });
    const downloadEnd = stageProgress({ stage: 'downloading', received: 10, total: 10 });
    const findingStart = stageProgress({ stage: 'finding', elapsedMs: 0, estimateMs: 1000 });
    const findingLate = stageProgress({ stage: 'finding', elapsedMs: 99_000, estimateMs: 1000 });
    const saving = stageProgress({ stage: 'saving' });
    expect(preparing).toBeLessThan(downloadStart);
    expect(downloadEnd).toBeCloseTo(0.75);
    expect(findingStart).toBeCloseTo(0.75);
    expect(findingLate).toBeLessThan(0.95);
    expect(findingLate).toBeLessThan(saving);
    expect(saving).toBeLessThan(1);
  });

  it('fills the finding stage over the default estimate when none is known, and survives bad numbers', () => {
    const half = stageProgress({ stage: 'finding', elapsedMs: DEFAULT_ESTIMATE_MS / 2 });
    expect(half).toBeGreaterThan(0.75);
    expect(half).toBeLessThan(0.95);
    expect(stageProgress({ stage: 'downloading', received: Number.NaN })).toBeCloseTo(0.05);
  });
});

describe('stageWords', () => {
  it('says each stage, the download in MB', () => {
    expect(stageWords({ stage: 'preparing' })).toBe('Preparing the picture…');
    expect(stageWords({ stage: 'downloading', received: 12_000_000, total: 46_535_900 })).toBe(
      'Downloading the background remover, 12 of 47 MB',
    );
    expect(stageWords({ stage: 'downloading' })).toBe(
      'Downloading the background remover, 0 of 0 MB',
    );
    expect(stageWords({ stage: 'finding' })).toBe('Finding the subject…');
    expect(stageWords({ stage: 'saving' })).toBe('Saving the cut-out…');
  });
});
