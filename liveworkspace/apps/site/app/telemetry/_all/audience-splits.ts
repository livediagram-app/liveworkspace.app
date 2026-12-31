// The audience numbers split into kinds on All Apps' Visitors & Accounts (liveworkspace/docs/specs/008-telemetry/
// telemetry.md "How people sign in" and "Likely real and likely bots"), for every app added up or one. Pure, so the
// section only renders.
//
// New visitors into likely real and likely bots add up to the tile's number: what no kind was counted for is Not Known.
// New accounts and sign-ins by method have a total of their own, since the tiles count per app and with no method too.

import {
  SIGN_IN_METHOD_TITLES,
  SIGN_IN_METHODS,
  METHOD_NOT_KNOWN,
} from '@liveworkspace/auth-client/sign-in-methods';
import {
  PLATFORM_TELEMETRY_APP,
  TELEMETRY_APPS,
  TELEMETRY_SENDERS,
  VISITOR_KINDS,
  type TelemetrySplitCounts,
  type TelemetrySplitKey,
  type TelemetrySummary,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';
import { audienceSeries, ratio, TOTAL, type AudienceScope } from './apps-compared';

export type MethodSplit = Exclude<TelemetrySplitKey, 'newVisitors'>;

export type SplitKindRow = {
  kind: string;
  title: string;
  now: number;
  before: number;
  // Of the window's total, or of the known methods; null for no share.
  share: number | null;
};

export type AudienceSplitView = {
  rows: SplitKindRow[];
  total: { now: number; before: number; share: number | null };
  // Whether the span before was counted by kind, so a kind can be compared with it.
  comparable: boolean;
  // The same for the total.
  totalComparable: boolean;
};

const NOT_KNOWN = { token: METHOD_NOT_KNOWN as string, title: SIGN_IN_METHOD_TITLES.Unknown };

// Of a span's total, how much has to have a kind before a kind is compared with it. Short of all of it, since a page
// open from before counting began still sends a few without one.
const COMPARABLE_FROM = 0.95;

// liveworkspace.app itself is in every app added up: accounts are made there too, though no one visits it as an app.
const sendersOf = (scope: AudienceScope) => (scope === TOTAL ? TELEMETRY_SENDERS : [scope]);

function countsOf(
  bucket: TelemetrySplitCounts | undefined,
  scope: AudienceScope,
  split: TelemetrySplitKey,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const app of sendersOf(scope))
    for (const [kind, n] of Object.entries(bucket?.[app]?.[split] ?? {}))
      out.set(kind, (out.get(kind) ?? 0) + n);
  return out;
}

const sum = (counts: Map<string, number>) => [...counts.values()].reduce((a, b) => a + b, 0);

type Kind = { token: string; title: string };
const rowOf = (
  { token, title }: Kind,
  now: number,
  before: number,
  share: number | null,
): SplitKindRow => ({ kind: token, title, now, before, share });

/** New visitors' rows for the scope and window. Not Known is there only when something isn't known. */
export function visitorView(
  summary: TelemetrySummary,
  scope: AudienceScope,
  active: TelemetryWindowKey,
  total: { now: number; before: number },
): AudienceSplitView {
  const splits = summary.audience?.splits;
  const now = countsOf(splits?.windows[active], scope, 'newVisitors');
  const before = countsOf(splits?.previousWindows[active], scope, 'newVisitors');
  const rows = VISITOR_KINDS.map((kind) => {
    const n = now.get(kind.token) ?? 0;
    return rowOf(kind, n, before.get(kind.token) ?? 0, ratio(n, total.now));
  });
  // Only for the window itself: Not Known is never compared, so the span before alone would make a row of nothing.
  const missing = Math.max(0, total.now - rows.reduce((n, r) => n + r.now, 0));
  if (missing > 0) rows.push(rowOf(NOT_KNOWN, missing, 0, ratio(missing, total.now)));
  return {
    rows,
    total: { ...total, share: ratio(total.now, total.now) },
    comparable: sum(before) >= total.before * COMPARABLE_FROM,
    totalComparable: true,
  };
}

/**
 * New accounts' or sign-ins' rows by method, with a total of their own. Shares are of the known methods, so one that
 * couldn't be read is in the total and has none. `comparable`: whether the whole span before was counted this way.
 */
export function methodView(
  summary: TelemetrySummary,
  scope: AudienceScope,
  split: MethodSplit,
  active: TelemetryWindowKey,
  comparable: boolean,
): AudienceSplitView {
  const splits = summary.audience?.splits;
  const now = countsOf(splits?.windows[active], scope, split);
  const before = countsOf(splits?.previousWindows[active], scope, split);
  const unknown = now.get(METHOD_NOT_KNOWN) ?? 0;
  const known = sum(now) - unknown;
  const rows = SIGN_IN_METHODS.map((method) => {
    const n = now.get(method.token) ?? 0;
    return rowOf(method, n, before.get(method.token) ?? 0, ratio(n, known));
  });
  if (unknown > 0) rows.push(rowOf(NOT_KNOWN, unknown, 0, null));
  return {
    rows,
    total: { now: sum(now), before: sum(before), share: ratio(known, known) },
    comparable,
    totalComparable: comparable,
  };
}

/** How many of a window's accounts or sign-ins were on liveworkspace.app itself, which no app in the picker shows. */
export function onPlatform(
  summary: TelemetrySummary,
  split: MethodSplit,
  active: TelemetryWindowKey,
): number {
  const kinds = summary.audience?.splits?.windows[active][PLATFORM_TELEMETRY_APP]?.[split] ?? {};
  return Object.values(kinds).reduce((a, b) => a + b, 0);
}

/** New visitors' 30-day series of each kind for the scope, with Not Known last when any day has some. */
export function visitorSeries(
  summary: TelemetrySummary,
  scope: AudienceScope,
): { kind: string; title: string; values: number[] }[] {
  const totals = audienceSeries(summary, scope, 'newVisitors');
  const left = [...totals];
  const daily = summary.audience?.splits?.daily;
  const out = VISITOR_KINDS.map(({ token, title }) => {
    const values = totals.map(() => 0);
    for (const app of sendersOf(scope)) {
      const series = daily?.[app]?.newVisitors?.[token];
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
 * When new visitors began to be judged, over every app: the first day of the 30 with a judged one, when a day before it
 * has new visitors and none. `none` while there are visitors and none judged yet; null once every day's are.
 */
export function visitorsSince(summary: TelemetrySummary): number | 'none' | null {
  const days = summary.daily?.days ?? [];
  const from = (series: readonly number[]) => {
    const at = series.findIndex((n) => n > 0);
    return at < 0 ? days.length : at;
  };
  const total = from(audienceSeries(summary, TOTAL, 'newVisitors'));
  const first = Math.min(
    days.length,
    ...TELEMETRY_APPS.flatMap((app) =>
      Object.values(summary.audience?.splits?.daily[app]?.newVisitors ?? {}).map(from),
    ),
  );
  if (total === days.length) return null;
  if (first === days.length) return 'none';
  return total < first ? (days[first] ?? null) : null;
}
