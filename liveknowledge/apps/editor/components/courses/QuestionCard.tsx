'use client';

// A question as its builder reads it, in Build's right pane (docs/specs/030-knowledgebase/courses.md "Writing
// questions"). Closed by default, so a page of ten scans at a glance: its number, its prompt, its style and how many
// answers it has, and the right answer in one chip, with Edit and the chevron always in reach. Opened, it shows the
// answer key as the learner's rows (lettered, the right one tinted, ticked and named Right in words), then Why and
// From the Page together in one panel, then Delete. A suggestion (Draft for Me's, or an agent's) opens by default in a
// lime dashed card, as it waits for Dismiss, Edit or Add to Course (Thomas, 2026-12-15: Option 2's collapsed card with
// Option 1's answers, Why and From the Page).
import { useId, useState, type ReactNode } from 'react';
import { QUESTION_STYLE_NAMES, type BuilderQuestion } from '@liveknowledge/api-schema';
import { Button, lucideGlyph } from '@liveknowledge/ui';
import {
  lucideCheck,
  lucideChevronDown,
  lucideLink,
  lucideLightbulb,
  lucideQuote,
  lucideSparkles,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';
import { EditIcon, STYLE_ICONS } from './course-icons';
import { Collapse } from '@/components/knowledge/Collapse';

const TickIcon = lucideGlyph(lucideCheck, 12);
const ChipTickIcon = lucideGlyph(lucideCheck, 13);
const ChevronIcon = lucideGlyph(lucideChevronDown, 16);
const DeleteIcon = lucideGlyph(lucideTrash2, 14);
const WhyIcon = lucideGlyph(lucideLightbulb, 13);
const QuoteIcon = lucideGlyph(lucideQuote, 13);
const PairIcon = lucideGlyph(lucideLink, 14);
const SuggestedIcon = lucideGlyph(lucideSparkles, 16);

const LETTERS = 'ABCDEFGHIJKL';

export function QuestionCard({
  q,
  number,
  busy,
  onEdit,
  onAdd,
  onRemove,
}: {
  q: BuilderQuestion;
  number: number;
  busy: boolean;
  onEdit: () => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const suggested = q.status === 'suggested';
  const [open, setOpen] = useState(suggested);
  const bodyId = useId();
  const Icon = STYLE_ICONS[q.body.style];
  const by =
    q.author.kind === 'ai'
      ? 'Drafted by AI'
      : q.author.kind === 'agent'
        ? `Suggested by ${q.author.name ?? 'an agent'}`
        : 'Suggested';
  const meta = metaOf(q);
  const summary = summaryOf(q);
  return (
    <article
      aria-label={suggested ? `Suggested question: ${q.prompt}` : `Question ${number}: ${q.prompt}`}
      className={`@container flex flex-col rounded-2xl border transition-[border-color,box-shadow] ${
        suggested
          ? 'border-[1.5px] border-dashed border-brand-400/70 bg-brand-50/50 dark:border-brand-400/45 dark:bg-brand-500/[0.07]'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md dark:border-slate-700/70 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:shadow-black/40'
      }`}
    >
      {/* The whole head opens and closes the card; Edit and the chevron are its buttons for the keyboard. */}
      <div
        className="flex cursor-pointer items-start gap-3 p-3.5"
        onClick={() => setOpen((o) => !o)}
      >
        {suggested ? (
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
          >
            <SuggestedIcon />
          </span>
        ) : (
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-slate-100 text-[14px] font-bold text-slate-900 tabular-nums dark:bg-slate-800 dark:text-slate-50"
          >
            {number}
          </span>
        )}
        {/* The prompt opens and closes the card too, as a larger target than the chevron. */}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="text-[14.5px] leading-snug font-semibold text-pretty text-slate-900 dark:text-slate-50">
            {q.prompt}
          </p>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <Icon />
              {QUESTION_STYLE_NAMES[q.body.style]}
            </span>
            {meta ? <span>{meta}</span> : null}
            {suggested ? (
              <span className="font-semibold text-brand-700 dark:text-brand-300">{by}</span>
            ) : null}
          </p>
          {/* The right answer's chip folds away as the card opens, and back as it closes. */}
          {summary ? (
            <Collapse open={!open} id={`${bodyId}-chip`}>
              <span className="mt-0.5 inline-flex max-w-full items-center gap-1.5 self-start rounded-lg bg-brand-50 px-2.5 py-1 text-[12.5px] font-semibold text-brand-800 dark:bg-brand-500/15 dark:text-brand-200">
                <ChipTickIcon />
                <span className="truncate">{summary}</span>
                <span className="sr-only"> is the right answer</span>
              </span>
            </Collapse>
          ) : null}
        </div>
        <span className="flex shrink-0 gap-0.5" onClick={(e) => e.stopPropagation()}>
          <IconAction label={`Edit question ${number}`} disabled={busy} onClick={onEdit}>
            <EditIcon />
          </IconAction>
          <IconAction
            label={open ? 'Hide answers' : 'Show answers'}
            expanded={open}
            controls={bodyId}
            onClick={() => setOpen((o) => !o)}
          >
            <span className={`flex transition-transform ${open ? 'rotate-180' : ''}`}>
              <ChevronIcon />
            </span>
          </IconAction>
        </span>
      </div>
      {/* The answer key slides open and shut (Collapse), never appearing or vanishing at once. */}
      <Collapse open={open} id={bodyId}>
        <div
          className={`flex flex-col gap-3 border-t px-3.5 pt-3 pb-3.5 ${suggested ? 'border-dashed border-brand-400/50' : 'border-slate-200 dark:border-slate-700/70'}`}
        >
          <AnswerKey q={q} />
          <KeyPanel why={q.explanation} quote={q.passage} />
          {suggested ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="flex-[1_1_100%] text-[12.5px] text-slate-500 dark:text-slate-400">
                Not in the course until you add it.
              </span>
              <Button variant="ghost" size="xs" disabled={busy} onClick={onRemove}>
                Dismiss
              </Button>
              <Button variant="secondary" size="xs" disabled={busy} onClick={onEdit}>
                <EditIcon />
                Edit
              </Button>
              <Button variant="primary" size="xs" disabled={busy} onClick={onAdd}>
                <TickIcon />
                Add to Course
              </Button>
            </div>
          ) : (
            <div className="flex justify-end">
              <Button variant="ghost" size="xs" disabled={busy} onClick={onRemove}>
                <DeleteIcon />
                Delete
              </Button>
            </div>
          )}
        </div>
      </Collapse>
    </article>
  );
}

function IconAction({
  label,
  onClick,
  disabled,
  expanded,
  controls,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  expanded?: boolean;
  controls?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      {children}
    </button>
  );
}

/** The line under the prompt: how many answers, and how the learner meets them. */
function metaOf(q: BuilderQuestion): string | null {
  const b = q.body;
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  switch (b.style) {
    case 'multiple_choice':
    case 'scenario':
      return `${n(b.options.length, 'option', 'options')}, ${b.correct.length} right`;
    case 'spot_it':
      return `${n(b.passages.length, 'passage', 'passages')}, 1 right`;
    case 'put_in_order':
      return `${n(b.items.length, 'step', 'steps')}, shuffled for learners`;
    case 'match_pairs':
      return n(b.pairs.length, 'pair', 'pairs');
    case 'fill_the_gap':
      return n(b.accepted.length, 'accepted answer', 'accepted answers');
    case 'short_answer':
      return 'Marked against a model answer';
    default:
      return null;
  }
}

/** The right answer in a few words, for the closed card's chip. */
function summaryOf(q: BuilderQuestion): string | null {
  const b = q.body;
  switch (b.style) {
    case 'multiple_choice':
    case 'scenario':
      return b.options
        .filter((o) => b.correct.includes(o.id))
        .map((o) => o.text)
        .join(', ');
    case 'spot_it':
      return b.passages.find((p) => p.id === b.correct)?.text ?? null;
    case 'true_false':
      return b.correct ? 'True' : 'False';
    case 'put_in_order':
      return b.items.map((i) => i.text).join(', ');
    case 'match_pairs':
      return b.pairs.map((p) => `${p.left}: ${p.right}`).join(', ');
    case 'fill_the_gap':
      return b.accepted.join(', ');
    case 'short_answer':
      return 'Model answer set';
    case 'sign_off':
      return `${b.signerName ?? 'Someone'} signs off`;
    default:
      return null;
  }
}

const ROW =
  'flex min-h-10 items-center gap-2.5 rounded-[10px] border px-3 py-2 text-[13.5px] leading-snug';
const ROW_PLAIN = `${ROW} border-slate-200 text-slate-700 dark:border-slate-700/70 dark:text-slate-300`;
const ROW_RIGHT = `${ROW} border-brand-300 bg-brand-50/70 text-slate-900 dark:border-brand-400/45 dark:bg-brand-500/[0.07] dark:text-slate-50`;
const MARK =
  'flex size-[22px] shrink-0 items-center justify-center rounded-full text-[11px] font-bold';
const MARK_PLAIN = `${MARK} bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400`;
const MARK_RIGHT = `${MARK} bg-brand-700 text-white dark:bg-brand-600`;
const TWO_UP = 'grid gap-1.5 @[34rem]:grid-cols-2';

/** One answer as the learner's row: lettered, the right one tinted, ticked and named Right in words. */
function AnswerRow({
  right,
  mark,
  children,
}: {
  right: boolean;
  mark: string;
  children: ReactNode;
}) {
  return (
    <li className={right ? ROW_RIGHT : ROW_PLAIN}>
      <span aria-hidden className={right ? MARK_RIGHT : MARK_PLAIN}>
        {right ? <TickIcon /> : mark}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
      {right ? (
        <span className="text-[11px] font-bold text-brand-700 dark:text-brand-300">Right</span>
      ) : null}
    </li>
  );
}

function AnswerKey({ q }: { q: BuilderQuestion }) {
  const b = q.body;
  if (b.style === 'multiple_choice' || b.style === 'scenario' || b.style === 'spot_it') {
    const options = b.style === 'spot_it' ? b.passages : b.options;
    const right = new Set(b.style === 'spot_it' ? [b.correct] : b.correct);
    return (
      <ul className={TWO_UP}>
        {options.map((o, i) => (
          <AnswerRow key={o.id} right={right.has(o.id)} mark={LETTERS[i] ?? String(i + 1)}>
            {o.text}
          </AnswerRow>
        ))}
      </ul>
    );
  }
  if (b.style === 'true_false')
    return (
      <ul className="grid grid-cols-2 gap-1.5">
        {[true, false].map((v, i) => (
          <AnswerRow key={String(v)} right={b.correct === v} mark={LETTERS[i]!}>
            {v ? 'True' : 'False'}
          </AnswerRow>
        ))}
      </ul>
    );
  if (b.style === 'put_in_order')
    return (
      <div className="flex flex-col gap-2">
        <ol className={TWO_UP}>
          {b.items.map((item, i) => (
            <li key={item.id} className={ROW_PLAIN}>
              <span
                aria-hidden
                className={`${MARK} border border-slate-300 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-50`}
              >
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">{item.text}</span>
            </li>
          ))}
        </ol>
        <p className="text-[12px] text-slate-500 dark:text-slate-400">
          The right order. Learners see these shuffled.
        </p>
      </div>
    );
  if (b.style === 'match_pairs')
    return (
      <ul className="flex flex-col gap-1.5">
        {b.pairs.map((pair) => (
          <li
            key={pair.id}
            className={`${ROW_PLAIN} grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)]`}
          >
            <span className="font-semibold text-slate-900 dark:text-slate-50">{pair.left}</span>
            <span aria-hidden className="flex text-slate-400">
              <PairIcon />
            </span>
            <span>
              <span className="sr-only">matches </span>
              {pair.right}
            </span>
          </li>
        ))}
      </ul>
    );
  if (b.style === 'fill_the_gap')
    return (
      <KeyNote title="Accepted Answers">
        <span className="flex flex-wrap gap-1.5">
          {b.accepted.map((a) => (
            <span
              key={a}
              className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-900 ring-1 ring-brand-300 dark:bg-slate-900 dark:text-slate-50 dark:ring-brand-400/45"
            >
              {a}
            </span>
          ))}
        </span>
      </KeyNote>
    );
  if (b.style === 'short_answer')
    return (
      <KeyNote title="Model Answer" foot="Answers are marked against this.">
        {b.model}
      </KeyNote>
    );
  if (b.style === 'sign_off')
    return <KeyNote title={`${b.signerName ?? 'Someone'} Confirms`}>{b.what}</KeyNote>;
  return null;
}

/** An answer that is a passage, not rows: the model answer, the accepted words, what is signed off. */
function KeyNote({ title, foot, children }: { title: string; foot?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-[10px] border border-brand-300 bg-brand-50/70 px-3.5 py-3 dark:border-brand-400/45 dark:bg-brand-500/[0.07]">
      <span className="text-[12px] font-bold text-brand-800 dark:text-brand-200">{title}</span>
      <span className="text-[13.5px] leading-relaxed text-slate-900 dark:text-slate-50">
        {children}
      </span>
      {foot ? <span className="text-[12px] text-slate-500 dark:text-slate-400">{foot}</span> : null}
    </div>
  );
}

/** Why and From the Page in one panel: stacked in the pane, side by side when the card is wide. */
function KeyPanel({ why, quote }: { why?: string | null; quote?: string | null }) {
  if (!why && !quote) return null;
  return (
    <div className="grid overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700/70 dark:bg-slate-950/40 @[34rem]:grid-flow-col @[34rem]:auto-cols-fr">
      {why ? (
        <div className="flex flex-col gap-1 px-3.5 py-3">
          <span className="flex items-center gap-1.5 text-[12px] font-bold text-slate-700 dark:text-slate-200">
            <WhyIcon />
            Why
          </span>
          <p className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">{why}</p>
        </div>
      ) : null}
      {quote ? (
        <div
          className={`flex flex-col gap-1 px-3.5 py-3 ${why ? 'border-t border-slate-200 dark:border-slate-700/70 @[34rem]:border-t-0 @[34rem]:border-l' : ''}`}
        >
          <span className="flex items-center gap-1.5 text-[12px] font-bold text-slate-700 dark:text-slate-200">
            <QuoteIcon />
            From the Page
          </span>
          <p className="text-[13px] leading-relaxed text-slate-500 italic dark:text-slate-400">
            “{quote}”
          </p>
        </div>
      ) : null}
    </div>
  );
}
