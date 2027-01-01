import { endUndoBursts } from '@liveworkspace/workbench/lib/undo-bursts';
import { describe, expect, it } from 'vitest';
import { createStepJoin } from './article-step-join';

describe('createStepJoin', () => {
  it('joins the step just made, again and again, each counted as an edit', () => {
    const edits = { current: 3 };
    const step = createStepJoin(edits);
    expect(step.takes()).toBe(false);
    step.made();
    expect([step.takes(), step.takes(), edits.current]).toEqual([true, true, 5]);
  });

  it('joins nothing once another edit, or an undo, has come between', () => {
    const edits = { current: 0 };
    const step = createStepJoin(edits);
    step.made();
    edits.current += 1;
    expect([step.takes(), edits.current]).toEqual([false, 1]);
    step.made();
    endUndoBursts();
    expect([step.takes(), edits.current]).toEqual([false, 1]);
  });
});
