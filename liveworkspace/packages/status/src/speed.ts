// How fast the services have been answering against their own usual speed (liveworkspace/docs/specs/009-status/status.md
// "Performance"): each service's two figures, worked out by the status Worker from its `daily` medians, and the level
// and roll-up the page shows. Pure.

import { SLOW_MS } from './judge';
import { groupOfService } from './wire';

// The recent window (today so far included) and the usual one before it, in days.
export const SPEED_RECENT_DAYS = 3;
export const SPEED_USUAL_DAYS = 28;
// Fewer answered checks than this over the recent days, or fewer days with answers over the usual ones, and the
// figure is null: too few to judge.
export const SPEED_MIN_RECENT_CHECKS = 24;
export const SPEED_MIN_USUAL_DAYS = 7;

// [recent, usual] in ms, each null when there are too few checks.
export type ServiceSpeed = [recent: number | null, usual: number | null];

export type SpeedWindow = {
  recent: number;
  usual: number;
  services: Record<string, ServiceSpeed>;
};

// One day of one service, as the `daily` row has it: its median over the checks that answered (null with none).
export type SpeedDay = { answered: number; p50: number | null };

const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  values.sort((a, b) => a - b);
  const mid = values.length >> 1;
  return values.length % 2 ? values[mid]! : Math.round((values[mid - 1]! + values[mid]!) / 2);
};

/** A service's recent figure: its recent days' medians, each weighted by its answered checks; null under the minimum. */
export function recentSpeed(days: readonly SpeedDay[]): number | null {
  let answered = 0;
  let sum = 0;
  for (const d of days) {
    if (d.p50 === null || d.answered <= 0) continue;
    answered += d.answered;
    sum += d.p50 * d.answered;
  }
  return answered < SPEED_MIN_RECENT_CHECKS ? null : Math.round(sum / answered);
}

/** A service's usual figure: the median of its usual days' medians; null with fewer than the minimum days. */
export function usualSpeed(days: readonly SpeedDay[]): number | null {
  const values = days.filter((d) => d.p50 !== null && d.answered > 0).map((d) => d.p50!);
  return values.length < SPEED_MIN_USUAL_DAYS ? null : median(values);
}

export type SpeedLevel = 'normal' | 'slow' | 'very';

const SEVERITY: Record<SpeedLevel, number> = { normal: 0, slow: 1, very: 2 };

/** A service's level, or null when either figure is missing. */
export function speedLevel([recent, usual]: ServiceSpeed): SpeedLevel | null {
  if (recent === null || usual === null) return null;
  const over = recent - usual;
  if (recent >= SLOW_MS * 3 || (recent >= usual * 3 && over >= 750)) return 'very';
  if (recent > SLOW_MS || (recent >= usual * 1.5 && over >= 200)) return 'slow';
  return 'normal';
}

export type SpeedRollup = {
  // The most severe level among the judged services; null when none could be judged.
  level: SpeedLevel | null;
  // How many services were judged, of how many, and how many of those are slower than usual.
  judged: number;
  total: number;
  slower: number;
  // The medians of the judged services' recent and usual figures (null when none was judged).
  recent: number | null;
  usual: number | null;
  // The judged service furthest from its usual speed: the most severe level first, then recent over usual (null when
  // none was judged).
  furthest: { id: string; recent: number; usual: number } | null;
};

/** A group's speed (`groupId`), or the page's (`'all'`), from the services' figures; `ids` limits it to the services on
 *  the page, so a retired one never counts. */
export function rollUpSpeed(
  speed: SpeedWindow | undefined,
  groupId: string,
  ids?: readonly string[],
): SpeedRollup {
  const entries = Object.entries(speed?.services ?? {}).filter(
    ([id]) => (groupId === 'all' || groupOfService(id) === groupId) && (!ids || ids.includes(id)),
  );
  let level: SpeedLevel | null = null;
  let judged = 0;
  let slower = 0;
  let furthest: SpeedRollup['furthest'] = null;
  let furthestRank = -1;
  const recents: number[] = [];
  const usuals: number[] = [];
  for (const [id, s] of entries) {
    const l = speedLevel(s);
    if (l === null) continue;
    const [recent, usual] = s as [number, number];
    judged++;
    if (l !== 'normal') slower++;
    if (level === null || SEVERITY[l] > SEVERITY[level]) level = l;
    recents.push(recent);
    usuals.push(usual);
    // Severity outranks any ratio (a ratio is at most 10 s over 1 ms).
    const rank = SEVERITY[l] * 1e5 + recent / Math.max(1, usual);
    if (rank > furthestRank) {
      furthestRank = rank;
      furthest = { id, recent, usual };
    }
  }
  return {
    level,
    judged,
    total: entries.length,
    slower,
    recent: median(recents),
    usual: median(usuals),
    furthest,
  };
}
