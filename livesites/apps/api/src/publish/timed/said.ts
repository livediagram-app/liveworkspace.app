// What a timed change did, in a line: a run's on the Audit Trail, an email's and History's.
import { dayText, localDay, zonedClock } from '@liveworkspace/automations';
import type { TimedPart } from '@livesites/design/site';

const plural = (n: number, one: string, many = `${one}s`) =>
  n === 1 ? `1 ${one}` : `${n} ${many}`;
const split = (parts: readonly TimedPart[]) => ({
  notice: parts.some((p) => p.kind === 'notice'),
  rest: parts.filter((p) => p.kind !== 'notice').length,
});

/** "Put up a notice and changed 2 parts". */
export function partsSaid(parts: readonly TimedPart[]): string {
  const { notice, rest } = split(parts);
  const changed = `changed ${plural(rest, 'part')}`;
  return notice ? `Put up a notice${rest ? ` and ${changed}` : ''}` : `C${changed.slice(1)}`;
}

/** "Took down a notice and put back 2 parts". */
export function downSaid(parts: readonly TimedPart[]): string {
  const { notice, rest } = split(parts);
  const back = `put back ${plural(rest, 'part')}`;
  return notice ? `Took down a notice${rest ? ` and ${back}` : ''}` : `P${back.slice(1)}`;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** "17 Dec 2026 at 09:00", in the rule's own time zone. */
export function timeSaid(at: number, timeZone: string): string {
  const c = zonedClock(at, timeZone);
  return `${dayText(localDay(at, timeZone))} at ${pad(c.h)}:${pad(c.min)}`;
}
