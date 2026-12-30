// Outcome readers for the suites: the success or the single refusal, failing the test otherwise.

import type { EditRejection, ResultLine } from '../../wire';
import { expect } from 'vitest';
import { formatResultLines } from '../format-results';
import type { ApplyOutcome, ApplySuccess } from '../types';

export function applied<T, R, L extends ResultLine>(
  outcome: ApplyOutcome<T, R, L>,
): ApplySuccess<T, L> {
  expect(outcome).not.toHaveProperty('errors');
  return outcome as ApplySuccess<T, L>;
}

export function refused<T, R extends EditRejection, L>(outcome: ApplyOutcome<T, R, L>): R {
  expect(outcome).toHaveProperty('errors');
  return (outcome as { errors: R[] }).errors[0]!;
}

// The result lines as the answer prints them.
export const lines = <T, R, L extends ResultLine>(outcome: ApplyOutcome<T, R, L>) =>
  formatResultLines(applied(outcome).results);
