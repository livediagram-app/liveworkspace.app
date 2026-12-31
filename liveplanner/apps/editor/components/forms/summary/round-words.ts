// A round as the Summary's picker says it (docs/specs/030-forms/forms.md "The Summary in rounds"): its dates, in the
// reader's locale. Pure.
import type { FormRound } from '@liveplanner/forms';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';

/** "1 Dec 2026 to 4 Jan 2027", "Since 4 Jan 2027" for the current round, "Until 1 Dec 2026" for a first round nobody
 *  knows the start of; '' for one with neither date. */
export function roundDates(rounds: readonly FormRound[], number: number): string {
  const at = (n: number) => {
    const ms = rounds[n - 1]?.startedAt;
    return ms === undefined ? null : DAY_MONTH_YEAR.format(ms);
  };
  const from = at(number);
  const to = at(number + 1);
  if (from && to) return from === to ? from : `${from} to ${to}`;
  if (from) return `Since ${from}`;
  return to ? `Until ${to}` : '';
}

export const responsesText = (n: number) =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? 'response' : 'responses'}`;
