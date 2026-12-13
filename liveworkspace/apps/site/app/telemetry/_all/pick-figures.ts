// Counts of one category·action by its token, in a window and the span before (owner, 2026-12-12): the setup's
// choices (`Onboarding·Selected`) and the one Explorer's newer controls (`Workspace·Selected`), both liveworkspace.app's
// own (PLATFORM_OWN_TELEMETRY_EVENTS).

import type {
  TelemetrySummary,
  TelemetryWindow,
  TelemetryWindowKey,
} from '@liveworkspace/telemetry';

export type PickRow = { type: string; now: number; before: number };

function counts(window: TelemetryWindow | undefined, category: string, action: string) {
  const out = new Map<string, number>();
  for (const row of window?.rows ?? []) {
    if (row.category !== category || row.action !== action || !row.type) continue;
    out.set(row.type, (out.get(row.type) ?? 0) + row.count);
  }
  return out;
}

/** Each of `types` in order, with its count now and before. */
export function pickFigures(
  summary: TelemetrySummary,
  active: TelemetryWindowKey,
  category: string,
  action: string,
  types: readonly string[],
): PickRow[] {
  const now = counts(summary.windows[active], category, action);
  const before = counts(summary.previousWindows?.[active], category, action);
  return types.map((type) => ({ type, now: now.get(type) ?? 0, before: before.get(type) ?? 0 }));
}
