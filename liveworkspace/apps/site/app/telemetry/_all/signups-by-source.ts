// Sign-Ups by Source on All Apps' Visitors & Accounts (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where
// sign-ups come from"): each channel's sign-ups in the window, every app added up, against the span before. Read
// from the window's rows the summary already carries (`Session·Attributed·<Channel>`), so it costs no query.

import {
  isSignupChannel,
  SIGNUP_CHANNEL_TITLES,
  SIGNUP_CHANNELS,
  type SignupChannel,
} from '@liveworkspace/attribution';
import type {
  TelemetrySummary,
  TelemetryWindow,
  TelemetryWindowKey,
} from '@liveworkspace/telemetry';

export type SourceRow = {
  channel: SignupChannel;
  title: string;
  now: number;
  before: number;
  // Of the window's attributed sign-ups; null when there are none.
  share: number | null;
};

export type SignupsBySource = {
  rows: SourceRow[];
  total: { now: number; before: number };
};

function countsOf(window: TelemetryWindow | undefined): Map<SignupChannel, number> {
  const counts = new Map<SignupChannel, number>();
  for (const r of window?.rows ?? []) {
    if (r.category !== 'Session' || r.action !== 'Attributed' || !isSignupChannel(r.type)) continue;
    counts.set(r.type, (counts.get(r.type) ?? 0) + r.count);
  }
  return counts;
}

/** Each channel with a sign-up in the window or the span before, busiest first (ties in the channels' order). */
export function signupsBySource(
  summary: TelemetrySummary,
  active: TelemetryWindowKey,
): SignupsBySource {
  const now = countsOf(summary.windows[active]);
  const before = countsOf(summary.previousWindows?.[active]);
  const sum = (m: Map<SignupChannel, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const total = { now: sum(now), before: sum(before) };
  const rows = SIGNUP_CHANNELS.filter((c) => (now.get(c) ?? 0) + (before.get(c) ?? 0) > 0)
    .map((channel) => {
      const n = now.get(channel) ?? 0;
      return {
        channel,
        title: SIGNUP_CHANNEL_TITLES[channel],
        now: n,
        before: before.get(channel) ?? 0,
        share: total.now > 0 ? n / total.now : null,
      };
    })
    .sort(
      (a, b) =>
        b.now - a.now || SIGNUP_CHANNELS.indexOf(a.channel) - SIGNUP_CHANNELS.indexOf(b.channel),
    );
  return { rows, total };
}
