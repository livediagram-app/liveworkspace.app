// A limit as SQL can work it out in the statement that enforces it (subscription.md "Meters"): the owner's
// subscription is read, judged against the clock and turned into a number in the same statement that spends or
// adds, so a spend is one statement and nothing can slip between the check and the write.

import {
  isPerMemberLimit,
  RENEWAL_TOLERANCE_MS,
  TIER_LIMITS,
  type LimitKey,
  type OwnerScope,
  type SpendResult,
} from '@liveworkspace/subscription';
import { freeLimits } from '../dev-limits';

/** Unlimited, where SQL needs a number. */
export const UNLIMITED = -1;

/**
 * Whether the subscription row `s` gives its paid tier at the moment bound as `?5`: `liveUntil`
 * (src/subscriptions/state.ts) in SQL, and a test holds the two together. `active` is live for the renewal
 * tolerance past its period's end; `cancelling` and `past_due` until the later of the period's end and grace's.
 */
const LIVE_AT = `((s.state = 'active' AND s.period_end + ${RENEWAL_TOLERANCE_MS} > ?5)
    OR (s.state IN ('cancelling', 'past_due') AND MAX(s.period_end, COALESCE(s.grace_end, 0)) > ?5))`;

/**
 * A `WITH ent(paid, lim)` clause: one row holding whether the owner is on Pro now, and its limit (UNLIMITED
 * for none). Its binds, in order, are `limitBinds`'s.
 */
export const ENTITLED_LIMIT = `WITH ent(paid, lim) AS (
  SELECT s.owner IS NOT NULL,
    CASE WHEN s.owner IS NULL THEN ?1
      WHEN ?2 < 0 THEN ?2
      ELSE ?2 * CASE WHEN ?3 = 1 THEN s.seats ELSE 1 END END
  FROM (SELECT 1) LEFT JOIN subscriptions s ON s.owner = ?4 AND ${LIVE_AT}
)`;

/** How many binds ENTITLED_LIMIT takes: a statement's own start at the next number. */
export const LIMIT_BINDS = 5;

function numeric(value: number | boolean | null): number {
  return typeof value === 'number' ? value : UNLIMITED;
}

/** ENTITLED_LIMIT's binds for one owner and limit: ?1 to ?5. */
export function limitBinds(owner: OwnerScope, key: LimitKey, now: number): (string | number)[] {
  return [
    numeric(freeLimits()[key]),
    numeric(TIER_LIMITS.pro[key]),
    isPerMemberLimit(key) ? 1 : 0,
    owner,
    now,
  ];
}

/** A limit SQL answered, as the contract writes it: null for unlimited. */
function limitFromSql(value: number): number | null {
  return value < 0 ? null : value;
}

/** What a meter's statement answers beside ENTITLED_LIMIT's row: the owner's total, and `paid` and `lim` from `ent`. */
export type MeterRow = { used: number; paid: number; lim: number };

/** A meter's answer as the contract writes it: a spend and a gauge answer alike. */
export function meterResult(ok: boolean, row: MeterRow): SpendResult {
  return {
    ok,
    used: row.used,
    limit: limitFromSql(row.lim),
    tier: row.paid ? 'pro' : 'free',
  };
}
