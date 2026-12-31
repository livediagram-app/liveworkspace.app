// One question's card in the Summary (docs/specs/030-forms/forms.md "The Summary", "The Summary in rounds"): its
// wording, how many answered, its figures by type, and its change since the round before.
import { changeWords, promptOf, type QuestionSummary, type RoundChange } from '@liveplanner/forms';
import { lucideGlyph } from '@liveplanner/ui';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideMinus,
  lucideUnlink,
} from '@liveworkspace/icons/lucide';
import { Bars, Figure, Nps, SUMMARY_CARD, SUMMARY_MUTED, oneDecimal, whole } from './SummaryBars';

const UpIcon = lucideGlyph(lucideArrowUp, 16);
const DownIcon = lucideGlyph(lucideArrowDown, 16);
const SameIcon = lucideGlyph(lucideMinus, 16);
const ApartIcon = lucideGlyph(lucideUnlink, 16);

// The change picked out for a question, and the two rounds' names it is said with.
export type ShownChange = { change: RoundChange; now: string; before: string };

export function QuestionCard({
  summary: s,
  total,
  destinationName,
  change,
  otherwise = false,
}: {
  summary: QuestionSummary;
  total: number;
  destinationName: string;
  change?: ShownChange | undefined;
  // All Rounds: some round asked it otherwise.
  otherwise?: boolean;
}) {
  const by =
    change?.change.comparable && change.change.rows
      ? new Map(change.change.rows.map((r) => [r.label, r.by]))
      : null;
  return (
    <section className={SUMMARY_CARD} aria-label={promptOf(s.question)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="min-w-0 text-[16px] font-medium leading-snug text-slate-900 dark:text-slate-50">
          {promptOf(s.question)}
        </h3>
        <p className={`shrink-0 tabular-nums ${SUMMARY_MUTED}`}>
          {whole(s.answered)} of {whole(total)} answered
        </p>
      </div>
      <div className="mt-4">
        {s.answered === 0 ? (
          <p className={SUMMARY_MUTED}>Nobody has answered this one.</p>
        ) : s.kind === 'choices' ? (
          <Bars rows={s.rows.map((r) => ({ ...r, by: by?.get(r.label) }))} of={s.answered} />
        ) : s.kind === 'rating' ? (
          <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
            <Figure value={oneDecimal(s.average ?? 0)} label={`Average of ${s.scale}`} />
            <div className="min-w-0 flex-1 basis-64">
              <Bars
                rows={s.counts.map((count, i) => ({ label: String(i + 1), count })).reverse()}
                of={s.answered}
                narrowLabels
              />
            </div>
          </div>
        ) : s.kind === 'nps' ? (
          <Nps nps={s.nps} />
        ) : s.kind === 'number' ? (
          <div className="flex flex-wrap gap-x-10 gap-y-4">
            <Figure value={oneDecimal(s.average ?? 0)} label="Average" />
            <Figure value={oneDecimal(s.min ?? 0)} label="Lowest" />
            <Figure value={oneDecimal(s.max ?? 0)} label="Highest" />
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {s.latest.map((text, i) => (
                <li
                  key={i}
                  className="whitespace-pre-line break-words rounded-lg bg-slate-50 px-3 py-2 text-[14px] leading-relaxed text-slate-800 dark:bg-slate-800/60 dark:text-slate-100"
                >
                  {text}
                </li>
              ))}
            </ul>
            {s.answered > s.latest.length ? (
              <p className={`mt-2.5 ${SUMMARY_MUTED}`}>
                The newest {s.latest.length} of {whole(s.answered)}. Every answer is on{' '}
                {destinationName}.
              </p>
            ) : null}
          </>
        )}
      </div>
      {change ? <ChangeLine {...change} /> : null}
      {otherwise ? (
        <p className={`mt-4 ${SUMMARY_MUTED}`}>
          Asked differently in some rounds, so its answers aren’t all to the same question.
        </p>
      ) : null}
    </section>
  );
}

const INK = 'text-slate-800 dark:text-slate-100';

// The change in words under the figures. Its arrow and its colour only repeat them: green and red on an NPS and a Rating,
// where more is better, and ink on everything else.
function ChangeLine({ change, now, before }: ShownChange) {
  const { text, note } = changeWords(change, { now, before });
  const by = change.comparable ? change.by : 0;
  const Icon = !change.comparable ? ApartIcon : by > 0 ? UpIcon : by < 0 ? DownIcon : SameIcon;
  const colour =
    !change.comparable || !change.better || by === 0
      ? INK
      : by > 0
        ? 'text-emerald-800 dark:text-emerald-300'
        : 'text-red-700 dark:text-red-300';
  return (
    <div
      data-round-change=""
      className="mt-4 flex items-start gap-2 border-t border-slate-100 pt-3 dark:border-slate-800"
    >
      <Icon aria-hidden className={`mt-0.5 shrink-0 ${colour}`} />
      <div className="min-w-0">
        <p className={`break-words text-[14px] font-medium leading-snug tabular-nums ${colour}`}>
          {text}
        </p>
        {note ? <p className={`mt-0.5 break-words leading-snug ${SUMMARY_MUTED}`}>{note}</p> : null}
      </div>
    </div>
  );
}
