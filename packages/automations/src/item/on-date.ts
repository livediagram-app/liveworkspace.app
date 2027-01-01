// On a Date (liveworkspace/docs/specs/018-automations/automations.md "Triggers every app has"; blueprint
// item-engine.md "A date, an app's own step answers, and free runs"): one chosen day, once, and, in an app with a step
// its opposite undoes, an end when the rule runs again and those steps do the opposite. Pure.

import { DAY_MS, dayKey, dayOfYearText, dayText } from '../dates';
import { clockWords, dateSpans, type ClockWords } from '../schedule';
import type { AutomationOnDate } from '../types';
import { readOnDate } from '../validate-scheduled';
import { defineTrigger, type TriggerKind } from './kinds';
import type { ItemEvent, ItemEventData, ItemPart } from './types';

export const ON_DATE = 'on_date';
/** On the event of an On a Date's end: its steps do the opposite. */
export const DATE_END_DATA = 'date.end';

/** Whether the run is an On a Date's end. */
export const isDateEnd = (event: Pick<ItemEvent, 'data'>): boolean =>
  event.data?.[DATE_END_DATA] === true;

/** An On a Date trigger as its chip reads: "On 14 Jan 2027 at 9:00", "… until 14 Feb 2027 at 9:00",
 *  "On 17 Dec Every Year at 9:00". */
export function onDateWords(t: AutomationOnDate, clock: ClockWords = clockWords): string {
  const day = t.yearly ? dayOfYearText : dayText;
  const start = `On ${day(t.on)}${t.yearly ? ' Every Year' : ''} at ${clock(t.at)}`;
  return t.until ? `${start} until ${day(t.until.on)} at ${clock(t.until.at)}` : start;
}

/** The trigger; `ends` where the app's rules may have an end (ItemKindsInput.dateEnds). */
export const onDateTrigger = (ends: boolean): TriggerKind =>
  defineTrigger<AutomationOnDate & ItemPart>({
    kind: ON_DATE,
    name: 'On a Date',
    group: 'Time',
    line: 'one chosen day comes, once or every year',
    format:
      '{"kind":"on_date","on":"YYYY-MM-DD","at":"HH:MM"' +
      (ends ? ',"until"?:{"on":"YYYY-MM-DD","at":"HH:MM"}' : '') +
      ',"yearly"?:true} (once, or every year from then' +
      (ends ? '; again at until, a step that shows or hides doing the opposite' : '') +
      ')',
    hears: [],
    time: true,
    personless: true,
    read: (value) => readOnDate(value, ends),
    // Tomorrow, until a day is picked.
    defaults: () => ({
      kind: ON_DATE,
      on: dayKey(Math.floor(Date.now() / DAY_MS) + 1),
      at: '09:00',
    }),
    matches: () => false,
    words: (trigger, names) => [{ chip: onDateWords(trigger, names.clock), trigger: true }],
    said: (trigger, event) =>
      trigger.until
        ? `Automation · ${isDateEnd(event) ? 'The end of' : 'The start of'} ${onDateWords(trigger).replace(/^On /, '')}`
        : `Automation · ${onDateWords(trigger)}`,
    momentData: (trigger, moment, timeZone): ItemEventData =>
      dateSpans(trigger, timeZone, moment).some((s) => s.end === moment)
        ? { [DATE_END_DATA]: true }
        : {},
  });
