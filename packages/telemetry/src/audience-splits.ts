// The audience numbers split into kinds (liveworkspace/docs/specs/008-telemetry/telemetry.md "How people sign in" and
// "Likely real and likely bots"): new liveworkspace accounts and sign-ins to one by the method used, and new visitors
// into likely real and likely bots. Each comes from an event of its own, so a total never changes. The methods are
// counted by the accounts Worker, once an account and once a real sign-in, so they have a total of their own and not the
// sign-ups' and sign-ins', which are per app. They are the one split liveworkspace.app has too.
//
// Kept apart from the five numbers in audience.ts, and sparse: an app is here only for the kinds it sent.

import { METHOD_NOT_KNOWN } from '@liveworkspace/auth-client/sign-in-methods';
import { ACCOUNT_METHOD_EVENTS } from './account-methods';
import { isTelemetrySender, type TelemetrySender } from './apps';
import { VISITOR_KINDS } from './visitor-kinds';

export type TelemetrySplitKey = 'signUps' | 'signIns' | 'newVisitors';
type PerApp<V> = Partial<
  Record<TelemetrySender, Partial<Record<TelemetrySplitKey, Record<string, V>>>>
>;
export type TelemetrySplitCounts = PerApp<number>;

export type TelemetryAudienceSplits<W extends string = string> = {
  // Each app's 30-day series of each kind, on the summary's `daily.days`.
  daily: PerApp<number[]>;
  windows: Record<W, TelemetrySplitCounts>;
  previousWindows: Record<W, TelemetrySplitCounts>;
};

export type AudienceSplit = { split: TelemetrySplitKey; kind: string };

const SPLITS: ReadonlyMap<string, { split: TelemetrySplitKey; kinds: readonly string[] }> = new Map(
  [
    [
      'Session|AccountCreated',
      { split: 'signUps', kinds: ACCOUNT_METHOD_EVENTS['Session·AccountCreated'] },
    ],
    [
      'Session|AccountSignedIn',
      { split: 'signIns', kinds: ACCOUNT_METHOD_EVENTS['Session·AccountSignedIn'] },
    ],
    ['Participant|Judged', { split: 'newVisitors', kinds: VISITOR_KINDS.map((k) => k.token) }],
  ],
);

/** The split and kind an event counts in. A kind the list doesn't have is counted as Not Known, never by its name. */
export function audienceSplitOf(
  category: string,
  action: string,
  type: string | null,
): AudienceSplit | undefined {
  const found = SPLITS.get(`${category}|${action}`);
  if (!found) return undefined;
  const kind = type !== null && found.kinds.includes(type) ? type : METHOD_NOT_KNOWN;
  return { split: found.split, kind };
}

export function emptyAudienceSplits<W extends string>(
  windowKeys: readonly W[],
): TelemetryAudienceSplits<W> {
  const perWindow = () =>
    Object.fromEntries(windowKeys.map((k) => [k, {}])) as Record<W, TelemetrySplitCounts>;
  return { daily: {}, windows: perWindow(), previousWindows: perWindow() };
}

// The app's own record for a split, made on first sight. Null for a name that isn't a sender (say `__proto__`).
function kindsOf<V>(
  bucket: PerApp<V>,
  app: TelemetrySender,
  split: TelemetrySplitKey,
): Record<string, V> | null {
  if (!isTelemetrySender(app)) return null;
  return ((bucket[app] ??= {})[split] ??= {});
}

export function addSplitCount(
  bucket: TelemetrySplitCounts,
  app: TelemetrySender,
  { split, kind }: AudienceSplit,
  n: number,
): void {
  const kinds = kindsOf(bucket, app, split);
  if (kinds) kinds[kind] = (kinds[kind] ?? 0) + n;
}

export function addSplitDay(
  splits: TelemetryAudienceSplits,
  app: TelemetrySender,
  { split, kind }: AudienceSplit,
  idx: number,
  n: number,
  seriesDays: number,
): void {
  const kinds = kindsOf(splits.daily, app, split);
  if (!kinds) return;
  const series = (kinds[kind] ??= Array.from({ length: seriesDays }, () => 0));
  series[idx] = (series[idx] ?? 0) + n;
}
