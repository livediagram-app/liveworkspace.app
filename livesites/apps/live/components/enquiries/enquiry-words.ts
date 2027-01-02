// What an enquiry and a form's settings say (docs/specs/040-publishing/enquiries.md). Pure.
import {
  ENQUIRY_REASON_WORDS,
  type Enquiry,
  type EnquiryPlace,
  type EnquiryRow,
} from '@livesites/api-schema/enquiries';
import type { Place } from '@livesites/design/automations';
import { DAY_LONG_MONTH, DAY_MONTH, TIME, dateFormat } from '@liveworkspace/ui/date-format';

const LONG_DATE = dateFormat({ day: 'numeric', month: 'long', year: 'numeric' });
const FULL = dateFormat({ dateStyle: 'long', timeStyle: 'short' });
const SHORT_WITH_YEAR = dateFormat({ day: 'numeric', month: 'short', year: 'numeric' });

export const count = (n: number, one: string, many: string): string =>
  `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
export const enquiries = (n: number): string => count(n, 'Enquiry', 'Enquiries');

/** When it came, as the list says it: the time today, the day this year, the whole date before. */
export function cameAt(at: number, now: number, locale?: string): string {
  const d = new Date(at);
  const n = new Date(now);
  if (d.toDateString() === n.toDateString()) return TIME.format(at, locale);
  return (d.getFullYear() === n.getFullYear() ? DAY_MONTH : SHORT_WITH_YEAR).format(at, locale);
}
export const cameInFull = (at: number, locale?: string): string => FULL.format(at, locale);
export const wholeDate = (at: number, locale?: string): string => LONG_DATE.format(at, locale);

export type Pill = 'replied' | 'sent' | 'unsent' | 'sending';
/** `new` reads as on its way: it is sent, or said to wait, within a few minutes. */
export const pillOf = (e: Pick<EnquiryRow, 'state' | 'repliedAt'>): Pill =>
  e.repliedAt !== null
    ? 'replied'
    : e.state === 'sent'
      ? 'sent'
      : e.state === 'new'
        ? 'sending'
        : 'unsent';
export const PILL_WORDS: Readonly<Record<Pill, string>> = {
  replied: 'Replied',
  sent: 'Sent',
  unsent: 'Not Sent',
  sending: 'Sending',
};

/** Why it wasn't sent, and until when it is kept. Null for one that was. */
export function notSentWords(
  e: Pick<Enquiry, 'state' | 'reason' | 'deleteAfter'>,
  locale?: string,
): { why: string; safe: string } | null {
  if (e.state !== 'unsent') return null;
  return {
    why: ENQUIRY_REASON_WORDS[e.reason ?? 'no_rule'],
    safe: `It is safe here until ${wholeDate(e.deleteAfter, locale)}. Sending it on by hand uses no run.`,
  };
}

/** How one place went. */
export function placeWords(p: EnquiryPlace): string {
  switch (p.state) {
    case 'sent':
      return 'Sent';
    case 'sending':
      return 'Sending';
    case 'limit':
      return 'Waits for tomorrow';
    case 'month':
      return 'This month’s runs are used';
    case 'unsure':
      return 'It may have arrived';
    case 'failed':
      return p.reason || 'It couldn’t be sent';
  }
}

/** The person's own mail app, at the visitor's address. */
export const replyHref = (email: string, siteName: string): string =>
  `mailto:${encodeURIComponent(email).replace(/%40/g, '@')}?subject=${encodeURIComponent(
    siteName ? `Your message to ${siteName}` : 'Your message',
  )}`;

// ---- The form's settings ---------------------------------------------------------------------------------------------

const VIA_SHORT = { slack: 'Slack', teams: 'Teams', webhook: 'your own tool' } as const;

/** What one answer uses, and the month so far where this person may know it. */
export function runsWords(
  places: readonly Place[],
  month: { used: number; limit: number } | null,
): string | null {
  if (places.length === 0) return null;
  const messages = places
    .filter((p) => p.step.kind === 'notify')
    .map((p) => VIA_SHORT[p.step['via'] as keyof typeof VIA_SHORT]);
  const runs = 1 + messages.length;
  const names = messages.map((m) => `1 for ${m}`);
  const each =
    runs === 1
      ? '1 run for each answer.'
      : `${runs} runs for each answer: ${['1 for the rule', ...names.slice(0, -1)].join(', ')}${
          names.length > 1 ? ' and ' : ', '
        }${names.at(-1)!}.`;
  return month
    ? `${each} ${month.used.toLocaleString('en')} of ${month.limit.toLocaleString('en')} used this month.`
    : each;
}

export const keptWords = (n: number): string =>
  n === 0 ? '' : `${count(n, 'answer is', 'answers are')} kept and not sent.`;

/** When a month that ran out starts again: the month of runs turns at midnight UTC on the first. */
export function monthStarts(now: number, locale?: string): string {
  const d = new Date(now);
  return DAY_LONG_MONTH.format(new Date(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 12), locale);
}
