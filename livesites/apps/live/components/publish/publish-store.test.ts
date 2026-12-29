import { describe, expect, it } from 'vitest';
import { runAfter, type PublishRun } from './publish-store';

const start: PublishRun = {
  steps: [],
  percent: 2,
  outcome: null,
  failure: null,
  warnings: [],
  startedAt: 0,
};

describe('runAfter', () => {
  it('ticks every step before the one that arrives', () => {
    let run = runAfter(start, { type: 'step', step: 'snapshot', detail: '' });
    run = runAfter(run, { type: 'step', step: 'pictures', detail: '' });
    run = runAfter(run, { type: 'step', step: 'pictures', detail: '23 pictures resized' });
    run = runAfter(run, { type: 'step', step: 'build', detail: '' });
    expect(run.steps.map((s) => [s.step, s.done])).toEqual([
      ['snapshot', true],
      ['pictures', true],
      ['build', false],
    ]);
    expect(run.steps[1]!.detail).toBe('23 pictures resized');
    expect(run.percent).toBeGreaterThan(30);
    expect(run.outcome).toBeNull();
  });

  it('never moves the bar back', () => {
    const late = runAfter({ ...start, percent: 70 }, { type: 'step', step: 'build', detail: '' });
    expect(late.percent).toBe(70);
  });

  it('finishes every step when done', () => {
    const run = runAfter(runAfter(start, { type: 'step', step: 'upload', detail: '' }), {
      type: 'done',
      status: {} as never,
      warnings: [
        { code: 'alt_missing', route: '/', message: 'A picture has no text', blocking: false },
      ],
    });
    expect(run.outcome).toBe('done');
    expect(run.percent).toBe(100);
    expect(run.steps.every((s) => s.done)).toBe(true);
    expect(run.warnings).toHaveLength(1);
  });

  it('keeps what failed', () => {
    const run = runAfter(start, {
      type: 'failed',
      error: 'checks_failed',
      message: 'Fix these',
      problems: [
        { code: 'link_broken', route: '/menu', message: 'A link goes nowhere', blocking: true },
      ],
    });
    expect(run.outcome).toBe('failed');
    expect(run.failure?.problems).toHaveLength(1);
  });
});
