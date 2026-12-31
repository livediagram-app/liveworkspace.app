// Calendar days as `YYYY-MM-DD`, never a time: a catchup is on a day, whatever the reader's time zone.

const DAY_MS = 86_400_000;
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = at(value);
  return !Number.isNaN(ms) && dayOf(ms) === value;
}

export const addDays = (day: string, days: number): string => dayOf(at(day) + days * DAY_MS);

export const daysBetween = (from: string, to: string): number =>
  Math.round((at(to) - at(from)) / DAY_MS);

/** The same day `months` on, or that month's last day where it has no such day. */
export function addMonths(day: string, months: number): string {
  const date = new Date(at(day));
  const wanted = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(wanted, last));
  return dayOf(date.getTime());
}

// ---------- As people read them ----------

/** 8 Jan */
export const shortDay = (day: string): string => `${Number(day.slice(8))} ${shortMonth(day)}`;
/** 17 Dec 2026 */
export const dayWithYear = (day: string): string => `${shortDay(day)} ${day.slice(0, 4)}`;
// Three letters each: a runtime's own short names differ ("Sept").
export const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** Dec */
export const shortMonth = (day: string): string => MONTHS[Number(day.slice(5, 7)) - 1] ?? '';
