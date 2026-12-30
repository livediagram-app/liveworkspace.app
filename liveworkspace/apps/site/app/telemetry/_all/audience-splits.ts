// The audience numbers split into kinds on All Apps' Visitors & Accounts (liveworkspace/docs/specs/008-telemetry/
// telemetry.md "How people sign in" and "Likely real and likely bots"): sign-ups and sign-ins by the method used, and
// new visitors into likely real and likely bots, for every app added up or one. Pure, so the section only renders.
//
// A split always adds up to the total the tiles show: what no kind was counted for is Not Known.

import {
  SIGN_IN_METHOD_TITLES,
  SIGN_IN_METHOD_TOKENS,
  METHOD_NOT_KNOWN,
} from '@liveworkspace/auth-client/sign-in-methods';
import {
  TELEMETRY_APPS,
  VISITOR_KINDS,
  type TelemetrySplitCounts,
  type TelemetrySplitKey,
  type TelemetrySummary,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';
import { audienceSeries, ratio, TOTAL, type AudienceScope } from './apps-compared';

export type SplitKindRow = {
  kind: string;
  title: string;
  now: number;
  before: number;
  // Of the window's total; null when it is empty.
  share: number | null;
};

export type AudienceSplitView = {
  rows: SplitKindRow[];
  total: { now: number; before: number };
  // Whether the span before was counted by kind, so a kind can be compared with it.
  comparable: boolean;
};

const METHOD_KINDS = SIGN_IN_METHOD_TOKENS.filter((t) => t !== METHOD_NOT_KNOWN).map((token) => ({
  token: token as string,
  title: SIGN_IN_METHOD_TITLES[token],
}));

/** Each split's kinds, in the order they are always listed. Not Known comes after them. */
export const SPLIT_KINDS: Record<TelemetrySplitKey, readonly { token: string; title: string }[]> = {
  signUps: METHOD_KINDS,
  signIns: METHOD_KINDS,
  newVisitors: VISITOR_KINDS,
};

const NOT_KNOWN = { token: METHOD_NOT_KNOWN as string, title: SIGN_IN_METHOD_TITLES.Unknown };

// Of a span's total, how much has to have a kind before a kind is compared with it. Short of all of it, since a page
// open from before counting began still sends a few without one.
const COMPARABLE_FROM = 0.95;

const appsOf = (scope: AudienceScope) => (scope === TOTAL ? TELEMETRY_APPS : [scope]);

function countsOf(
  bucket: TelemetrySplitCounts | undefined,
  scope: AudienceScope,
  split: TelemetrySplitKey,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const app of appsOf(scope))
    for (const [kind, n] of Object.entries(bucket?.[app]?.[split] ?? {}))
      out.set(kind, (out.get(kind) ?? 0) + n);
  return out;
}

const sum = (counts: Map<string, number>) => [...counts.values()].reduce((a, b) => a + b, 0);

/** A split's rows for the scope and window. Not Known is there only when something isn't known. */
export function splitView(
  summary: TelemetrySummary,
  scope: AudienceScope,
  split: TelemetrySplitKey,
  active: TelemetryWindowKey,
  total: { now: number; before: number },
): AudienceSplitView {
  const splits = summary.audience?.splits;
  const now = countsOf(splits?.windows[active], scope, split);
  const before = countsOf(splits?.previousWindows[active], scope, split);
  const rowOf = ({ token, title }: { token: string; title: string }, n: number, b: number) => ({
    kind: token,
    title,
    now: n,
    before: b,
    share: ratio(n, total.now),
  });
  const kinds = SPLIT_KINDS[split];
  const rows = kinds.map((k) => rowOf(k, now.get(k.token) ?? 0, before.get(k.token) ?? 0));
  const known = (of: 'now' | 'before') => rows.reduce((n, r) => n + r[of], 0);
  const missing = rowOf(
    NOT_KNOWN,
    Math.max(0, total.now - known('now')),
    Math.max(0, total.before - known('before')),
  );
  return {
    // Only for the window itself: Not Known is never compared, so the span before alone would make a row of nothing.
    rows: missing.now > 0 ? [...rows, missing] : rows,
    total,
    comparable: sum(before) >= total.before * COMPARABLE_FROM,
  };
}

/** Each kind's 30-day series for the scope, with Not Known last when any day has some. */
export function splitSeries(
  summary: TelemetrySummary,
  scope: AudienceScope,
  split: TelemetrySplitKey,
): { kind: string; title: string; values: number[] }[] {
  const totals = audienceSeries(summary, scope, split);
  const left = [...totals];
  const daily = summary.audience?.splits?.daily;
  const out = SPLIT_KINDS[split].map(({ token, title }) => {
    const values = totals.map(() => 0);
    for (const app of appsOf(scope)) {
      const series = daily?.[app]?.[split]?.[token];
      if (!series) continue;
      for (let i = 0; i < values.length; i++) values[i] = (values[i] ?? 0) + (series[i] ?? 0);
    }
    for (let i = 0; i < left.length; i++) left[i] = Math.max(0, (left[i] ?? 0) - (values[i] ?? 0));
    return { kind: token, title, values };
  });
  return left.some((n) => n > 0)
    ? [...out, { kind: NOT_KNOWN.token, title: NOT_KNOWN.title, values: left }]
    : out;
}

/**
 * When counting by kind began, over every app: the first day of the 30 with a counted one, when a day before it in the
 * series has a total and none. `none` while there are totals and nothing counted yet; null once every day is counted.
 */
export function countingSince(
  summary: TelemetrySummary,
  splits: readonly TelemetrySplitKey[],
): number | 'none' | null {
  const days = summary.daily?.days ?? [];
  let first = days.length;
  let total = days.length;
  for (const split of splits) {
    audienceSeries(summary, TOTAL, split).forEach((n, i) => {
      if (n > 0 && i < total) total = i;
    });
    for (const app of TELEMETRY_APPS)
      for (const series of Object.values(summary.audience?.splits?.daily[app]?.[split] ?? {}))
        series.forEach((n, i) => {
          if (n > 0 && i < first) first = i;
        });
  }
  if (total === days.length) return null;
  if (first === days.length) return 'none';
  return total < first ? (days[first] ?? null) : null;
}
