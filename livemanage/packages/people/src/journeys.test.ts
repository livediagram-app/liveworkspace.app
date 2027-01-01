import { describe, expect, it } from 'vitest';
import {
  isComplete,
  progressOf,
  stepDoneOn,
  stepsOf,
  tidyJourney,
  withAction,
  withoutAction,
  withStepDone,
} from './journeys';
import type { Journey, JourneyStep } from './records';

const step = (id: string, over: Partial<JourneyStep> = {}): JourneyStep => ({
  id,
  title: id,
  text: '',
  doneOn: null,
  action: null,
  ...over,
});
const journey: Journey = {
  kind: 'journey',
  date: '2027-01-01',
  title: 'New Starter',
  phases: [
    { id: 'p1', title: 'Before', steps: [step('a'), step('b', { doneOn: '2027-01-02' })] },
    { id: 'p2', title: 'After', steps: [step('c')] },
  ],
  actions: [],
};
const find = (j: Journey, id: string) => stepsOf(j).find((s) => s.id === id)!;

describe('a journey', () => {
  it('counts its steps, whole or one phase, and is complete only with every one done', () => {
    expect(progressOf(journey)).toEqual({ done: 1, all: 3 });
    expect(progressOf(journey, journey.phases[1])).toEqual({ done: 0, all: 1 });
    expect(isComplete(journey)).toBe(false);
    expect(isComplete({ phases: [], actions: [] })).toBe(false);
    const all = withStepDone(withStepDone(journey, 'a', '2027-01-03'), 'c', '2027-01-03');
    expect(isComplete(all)).toBe(true);
  });

  it('makes a step an action, which then says whether it is done', () => {
    const made = withAction(journey, 'b', 'x');
    expect(made.actions).toEqual([
      { id: 'x', text: 'b', due: null, doneOn: '2027-01-02', assignee: null },
    ]);
    expect(find(made, 'b')).toMatchObject({ action: 'x', doneOn: null });
    expect(stepDoneOn(made, find(made, 'b'))).toBe('2027-01-02');
    // Ticking the step itself does nothing now, nor does making it one twice.
    expect(find(withStepDone(made, 'b', null), 'b')).toEqual(find(made, 'b'));
    expect(withAction(made, 'b', 'y')).toBe(made);
    expect(withAction(journey, 'gone', 'y')).toBe(journey);
    // An action that has gone leaves its step open.
    expect(stepDoneOn({ actions: [] }, find(made, 'b'))).toBeNull();
  });

  it('goes back to a plain step that is still done', () => {
    const back = withoutAction(withAction(journey, 'b', 'x'), 'b');
    expect(back).toEqual(journey);
    expect(withoutAction(journey, 'a')).toBe(journey);
  });

  it('is saved without its empty rows, or the actions of steps that went', () => {
    const made = withAction(withAction(journey, 'a', 'x'), 'c', 'y');
    const edited: Journey = {
      ...made,
      phases: [
        {
          ...made.phases[0]!,
          title: ' ',
          steps: [find(made, 'a'), step('plain'), step('blank', { title: ' ' })],
        },
        { ...made.phases[1]!, steps: [{ ...find(made, 'c'), title: '' }] },
        { id: 'p3', title: '', steps: [] },
      ],
    };
    const tidy = tidyJourney(edited);
    expect(tidy.phases.map((p) => [p.title, p.steps.map((s) => s.id)])).toEqual([
      ['Phase 1', ['a', 'plain']],
      ['After', []],
    ]);
    expect(tidy.actions.map((a) => a.id)).toEqual(['x']);
  });
});
