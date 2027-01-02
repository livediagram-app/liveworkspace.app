// Download as CSV (docs/specs/040-publishing/enquiries.md "Enquiries, the window"): a column for each question, a row for
// each enquiry. A visitor chose these words, and a spreadsheet runs a cell that starts like a formula, so such a cell
// starts with an apostrophe instead. Pure.
import type { Kept } from './enquiry-store';

const FORMULA = /^[\s]*[=+\-@\t\r]/;

export const csvCell = (value: string): string => {
  const safe = FORMULA.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const when = (at: number | null): string =>
  at === null ? '' : new Date(at).toISOString().slice(0, 16).replace('T', ' ');

const STATE = { new: 'Not Sent', unsent: 'Not Sent', sent: 'Sent' } as const;

export function enquiriesCsv(kept: readonly Kept[]): string {
  // Questions by their words, in the order they first appear: one renamed since has a column of each.
  const questions = [...new Set(kept.flatMap((k) => k.answers.map((a) => a.label)))];
  const lines = [['Sent (UTC)', 'Form', 'State', 'Replied (UTC)', ...questions]];
  for (const k of kept) {
    const said = new Map<string, string>();
    for (const a of k.answers)
      said.set(a.label, said.has(a.label) ? `${said.get(a.label)}\n${a.value}` : a.value);
    lines.push([
      when(k.at),
      k.page,
      STATE[k.state],
      when(k.repliedAt),
      ...questions.map((q) => said.get(q) ?? ''),
    ]);
  }
  // A mark at the front, so a spreadsheet reads every letter as it was written.
  return `\ufeff${lines.map((l) => l.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
