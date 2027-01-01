// A published form's Date and Time answer (docs/specs/040-publishing/hosting.md "Form answers"): the box gives a day and
// a time with no zone, and liveplanner takes a moment. It is read in the visitor's own zone, which the check page's
// script sends with the token, and passed on as its UTC instant with that zone, as liveplanner's own form sends one.
import { clockMoment, isDay, isRuleTimeZone } from '@liveworkspace/automations/dates';

/** What a `datetime-local` box posts. */
const LOCAL = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/;

/** The moment `value` is on a clock in `zone`, as `2027-01-05T14:00:00Z[Europe/Paris]`. Anything else, and any value
 *  with no known zone, is returned as it is for liveplanner to refuse: a time is never guessed. */
export function momentIn(value: string, zone: string | null): string {
  const [, day, hour, minute] = LOCAL.exec(value) ?? [];
  if (!isDay(day) || !isRuleTimeZone(zone)) return value;
  const at = clockMoment(day, Number(hour) * 60 + Number(minute), zone);
  return `${new Date(at).toISOString().slice(0, 19)}Z[${zone}]`;
}

const DAY = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** A date box's answer in words, for the visitor who wrote it: `Fri, 5 Mar 2027, 14:30`, as the plan card says it.
 *  Anything that isn't a day, or a day and a time, is shown as it is. */
export function writtenDay(value: string): string {
  const [, at, hour, minute] = LOCAL.exec(value) ?? [];
  const day = at ?? value;
  if (!isDay(day)) return value;
  // Joined from its parts, because where the commas go differs between ICU versions.
  const part = Object.fromEntries(
    DAY.formatToParts(new Date(`${day}T00:00:00Z`)).map((p) => [p.type, p.value]),
  );
  const words = `${part.weekday}, ${part.day} ${part.month} ${part.year}`;
  return hour ? `${words}, ${hour}:${minute}` : words;
}
