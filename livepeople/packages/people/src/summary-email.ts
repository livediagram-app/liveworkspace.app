// The catchup summary email (livepeople/docs/specs/013-workspace/automations.md). Two steps, so nothing private can reach it:
// `summaryFacts` picks out the three things allowed and `summaryEmail` is only ever given those. The preview and the
// send both call these, so the preview is the email.

import { createEmailLayout, type EmailBrand } from '@liveworkspace/email/layout';

export type SummaryFacts = {
  date: string;
  parts: { heading: string; text: string }[];
  actions: { text: string; due: string | null }[];
};

type CatchupLike = {
  date: string;
  parts: readonly { heading: string; text: string; shared: boolean }[];
  actions: readonly { text: string; due: string | null }[];
};

export function summaryFacts(catchup: CatchupLike): SummaryFacts {
  return {
    date: catchup.date,
    parts: catchup.parts
      .filter((p) => p.shared === true && p.text.trim())
      .map(({ heading, text }) => ({ heading, text })),
    actions: catchup.actions.map(({ text, due }) => ({ text, due })),
  };
}

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

function longDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return `${date} ${MONTHS[month! - 1]} ${year}`;
}

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

export type SummaryEmail = { subject: string; text: string; html: string };

const GOLD = '#7d5a00';
/** How every livepeople email looks (@liveworkspace/email). */
export const EMAIL_LOOK: EmailBrand = {
  brand: GOLD,
  wordmarkAccent: GOLD,
  bandGradient: 'linear-gradient(90deg,#ffe27a 0%,#f5c518 45%,#8f6800 100%)',
  canvas: '#faf9f6',
  logoPath: '/email/livepeople-mark-64.png',
  wordmarkTail: 'people',
  tagline: 'A private file for each person you support. Free and open source.',
  accountFooter: 'You’re receiving this because you have a livepeople account.',
};
// This one goes to the person themselves, who may have no account: it says nothing of a file about them.
const layout = createEmailLayout({ ...EMAIL_LOOK, tagline: 'Free and open source.' });

const strong = (text: string) => `<strong>${escapeHtml(text)}</strong>`;

/**
 * The email, or null when there is nothing to send. `from` is who keeps the file, so it says whose catchup it was.
 * `stop` is the way out of these emails, which only one being sent has: the preview shows where it goes.
 */
export function summaryEmail(
  { date, parts, actions }: SummaryFacts,
  from: string | null,
  { site = 'https://www.livepeople.app', stop }: { site?: string; stop?: string } = {},
): SummaryEmail | null {
  if (parts.length === 0 && actions.length === 0) return null;
  const subject = `Your catchup on ${longDay(date)}`;
  const agreed = actions.map(({ text, due }) => (due ? `${text} (by ${longDay(due)})` : text));
  const opening = from ? `From ${from}` : 'A short summary of what you agreed.';
  const text = [subject, opening];
  if (agreed.length) text.push(`Actions we agreed\n${agreed.map((a) => `- ${a}`).join('\n')}`);
  if (parts.length) {
    const notes = parts.map((p) => [p.heading, p.text].filter(Boolean).join('\n'));
    text.push(`Notes\n${notes.join('\n\n')}`);
  }
  if (stop) text.push(`Stop these emails: ${stop}`);
  const notes = parts.map(({ heading, text: note }) =>
    [heading && strong(heading), escapeHtml(note).replace(/\n/g, '<br>')]
      .filter(Boolean)
      .join('<br>'),
  );
  const html = layout.shell(site, {
    heading: subject,
    preheader: escapeHtml(opening),
    intro: [escapeHtml(opening), agreed.length && strong('Actions we agreed')]
      .filter(Boolean)
      .join('<br><br>'),
    points: agreed.map(escapeHtml),
    outro: notes.length ? [strong('Notes'), ...notes].join('<br><br>') : undefined,
    footer: `You’re receiving this because you had a catchup. <a href="${escapeHtml(stop ?? '#')}" style="color:${GOLD};text-decoration:underline">Stop these emails</a>`,
  });
  return { subject, text: text.join('\n\n'), html };
}
