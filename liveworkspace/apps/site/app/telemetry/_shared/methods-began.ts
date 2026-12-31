// When new accounts and sign-ins began to be counted by method, once each, by the accounts Worker
// (liveworkspace/docs/specs/008-telemetry/telemetry.md "How people sign in", "When it began"): what the charts say while
// the 30 days reach behind it, and whether the span before a window can be compared with it.
import {
  isAccountMethodPair,
  type TelemetryCount,
  type TelemetrySummary,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';
import { isRetiredSignInMethod } from './retired-sign-in-methods';
import { windowDays } from './windows';

/** The first day counted this way; `none` when nothing has been yet; null when every day shown was. */
export type MethodsBegan = number | 'none' | null;

// Sign-ups and sign-ins an app counts with no method beside them. A few are only people opening another app from an
// open session, which uses none; this many with not one method among them were counted before the methods were.
const COUNTED_BEFORE = 10;

type Kind = 'method' | 'old' | 'arrival' | null;
function kindOf(category: string, action: string): Kind {
  if (category !== 'Session') return null;
  if (isAccountMethodPair(category, action)) return 'method';
  if (isRetiredSignInMethod(category, action)) return 'old';
  return action === 'SignedUp' || action === 'SignedIn' ? 'arrival' : null;
}

/** Reads the summary as the service sent it: an app's dashboard drops the retired events this looks for. */
export function methodsBegan({ daily }: TelemetrySummary): MethodsBegan {
  if (!daily) return null;
  const end = daily.days.length;
  let first = end;
  let old = end;
  const arrivals = daily.days.map(() => 0);
  for (const [key, series] of Object.entries(daily.byMetric)) {
    const [category = '', action = ''] = key.split('|');
    const kind = kindOf(category, action);
    if (!kind) continue;
    const from = series.findIndex((n) => n > 0);
    if (from < 0) continue;
    if (kind === 'method') first = Math.min(first, from);
    else if (kind === 'old') old = Math.min(old, from);
    else series.forEach((n, i) => (arrivals[i] = (arrivals[i] ?? 0) + n));
  }
  const before = arrivals.slice(0, first).reduce((a, b) => a + b, 0);
  if (first === end) return old < end || before > 0 ? 'none' : null;
  return old <= first || before >= COUNTED_BEFORE ? (daily.days[first] ?? null) : null;
}

/** Whether the whole span before a window was counted this way, so a change against it means something. */
export function methodsComparable(
  summary: TelemetrySummary,
  active: TelemetryWindowKey,
  began: MethodsBegan,
): boolean {
  if (began === 'none') return false;
  const days = summary.daily?.days ?? [];
  const start = days.length - 2 * windowDays(active);
  // The first day itself was only counted from some hour of it.
  if (began !== null) return start > days.indexOf(began);
  if (start >= 0) return true;
  // The 30 days behind the series: any the old way, or many arrivals and no method, is a span from before.
  const counts: Record<Exclude<Kind, null>, number> = { method: 0, old: 0, arrival: 0 };
  for (const row of summary.previousWindows?.[active].rows ?? ([] as TelemetryCount[])) {
    const kind = kindOf(row.category, row.action);
    if (kind) counts[kind] += row.count;
  }
  return counts.old === 0 && (counts.method > 0 || counts.arrival < COUNTED_BEFORE);
}
