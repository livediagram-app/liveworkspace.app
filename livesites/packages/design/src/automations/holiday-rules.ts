// The ordinary rules the timed changes' windows write, and how each is found again (docs/specs/040-publishing/
// timed-changes.md "Closed for the Holidays", "Picking a part"): a notice and its other changes between two dates, or
// one part changed between them. Pure: the windows, the Publish panel and the templates read it.
import {
  dayOfYearText,
  dayText,
  freeRuleName,
  nextMoment,
  type AutomationOnDate,
} from '@liveworkspace/automations';
import type { ItemPart, ItemRuleBody } from '@liveworkspace/automations/item';
import { NOTICE_WORDS_MAX } from '../site';
import type { DateTime } from './site-rules';
import {
  CHANGE_PART,
  isTimedStep,
  SHOW_NOTICE,
  stepsOf,
  type ChangePart,
  type ShowNotice,
} from './timed';
import { SHOW_SECTION, type ShowSection } from './website';

type Rule = Pick<ItemRuleBody, 'trigger' | 'conditions' | 'steps'>;
type Named = { id: string; name: string };

/** What the windows hold: when, whether it comes every year, the notice (none for a part alone), a section shown for the
 *  same dates, and the parts. */
export type TimedForm = {
  from: DateTime;
  until: DateTime;
  yearly: boolean;
  notice: Pick<ShowNotice, 'words' | 'link'> | null;
  section?: ShowSection;
  parts: ChangePart[];
};

export const HOLIDAY_NAME = 'Closed for the Holidays';

export const timedRule = (
  name: string,
  form: TimedForm,
  made: { timeZone: string; rules: readonly Named[] },
): ItemRuleBody => ({
  name: freeRuleName(name.slice(0, 50), made.rules),
  trigger: {
    kind: 'on_date',
    ...form.from,
    until: form.until,
    ...(form.yearly ? { yearly: true as const } : {}),
  } satisfies AutomationOnDate,
  conditions: [],
  steps: [
    ...(form.notice ? [{ kind: SHOW_NOTICE, ...form.notice } satisfies ShowNotice] : []),
    ...(form.section ? [form.section] : []),
    ...form.parts,
  ] as ItemPart[],
  chain: false,
  timeZone: made.timeZone,
});

/** The form a rule was written by, or null for one that does anything else: only the builder can change that one. */
export function timedFormOf(rule: Rule): TimedForm | null {
  const t = rule.trigger as unknown as AutomationOnDate;
  if (t.kind !== 'on_date' || !t.until || rule.conditions.length || !rule.steps.length) return null;
  const [first, ...rest] = rule.steps;
  const notice = first!.kind === SHOW_NOTICE ? (first as unknown as ShowNotice) : null;
  const after = notice ? rest : rule.steps;
  const shown = after[0]?.kind === SHOW_SECTION && after[0]['live'] === true ? after[0] : null;
  const parts = shown ? after.slice(1) : after;
  if (!parts.every((s) => s.kind === CHANGE_PART)) return null;
  return {
    from: { on: t.on, at: t.at },
    until: t.until,
    yearly: t.yearly === true,
    notice: notice && {
      words: notice.words,
      ...(notice.link ? { link: notice.link } : {}),
    },
    ...(shown ? { section: shown as unknown as ShowSection } : {}),
    parts: parts as unknown as ChangePart[],
  };
}

/** The zone a new one takes: the site's other timed changes', else its maker's. */
export const siteZone = (
  rules: readonly (Pick<ItemRuleBody, 'steps' | 'timeZone'> & { enabled?: boolean })[],
  here: string,
): string =>
  rules.find((r) => r.enabled !== false && stepsOf(r).some(isTimedStep))?.timeZone ?? here;

/** The words a closure starts with, from its dates: no year, and no weekday, so they hold every year. */
export const closedWords = (from: DateTime, until: DateTime): string =>
  `We’re closed from ${longDay(from.on)} and open again on ${longDay(until.on)}.`;
const MONTHS: Readonly<Record<string, string>> = {
  Jan: 'January',
  Feb: 'February',
  Mar: 'March',
  Apr: 'April',
  Jun: 'June',
  Jul: 'July',
  Aug: 'August',
  Sep: 'September',
  Oct: 'October',
  Nov: 'November',
  Dec: 'December',
};
const longDay = (day: string): string =>
  dayOfYearText(day).replace(/[A-Z][a-z]{2}$/, (m) => MONTHS[m] ?? m);

const DATED = /\b(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?\b|\b(?:19|20)\d\d\b/i;
/** The weekday or year in words that will be wrong next year, or null. */
export const wrongNextYear = (words: string): string | null => DATED.exec(words)?.[0] ?? null;

export type FormProblem = { at: 'until' | 'from' | 'words' | 'parts'; words: string };

/** What a form says wrong, the first thing first; null when it can be turned on. */
export function formProblem(form: TimedForm, timeZone: string, now: number): FormProblem | null {
  const { from, until, yearly, notice } = form;
  if (`${until.on} ${until.at}` <= `${from.on} ${from.at}`)
    return { at: 'until', words: 'Pick a date after it goes up.' };
  const trigger: AutomationOnDate = { kind: 'on_date', ...from, until };
  if (yearly && nextYearClash(form))
    return { at: 'until', words: 'Pick a date less than a year after it goes up.' };
  if (!yearly && nextMoment(trigger, timeZone, now) === null)
    return { at: 'until', words: `${dayText(until.on)} has passed. Pick later dates.` };
  if (notice && !notice.words.trim()) return { at: 'words', words: 'Write what it says.' };
  if (notice && notice.words.length > NOTICE_WORDS_MAX)
    return { at: 'words', words: `Keep it to ${NOTICE_WORDS_MAX} letters.` };
  if (!notice && !form.section && !form.parts.length)
    return { at: 'parts', words: 'Press the part it should change.' };
  return null;
}
const nextYearClash = ({ from, until }: TimedForm): boolean => {
  const year = Number(from.on.slice(0, 4)) + 1;
  return `${until.on} ${until.at}` >= `${year}${from.on.slice(4)} ${from.at}`;
};
