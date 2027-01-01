// An enquiry's pill (docs/specs/040-publishing/enquiries.md "Enquiries, the window"): a mark and a word, never colour
// alone.
import { Spinner, lucideGlyph } from '@livesites/ui';
import { lucideCheck, lucideClock, lucideReply } from '@liveworkspace/icons/lucide';
import type { EnquiryRow } from '@livesites/api-schema/enquiries';
import { PILL_WORDS, pillOf, type Pill } from './enquiry-words';

const GLYPH: Readonly<Record<Exclude<Pill, 'sending'>, ReturnType<typeof lucideGlyph>>> = {
  unsent: lucideGlyph(lucideClock, 12),
  sent: lucideGlyph(lucideCheck, 12),
  replied: lucideGlyph(lucideReply, 12),
};
const TONE: Readonly<Record<Pill, string>> = {
  unsent: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  sent: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  replied: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
  sending: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
};

export function EnquiryPill({ row }: { row: Pick<EnquiryRow, 'state' | 'repliedAt'> }) {
  const pill = pillOf(row);
  const Glyph = pill === 'sending' ? null : GLYPH[pill];
  return (
    <span
      data-enquiry-pill={pill}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TONE[pill]}`}
    >
      <span aria-hidden>{Glyph ? <Glyph /> : <Spinner size={11} />}</span>
      <span className="text-optical-line">{PILL_WORDS[pill]}</span>
    </span>
  );
}
