// An enquiry's state from how its rules and its places went (docs/specs/040-publishing/enquiries.md "How an answer
// travels" 5 and 6; blueprint enquiries.md "A run"). Pure.
import type { AutomationResult } from '@liveworkspace/automations';
import type { EnquiryPlace, EnquiryReason, EnquiryState } from '@livesites/api-schema/enquiries';

/** A place as it is kept. `rule`: whose. `until`: when a limit is tried again. `reached`: of typed-in addresses, those
 *  it went to. */
export type PlaceRecord = Omit<EnquiryPlace, 'key'> & {
  rule: string;
  until?: number;
  reached?: string[];
  /** How many times a person has sent it on since it arrived. */
  again?: number;
};
/** How a rule ended for it. `why`: it never acted. `paid`: its run is spent, so a later try spends none. */
export type RuleRecord = {
  result?: AutomationResult;
  why?: 'day' | 'month' | 'access';
  until?: number;
  paid?: true;
};
export type Places = Record<string, PlaceRecord>;
export type Rules = Record<string, RuleRecord>;

export type Standing = {
  state: EnquiryState;
  reason: EnquiryReason | null;
  /** When to try again by itself, for a limit. */
  retryAt: number | null;
};

// The one worth saying first: what a person has to do something about, then what puts itself right.
const ORDER: readonly EnquiryReason[] = [
  'access',
  'month',
  'failed',
  'unsure',
  'limit',
  'waiting',
  'no_match',
];

const OF_PLACE: Readonly<Partial<Record<PlaceRecord['state'], EnquiryReason>>> = {
  failed: 'failed',
  limit: 'limit',
  month: 'month',
  unsure: 'unsure',
};

export function standingOf(rules: Rules, places: Places): Standing {
  const held = Object.values(places);
  // A place being sent to, or a rule that has begun and not ended: a restart may have cut it off between two places.
  const going = Object.values(rules).some((r) => !r.result && !r.why);
  if (going || held.some((p) => p.state === 'sending'))
    return { state: 'new', reason: null, retryAt: null };
  const why = new Set<EnquiryReason>();
  const untils: number[] = [];
  for (const p of held) {
    const reason = OF_PLACE[p.state];
    if (!reason) continue;
    why.add(reason);
    if (reason === 'limit') untils.push(p.until ?? 0);
  }
  for (const r of Object.values(rules)) {
    if (r.why === 'day') {
      why.add('limit');
      untils.push(r.until ?? 0);
    } else if (r.why) why.add(r.why);
  }
  const reached = held.some((p) => p.state === 'sent');
  if (why.size === 0 && !reached)
    why.add(Object.values(rules).some((r) => r.result === 'waiting') ? 'waiting' : 'no_match');
  if (why.size === 0) return { state: 'sent', reason: null, retryAt: null };
  return {
    state: 'unsent',
    reason: ORDER.find((r) => why.has(r))!,
    retryAt: untils.length > 0 ? Math.min(...untils) : null,
  };
}
