// The catchup summary email (livepeople/docs/specs/013-workspace/automations.md). Two steps, so nothing private can reach it:
// `summaryFacts` picks out the three things allowed and `summaryEmail` is only ever given those. The preview and the
// send both call these, so the preview is the email.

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

/** The email, or null when there is nothing to send. `from` is who keeps the file, so it says whose catchup it was. */
export function summaryEmail(
  { date, parts, actions }: SummaryFacts,
  from: string | null,
): SummaryEmail | null {
  if (parts.length === 0 && actions.length === 0) return null;
  const subject = `Your catchup on ${longDay(date)}`;
  const agreed = actions.map(({ text, due }) => (due ? `${text} (by ${longDay(due)})` : text));
  const text = [subject];
  const html = [`<h1>${subject}</h1>`];
  if (agreed.length) {
    text.push(`Actions we agreed\n${agreed.map((a) => `- ${a}`).join('\n')}`);
    const items = agreed.map((a) => `<li>${escapeHtml(a)}</li>`).join('');
    html.push(`<h2>Actions we agreed</h2><ul>${items}</ul>`);
  }
  if (parts.length) {
    text.push(
      `Notes\n${parts.map((p) => [p.heading, p.text].filter(Boolean).join('\n')).join('\n\n')}`,
    );
    const notes = parts
      .map(({ heading, text: note }) => {
        const title = heading ? `<h3>${escapeHtml(heading)}</h3>` : '';
        return `${title}<p>${escapeHtml(note).replace(/\n/g, '<br>')}</p>`;
      })
      .join('');
    html.push(`<h2>Notes</h2>${notes}`);
  }
  if (from) {
    text.push(`From ${from}`);
    html.push(`<p>From ${escapeHtml(from)}</p>`);
  }
  return { subject, text: text.join('\n\n'), html: html.join('') };
}
