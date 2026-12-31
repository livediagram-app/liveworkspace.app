// Days as people read them. A day is 'YYYY-MM-DD' and belongs to no time zone, so each is formatted in UTC.
const at = (day: string) => new Date(`${day}T00:00:00Z`);
const format = (options: Intl.DateTimeFormatOptions) => {
  const made = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return (day: string) => made.format(at(day)).replace(',', '');
};

/** 8 Jan */ export const shortDay = (day: string) => `${Number(day.slice(8))} ${shortMonth(day)}`;
/** 8 January */ export const longDay = format({ day: 'numeric', month: 'long' });
/** Thursday 17 December */
export const fullDay = format({ weekday: 'long', day: 'numeric', month: 'long' });
/** 17 Dec 2026 */
export const dayWithYear = (day: string) => `${shortDay(day)} ${day.slice(0, 4)}`;
/** March 2025 */ export const monthAndYear = format({ month: 'long', year: 'numeric' });
/** December */ export const monthName = format({ month: 'long' });
// Three letters each: a browser's own short names differ ("Sept").
export const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** Dec */ export const shortMonth = (day: string) => MONTHS[Number(day.slice(5, 7)) - 1] ?? '';

/** Today where the reader is. */
export function today(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** The year is only said when it isn't this one. */
export const dayNear = (day: string, now: string) =>
  day.slice(0, 4) === now.slice(0, 4) ? shortDay(day) : dayWithYear(day);

/** 45 minutes, 1 hour, 1 hour 20 minutes. */
export function howLong(minutes: number): string {
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h && count(h, 'hour'), (m || !h) && count(m, 'minute')].filter(Boolean).join(' ');
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
