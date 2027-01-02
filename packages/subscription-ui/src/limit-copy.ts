// What a limit says when it is met (subscription.md "Who pays for an item", "What people see"): one sentence for what
// happened, and one for what a higher tier gives, both built from the contract's rows so a limit is worded once. An
// app with better words for its own feature hands them to LimitNotice instead.
import {
  formatAmount,
  formatTierLimit,
  TIER_LIMITS,
  TIER_NAMES,
  type LimitRow,
  type OwnerView,
} from '@liveworkspace/subscription';
import { periodWord } from './usage';

/** The upgrade button's words, for whichever space it is. */
export { UPGRADE_LABEL } from './upgrade/upgrade-model';

/** "Automation Runs: today's limit of 250 is reached. The count starts again tomorrow." */
export function limitReachedSentence(row: LimitRow, limit: number): string {
  if (limit === 0) return `${row.label} is not included on this tier.`;
  const amount = formatAmount(row, limit);
  if (row.per === 'a day')
    return `${row.label}: today’s limit of ${amount} is reached. The count starts again tomorrow.`;
  if (row.per === 'a month')
    return `${row.label}: this month’s limit of ${amount} is reached. The count starts again next month.`;
  const each = row.per ? ` ${row.per}` : '';
  return `${row.label}: the limit of ${amount}${each} is reached.`;
}

/** "Automation Runs: 45 left today." */
export function nearLimitSentence(row: LimitRow, used: number, limit: number): string {
  const left = formatAmount(row, Math.max(0, limit - used));
  const period = periodWord(row);
  return `${row.label}: ${left} left${period ? ` ${period}` : ''}.`;
}

/** What Pro gives for this row, for someone who may upgrade: "Pro gives 2,000 a member a month." Null where the owner has
 *  it already, or it gives no more. */
export function offerSentence(row: LimitRow, view: OwnerView): string | null {
  if (view.tier !== 'free') return null;
  const higher = formatTierLimit(row, 'pro');
  if (higher === formatTierLimit(row, 'free')) return null;
  const name = TIER_NAMES.pro;
  return TIER_LIMITS.pro[row.key] === null ? `${name} has no limit.` : `${name} gives ${higher}.`;
}

/** What a space's member is told in place of an offer. */
export const ASK_ADMIN_SENTENCE = 'An admin can move this space to Pro.';
