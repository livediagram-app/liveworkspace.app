// What a timed change's card says (docs/specs/040-publishing/timed-changes.md "What people see"): its state in a line,
// what it means, and what it offers, in the reader's own way of writing dates and the site's own time zone. Pure.
import { dateSpans, localDay, zonedClock, type AutomationOnDate } from '@liveworkspace/automations';
import { dateFormat, type DateFormat } from '@liveworkspace/ui/date-format';
import type { TimedChange, TimedPartView } from '@livesites/api-schema/publish';

// A format per zone, made once.
const zoned = new Map<
  string,
  { full: DateFormat; day: DateFormat; dated: DateFormat; time: DateFormat }
>();
function formats(timeZone: string) {
  let made = zoned.get(timeZone);
  if (!made) {
    made = {
      full: dateFormat({ weekday: 'long', day: 'numeric', month: 'long', timeZone }),
      day: dateFormat({ day: 'numeric', month: 'long', timeZone }),
      dated: dateFormat({ day: 'numeric', month: 'long', year: 'numeric', timeZone }),
      time: dateFormat({ hour: '2-digit', minute: '2-digit', timeZone }),
    };
    zoned.set(timeZone, made);
  }
  return made;
}

/** "Thursday 17 December at 09:00". */
export const fullWords = (at: number, timeZone: string, locale?: string): string => {
  const f = formats(timeZone);
  return `${f.full.format(at, locale)} at ${f.time.format(at, locale)}`;
};
/** "2 January at 07:00". */
export const shortWords = (at: number, timeZone: string, locale?: string): string => {
  const f = formats(timeZone);
  return `${f.day.format(at, locale)} at ${f.time.format(at, locale)}`;
};
export const dayOnly = (at: number, timeZone: string, locale?: string): string =>
  formats(timeZone).day.format(at, locale);
export const datedDay = (at: number, timeZone: string, locale?: string): string =>
  formats(timeZone).dated.format(at, locale);
export const clockOnly = (at: number, timeZone: string, locale?: string): string =>
  formats(timeZone).time.format(at, locale);

const MINUTE = 60_000;
/** Late enough to say so: a few minutes is the alarm's own. */
export const LATE_FROM_MS = 5 * MINUTE;
const lateWords = (ms: number): string => {
  const minutes = Math.round(ms / MINUTE);
  if (minutes < 90) return `${minutes} minutes`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} hours` : `${Math.round(hours / 24)} days`;
};

/** A part as a sentence says it: "the notice", "“Tuesday to Sunday”", "the picture". */
export function partPhrase(p: TimedPartView): string {
  if (p.kind === 'notice') return 'the notice';
  const name = p.name?.split(' · ');
  if (name?.[1]) return `“${name.slice(1).join(' · ')}”`;
  if (name?.[0] && p.kind === 'shown') return `“${name[0]}”`;
  return p.kind === 'picture' ? 'a picture' : p.kind === 'shown' ? 'a section' : 'some words';
}
const AND = new Intl.ListFormat('en-GB');
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** What the parts are, in a few words: "the notice and “Tuesday to Sunday”", or how many. */
export function partsPhrase(parts: readonly TimedPartView[]): string {
  const said = [...new Set(parts.map(partPhrase))];
  return said.length <= 3
    ? AND.format(said)
    : AND.format([...said.slice(0, 2), `${said.length - 2} more`]);
}

/** What a part will say or show, for a list of them. */
export function partNow(p: TimedPartView): string {
  if (p.kind === 'notice') return p.notice?.words ?? '';
  const { now } = p;
  if (typeof now === 'string') return now;
  if (now === null || now === undefined) return 'No link';
  if ('src' in now) return now.alt || 'Another picture';
  if ('show' in now) return now.show ? 'Shown' : 'Hidden';
  return now.kind === 'url' ? now.url : now.kind === 'email' ? now.email : 'Another page';
}

export type CardAct =
  | 'preview'
  | 'turnOff'
  | 'turnOn'
  | 'down'
  | 'history'
  | 'right'
  | 'changeWords'
  | 'run'
  | 'try'
  | 'up'
  | 'pick'
  | 'publish'
  | 'both';
export const ACT_LABEL: Readonly<Record<CardAct, string>> = {
  preview: 'Preview',
  turnOff: 'Turn Off',
  turnOn: 'Turn On',
  down: 'Take Down Now',
  history: 'See in History',
  right: 'Looks Right',
  changeWords: 'Change Words',
  run: 'See Run',
  try: 'Try Now',
  up: 'Put Up Now',
  pick: 'Pick Another',
  publish: 'Publish',
  both: 'See Both',
};

export type CardTone = 'on' | 'quiet' | 'warning' | 'error';
export type CardWords = { tone: CardTone; title: string; line: string; acts: CardAct[] };

const again = (c: TimedChange, locale?: string): string =>
  c.next ? ` Next: ${datedDay(c.next, c.timeZone, locale)}.` : '';
const full = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

/** The card: what matters most first, then what it means, then what to press. */
export function cardWords(c: TimedChange, now: number, locale?: string): CardWords {
  const zone = c.timeZone;
  const end = c.until === null ? '' : `, until ${shortWords(c.until, zone, locale)}`;
  const over = c.overlaps?.length
    ? ` “${c.overlaps[0]!.name}” changes ${c.parts.length === 1 && c.parts[0]!.kind === 'notice' ? 'the notice' : 'the same thing'} too. The one that goes up last shows. When it comes down, the other shows again.`
    : '';
  const both: CardAct[] = c.overlaps?.length ? ['both'] : [];
  const gone = c.parts.filter((p) => p.gone);
  switch (c.state) {
    case 'coming': {
      if (c.check) {
        const words = c.parts.map(partNow).find(Boolean) ?? '';
        return {
          tone: 'warning',
          title: `Goes up again on ${dayOnly(c.from!, zone, locale)}. Still right?`,
          line: `It says “${words}”. Last year’s words are kept until you change them.`,
          acts: ['right', 'changeWords'],
        };
      }
      const down = c.until === null ? '' : `Comes down ${fullWords(c.until, zone, locale)}.`;
      return {
        tone: 'quiet',
        title: `Goes up ${fullWords(c.from!, zone, locale)}`,
        line: `${down}${c.yearly ? ' Every year.' : ''}${over}`.trim(),
        acts: ['preview', 'turnOff', ...both],
      };
    }
    case 'showing': {
      const late =
        (c.lateMs ?? 0) >= LATE_FROM_MS && c.upAt !== undefined && now - c.upAt < 86_400_000;
      if (gone.length)
        return {
          tone: 'warning',
          title: `${capital(partsPhrase(gone))} ${gone.length === 1 ? 'was' : 'were'} deleted`,
          line: `What is left is showing${end}. Nothing else on the page is touched.`,
          acts: ['pick', 'down'],
        };
      if (late)
        return {
          tone: 'on',
          title: `Went up ${lateWords(c.lateMs!)} late, at ${clockOnly(c.upAt!, zone, locale)}`,
          line: `livesites couldn’t publish it at ${clockOnly(c.from!, zone, locale)}, so it tried again. It is showing${end}.`,
          acts: ['preview', 'down', 'run'],
        };
      const mine = c.parts.filter((p) => p.mine);
      const shows = c.parts.filter((p) => !p.mine);
      return {
        tone: 'on',
        title: `Showing now${end}`,
        line: `${shows.length ? `Only ${partsPhrase(shows)} changed.` : 'Your own words show in place of its.'}${
          mine.length && shows.length ? ` Your own words show for ${partsPhrase(mine)}.` : ''
        }${over}`,
        acts: ['preview', 'down', ...both],
      };
    }
    case 'down':
      return {
        tone: 'quiet',
        title: `Came down on ${shortWords(c.downAt!, zone, locale)}`,
        line: `Your page is as you left it.${again(c, locale)}`,
        acts: ['history'],
      };
    case 'trying':
      return {
        tone: 'warning',
        title: `Not up yet.${c.tryAt ? ` Trying again at ${clockOnly(Math.max(c.tryAt, now), zone, locale)}` : ''}`,
        line: `${c.reason ? full(c.reason) : 'Publishing failed.'} ${
          c.tries !== undefined ? 'We’ve emailed the owner, and it' : 'It'
        } keeps trying${c.tryUntil ? ` until ${shortWords(c.tryUntil, zone, locale)}` : ''}.`,
        acts: ['try', 'turnOff'],
      };
    case 'missed':
      return {
        tone: 'error',
        title: c.canPutUp ? 'Never went up at its time' : 'Never went up. Its time has passed',
        line: `${c.reason ? full(c.reason) : ''} Nothing on your site changed.${again(c, locale)}`.trim(),
        acts: c.canPutUp ? ['up'] : ['changeWords'],
      };
    case 'stuck':
      return {
        tone: 'error',
        title: 'Still showing, and it should have come down',
        line: `${c.reason ? full(c.reason) : 'Publishing failed.'} We’ve emailed the owner and are trying every 20 minutes.`,
        acts: ['down'],
      };
    case 'gone':
      return {
        tone: 'error',
        title: `Paused: ${partsPhrase(c.parts)} ${c.parts.length === 1 ? 'was' : 'were'} deleted`,
        line: 'Nothing is left for it to change, so nothing on your site changed.',
        acts: ['pick'],
      };
    case 'waiting':
      return c.waits === 'no_copy'
        ? {
            tone: 'warning',
            title: 'Waiting: publish once first',
            line: 'Publish once first, so this can go live by itself.',
            acts: ['publish'],
          }
        : {
            tone: 'warning',
            title: 'Waiting: your site isn’t live yet',
            line:
              c.until === null
                ? 'It goes up with the site.'
                : `It goes up with the site if that is before ${dayOnly(c.until, zone, locale)}.`,
            acts: ['publish'],
          };
    case 'off':
      return {
        tone: 'quiet',
        title: `Off: would go up ${fullWords(c.from!, zone, locale)}`,
        line: 'Nothing goes up by itself.',
        acts: ['turnOn'],
      };
  }
}

// ---- A day -----------------------------------------------------------------------------------------------------------

export const DAY_MS = 86_400_000;
type Round = { from: number; until: number | null };

const pad = (n: number) => String(n).padStart(2, '0');
function whenOf(at: number, timeZone: string) {
  const c = zonedClock(at, timeZone);
  return { on: localDay(at, timeZone), at: `${pad(c.h)}:${pad(c.min)}` };
}

/** A change's times round near a moment: its own, and every year's for one that repeats. */
export function roundsNear(c: TimedChange, moment: number): Round[] {
  if (c.from === null) return [];
  const own = { from: c.from, until: c.until };
  if (!c.yearly) return [own];
  const until = c.until === null ? undefined : whenOf(c.until, c.timeZone);
  const t: AutomationOnDate = {
    kind: 'on_date',
    ...whenOf(c.from, c.timeZone),
    ...(until ? { until } : {}),
    yearly: true,
  };
  return dateSpans(t, c.timeZone, moment).map((s) => ({ from: s.start, until: s.end }));
}

const SHOWS: ReadonlySet<TimedChange['state']> = new Set([
  'coming',
  'showing',
  'waiting',
  'trying',
  'stuck',
  'down',
]);

/** What is up at a moment, in the order it went up: the changes a visitor would see then. */
export function upAt(changes: readonly TimedChange[], moment: number): TimedChange[] {
  return changes
    .filter((c) => SHOWS.has(c.state))
    .flatMap((c) => {
      // One with no end shows from when it went up until someone takes it down.
      const round = roundsNear(c, moment).find(
        (r) => r.from <= moment && (r.until === null || r.until > moment),
      );
      // Taken down by hand before its end: that time round is over.
      const ended = c.downAt !== undefined && round?.from === c.from && c.downAt <= moment;
      return round && !ended ? [{ c, from: round.from }] : [];
    })
    .sort((a, b) => a.from - b.from)
    .map(({ c }) => c);
}

/** How far past a turn Preview stands when it jumps to one, so what goes up then is up. */
export const INTO_TURN_MS = 60_000;

/** The next moment something goes up or comes down after (or, back, before) a moment; null for none. */
export function nextTurn(
  changes: readonly TimedChange[],
  moment: number,
  back = false,
): number | null {
  const turns = changes
    .filter((c) => SHOWS.has(c.state))
    .flatMap((c) => roundsNear(c, moment).flatMap((r) => [r.from, r.until]))
    .filter((t): t is number => t !== null && (back ? t < moment - INTO_TURN_MS : t > moment));
  if (!turns.length) return null;
  return back ? Math.max(...turns) : Math.min(...turns);
}
