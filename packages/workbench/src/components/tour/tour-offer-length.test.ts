// A tour's length on its Get Started row (tour-offer.ts `stepsLength`) counts its steps as the tour's card does
// (useTourEngine's `countableSteps`, "1 of N"): the bookend cards sit outside it (Work Tracker 1660: the row said
// "6 steps" and the tour counted "1 of 5").
import { describe, expect, it } from 'vitest';
import { stepsLength } from './tour-offer';

type Step = { id: string; card?: 'outro' };
const step = (id: string): Step => ({ id });
const outro: Step = { id: 'end', card: 'outro' };

describe('stepsLength', () => {
  it('leaves the outro card out of the count, as the tour card does', () => {
    expect(stepsLength([step('a'), step('b'), step('c'), outro])).toBe('3 steps');
  });

  it('says one step alone, and nothing for a tour with no real step', () => {
    expect(stepsLength([step('a'), outro])).toBe('1 step');
    expect(stepsLength([outro])).toBeUndefined();
    expect(stepsLength([])).toBeUndefined();
  });
});
