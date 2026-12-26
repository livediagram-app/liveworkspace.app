// Cards somebody else holds (docs/specs/012-collaboration/README.md "The card lock"), for what a board does to cards
// without opening them: a tick, a key, a carried or changed selection.
import type { PlanContextValue } from './PlanContext';

type Locks = Pick<PlanContextValue, 'cardLocks'>;

export const cardHeld = (plan: Locks | undefined, id: string): boolean =>
  !!plan?.cardLocks?.has(id);

// "Sam is editing it", or null for a card nobody else holds.
export const cardHeldText = (plan: Locks, id: string): string | null => {
  const holder = plan.cardLocks?.get(id)?.[0];
  return holder ? `${holder.name} is editing it` : null;
};

// The cards of a selection that are free to change.
export const freeCards = (plan: Locks | undefined, ids: readonly string[]): readonly string[] =>
  plan?.cardLocks?.size ? ids.filter((id) => !cardHeld(plan, id)) : ids;

// What follows a change's own words when `held` of its cards were left alone, or nothing.
export const heldStayed = (held: number): string =>
  held === 0
    ? ''
    : `; ${held === 1 ? '1 card someone is editing' : `${held} cards others are editing`} stayed`;
