// A journey: phases of steps someone goes through (livepeople/docs/specs/006-person/journeys.md). It is a record, so it is kept,
// exported and shared as the others are, and a step made into an action is one of its actions.
import type { Action, Journey, JourneyPhase, JourneyStep } from './records';

/** The day a step was done, or null. One that became an action is done when the action is. */
export const stepDoneOn = (
  { actions }: { actions: readonly Pick<Action, 'id' | 'doneOn'>[] },
  { action, doneOn }: Pick<JourneyStep, 'action' | 'doneOn'>,
): string | null => (action ? (actions.find(({ id }) => id === action)?.doneOn ?? null) : doneOn);

export const stepsOf = ({ phases }: Pick<Journey, 'phases'>): JourneyStep[] =>
  phases.flatMap(({ steps }) => steps);

export function progressOf(
  journey: Pick<Journey, 'phases' | 'actions'>,
  phase?: JourneyPhase,
): { done: number; all: number } {
  const steps = phase ? phase.steps : stepsOf(journey);
  return {
    done: steps.filter((step) => stepDoneOn(journey, step) !== null).length,
    all: steps.length,
  };
}

/** Every step is done, and there is at least one. */
export const isComplete = (journey: Pick<Journey, 'phases' | 'actions'>): boolean => {
  const { done, all } = progressOf(journey);
  return all > 0 && done === all;
};

const changed = (journey: Journey, id: string, change: (step: JourneyStep) => JourneyStep) => ({
  ...journey,
  phases: journey.phases.map((phase) => ({
    ...phase,
    steps: phase.steps.map((step) => (step.id === id ? change(step) : step)),
  })),
});

/** Ticks a step that has no action of its own. */
export const withStepDone = (journey: Journey, id: string, doneOn: string | null): Journey =>
  changed(journey, id, (step) => (step.action ? step : { ...step, doneOn }));

/** The step as an action, for the person unless it is given to someone, done already if the step was. */
export function withAction(journey: Journey, id: string, actionId: string): Journey {
  const step = stepsOf(journey).find((s) => s.id === id);
  if (!step || step.action) return journey;
  const { title: text, doneOn } = step;
  return {
    ...changed(journey, id, (s) => ({ ...s, action: actionId, doneOn: null })),
    actions: [...journey.actions, { id: actionId, text, due: null, doneOn, assignee: null }],
  };
}

/** Back to a plain step, keeping whether it is done. */
export function withoutAction(journey: Journey, id: string): Journey {
  const step = stepsOf(journey).find((s) => s.id === id);
  if (!step?.action) return journey;
  const doneOn = stepDoneOn(journey, step);
  return {
    ...changed(journey, id, (s) => ({ ...s, action: null, doneOn })),
    actions: journey.actions.filter((action) => action.id !== step.action),
  };
}

/** The journey as it is saved: empty rows dropped, and the actions of steps that went. */
export function tidyJourney(journey: Journey): Journey {
  const phases = journey.phases
    .map((phase) => ({ ...phase, steps: phase.steps.filter((step) => step.title.trim()) }))
    .filter((phase) => phase.title.trim() || phase.steps.length > 0)
    .map((phase, i) => ({ ...phase, title: phase.title.trim() || `Phase ${i + 1}` }));
  const kept = new Set(
    phases.flatMap((phase) => phase.steps.flatMap(({ action }) => action ?? [])),
  );
  return { ...journey, phases, actions: journey.actions.filter(({ id }) => kept.has(id)) };
}
