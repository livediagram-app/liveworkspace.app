// Forecast's history and settings (docs/specs/026-plan/forecast.md; blueprint forecast.md F1, F2): the weeks of
// finished cards a forecast samples, read from the same flow read and finished rule as the flow charts, and the
// `forecast` plan view's settings. Pure; the seeded runs are forecast-runs.ts and the scope forecast-scope.ts.

import { cycleTimesOf, throughputOf, type FlowCard } from './flow-metrics';
import type { StatusPhase } from './plan-views';

// The history windows a forecast offers, in days, and the one it reads when none is picked (DEFAULTS D181).
export const FORECAST_WINDOWS = [30, 90, 180] as const;
export type ForecastWindow = (typeof FORECAST_WINDOWS)[number];
export const FORECAST_WINDOW_DEFAULT: ForecastWindow = 90;
// The least whole weeks with a finished card a forecast is made from (D183).
export const FORECAST_MIN_WEEKS = 3;

export function isForecastWindow(value: unknown): value is ForecastWindow {
  return (FORECAST_WINDOWS as readonly unknown[]).includes(value);
}

// The window a forecast reads: its own `rangeDays` when it is one of the windows, else 90 (not a flow chart's 30).
export function forecastWindowOf(settings: { rangeDays?: unknown }): ForecastWindow {
  return isForecastWindow(settings.rangeDays) ? settings.rangeDays : FORECAST_WINDOW_DEFAULT;
}

export type ForecastHistory = {
  // The cards finished in each whole week of the window, oldest first (D185).
  samples: number[];
  // How many of those weeks finished a card.
  weeksWithFinishes: number;
  // Enough to forecast from: at least FORECAST_MIN_WEEKS weeks with a finished card.
  enough: boolean;
};

// The sample weeks of a window of `windowDays` ending on flow day `toDay`: the finishes of `types` (every type when
// absent) by the flow charts' rule (cycleTimesOf: a move into a Done phase status from outside it, each card once at
// its last finish in the window), counted per Monday-started week, keeping only the whole weeks (the running week and
// a first week the window starts partway through are left out). Linear in the moves and the weeks.
export function forecastHistory(
  cards: readonly FlowCard[],
  phases: ReadonlyMap<string, StatusPhase>,
  toDay: number,
  windowDays: number,
  types?: ReadonlySet<string>,
): ForecastHistory {
  const fromDay = toDay - windowDays + 1;
  const finished = cycleTimesOf(cards, phases, fromDay, toDay, types).cards;
  const weeks = throughputOf(finished, fromDay, toDay, 'week').periods.filter((p) => p.whole);
  const samples = weeks.map((p) => p.cards);
  const weeksWithFinishes = samples.filter((n) => n > 0).length;
  return { samples, weeksWithFinishes, enough: weeksWithFinishes >= FORECAST_MIN_WEEKS };
}

// What a Forecast plan view keeps (docs/specs/026-plan/plan-views.md "Forecast"): its scope, its question and, for How
// Many, the day it asks about. The history window is the view's `rangeDays`.
export const FORECAST_SCOPES = ['board', 'filter', 'project'] as const;
export type ForecastScopeKind = (typeof FORECAST_SCOPES)[number];
export const FORECAST_QUESTIONS = ['when', 'how-many'] as const;
export type ForecastQuestion = (typeof FORECAST_QUESTIONS)[number];
export type ForecastSettings = {
  scope: ForecastScopeKind;
  // A Plan board's element id (board, filter).
  board?: string;
  // A card's id (project).
  project?: string;
  // When (the default) or How Many.
  question?: ForecastQuestion;
  // How Many's day, `YYYY-MM-DD`.
  by?: string;
};

const ID_MAX = 64;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SETTINGS_KEYS = new Set(['scope', 'board', 'project', 'question', 'by']);
const isId = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= ID_MAX;

// Whether a stored `forecast` is one the api accepts; anything else is refused (blueprint forecast.md F2).
export function isForecastSettings(value: unknown): value is ForecastSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).some((k) => !SETTINGS_KEYS.has(k))) return false;
  if (!(FORECAST_SCOPES as readonly unknown[]).includes(v['scope'])) return false;
  if (v['scope'] === 'project' ? !isId(v['project']) : !isId(v['board'])) return false;
  if (v['scope'] === 'project' && v['board'] !== undefined) return false;
  if (v['scope'] !== 'project' && v['project'] !== undefined) return false;
  if (
    v['question'] !== undefined &&
    !(FORECAST_QUESTIONS as readonly unknown[]).includes(v['question'])
  )
    return false;
  if (v['by'] !== undefined && (typeof v['by'] !== 'string' || !DAY_PATTERN.test(v['by'])))
    return false;
  return true;
}
