// Forecast's words (docs/specs/026-plan/forecast.md "The answers", "The history"): the answers, the dates they name,
// the not-enough-history note and the footnote. Pure: the tool and its widget say what this answers.
import { plural } from '@liveplanner/project';
import {
  FORECAST_MIN_WEEKS,
  dayLabel,
  dayParts,
  type HowManyAnswer,
  type WhenAnswer,
} from '@liveplanner/items';

// The day a week ends, counted from today: week 1 ends 7 days on.
export const weekEndDay = (todayDay: number, week: number) => todayDay + week * 7;

// A forecast's day in the person's own date style, as a card's dates read (`dayLabel`, the viewer's locale, its
// formatters made once): "12 Feb" ("Feb 12" in the US), with the year when it is not this year ("3 Mar 2028").
export function forecastDayLabel(day: number, todayDay: number): string {
  const thisYear = dayParts(day).year === dayParts(todayDay).year;
  return dayLabel(dayIso(day), thisYear ? 'short' : 'medium');
}

// A day number as `YYYY-MM-DD`.
export function dayIso(day: number): string {
  const { date, month, year } = dayParts(day);
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
}

// How Many's first date: the Friday four weeks from today (DEFAULTS D187).
export function defaultByDay(todayDay: number): number {
  const day = todayDay + 28;
  const { weekday } = dayParts(day);
  // 0 is Monday, 4 Friday.
  return day + ((4 - weekday + 7) % 7);
}

const BEYOND = 'More than 10 years at this pace';

export type AnswerWords = { strong: string; soft: string; short: string };

// When: "85% likely by 12 Feb" and "50% likely by 28 Jan"; past the cap, more than 10 years.
export function whenWords(answer: WhenAnswer, todayDay: number): AnswerWords {
  const by = (week: number | null) =>
    week === null ? null : forecastDayLabel(weekEndDay(todayDay, week), todayDay);
  const p85 = by(answer.p85);
  const p50 = by(answer.p50);
  return {
    strong: p85 ? `85% likely by ${p85}` : BEYOND,
    soft: p50 ? `50% likely by ${p50}` : `50%: ${BEYOND.toLowerCase()}`,
    short: p85 ? `85% likely by ${p85} · 50% by ${p50}` : BEYOND,
  };
}

// How Many: "85% likely: at least 14 cards", never past what is left ("all 12 cards").
export function howManyWords(
  answer: HowManyAnswer,
  remaining: number,
  byLabel: string,
): AnswerWords {
  const atLeast = (n: number) =>
    n >= remaining && remaining > 0
      ? `all ${plural(remaining, 'card')}`
      : `at least ${plural(n, 'card')}`;
  return {
    strong: `85% likely: ${atLeast(answer.p85)}`,
    soft: `50% likely: ${atLeast(answer.p50)}`,
    short: `85% likely: at least ${answer.p85} · 50%: ${answer.p50} by ${byLabel}`,
  };
}

// The footnote under an answer: what it is from, and that it is a forecast.
export function historyNote(samples: readonly number[]): string {
  const total = samples.reduce((a, b) => a + b, 0);
  const average = samples.length ? Math.round((total / samples.length) * 10) / 10 : 0;
  return `From ${plural(samples.length, 'week')} of finished cards: ${average} a week on average. A forecast, not a promise.`;
}

// Under FORECAST_MIN_WEEKS weeks with a finished card: what it needs and has.
export function thinWords(
  windowDays: number,
  had: number,
): { title: string; line: string; help: string } {
  return {
    title: 'Not enough finished work to forecast yet',
    line: `Forecast needs at least ${FORECAST_MIN_WEEKS} weeks with a finished card in the last ${windowDays} days; this plan has ${had}.`,
    help: 'Finish cards by moving them into a done column, or pick a longer history.',
  };
}

// The likelihood of a week as a bar's name says it: "By 12 Feb: 86% likely".
export function likelihoodLabel(week: number, share: number, todayDay: number): string {
  return `By ${forecastDayLabel(weekEndDay(todayDay, week), todayDay)}: ${Math.round(share * 100)}% likely`;
}
