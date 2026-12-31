// A question's change since the round before (docs/specs/030-forms/forms.md "The Summary in rounds"): worked out from
// the figures as the Summary shows them, so the two never disagree, and said in words with how many answered each
// time. The Summary, the MCP and the CLI say the same. Pure.
import { FEW_ANSWERS } from './limits';
import type { AskedCompare } from './round-asked';
import type { QuestionSummary, SummaryRow } from './summary';

/** A share of the people who answered as a whole percentage: never 0 for someone, nor 100 short of everyone. */
export function sharePercent(count: number, of: number): number {
  if (!of || !count) return 0;
  return count < of ? Math.min(99, Math.max(1, Math.round((count / of) * 100))) : 100;
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

export type RoundChange =
  | {
      comparable: false;
      why: Exclude<AskedCompare, 'same'> | 'unanswered_now' | 'unanswered_before';
    }
  | {
      comparable: true;
      // The NPS score, an average, a share in points (of `label`), or how many answered.
      figure: 'nps' | 'average' | 'share' | 'answers';
      label?: string;
      from: number;
      to: number;
      by: number;
      // Whether more is better: an NPS and a Rating alone. Every other change is neither good nor bad by itself.
      better?: true;
      answers: { before: number; now: number };
      // So few answered in one of them that one answer can move it a lot.
      few?: true;
      // Each option's own change in points, by its label.
      rows?: { label: string; by: number }[];
    };

type Compared = Extract<RoundChange, { comparable: true }>;

const AGREEING = new Set(['agree', 'strongly agree']);

const shareOf = (rows: readonly SummaryRow[], of: number, takes: (label: string) => boolean) =>
  sharePercent(
    rows.reduce((sum, r) => sum + (takes(r.label.toLowerCase()) ? r.count : 0), 0),
    of,
  );

// The options' shares then and now: the headline is an Agree or Disagree's agreeing answers, a Checkbox's Yes, and
// otherwise the option that moved most (the first of a tie).
function choiceChange(
  now: Extract<QuestionSummary, { kind: 'choices' }>,
  before: Extract<QuestionSummary, { kind: 'choices' }>,
): Pick<Compared, 'label' | 'from' | 'to' | 'rows'> {
  const share = (label: string) => {
    const is = (l: string) => l === label.toLowerCase();
    return {
      label,
      from: shareOf(before.rows, before.answered, is),
      to: shareOf(now.rows, now.answered, is),
    };
  };
  // Only one of them may show an Other nobody chose the other time.
  const labels = new Set([...now.rows, ...before.rows].map((r) => r.label));
  const all = [...labels].map(share);
  const rows = all.map((r) => ({ label: r.label, by: r.to - r.from }));
  if (now.question.type === 'agree') {
    const agrees = (l: string) => AGREEING.has(l);
    return {
      label: 'Agree or Strongly Agree',
      from: shareOf(before.rows, before.answered, agrees),
      to: shareOf(now.rows, now.answered, agrees),
      rows,
    };
  }
  if (now.question.type === 'checkbox') return { ...share('Yes'), rows };
  const most = all.reduce((a, b) => (Math.abs(b.to - b.from) > Math.abs(a.to - a.from) ? b : a));
  return { ...most, rows };
}

/** How `now` differs from `before`, the same question's summary in the round before (absent when it asked no such
 *  question); `asked` whether both asked it alike. */
export function roundChange(
  now: QuestionSummary,
  before: QuestionSummary | undefined,
  asked: AskedCompare,
): RoundChange {
  if (!before) return { comparable: false, why: 'new' };
  if (asked !== 'same') return { comparable: false, why: asked };
  const answers = { before: before.answered, now: now.answered };
  const compared = (
    figure: Compared['figure'],
    { from, to, ...rest }: Pick<Compared, 'from' | 'to' | 'label' | 'rows' | 'better'>,
  ): RoundChange => ({
    comparable: true,
    figure,
    ...rest,
    from,
    to,
    by: oneDecimal(to - from),
    answers,
    ...(figure !== 'answers' && Math.min(answers.before, answers.now) < FEW_ANSWERS
      ? { few: true }
      : {}),
  });
  // Words, dates, contact details and colours have no figure to compare: how many answered is the whole of it.
  if (now.kind === 'text' || now.question.type === 'colour')
    return compared('answers', { from: before.answered, to: now.answered });
  if (!before.answered) return { comparable: false, why: 'unanswered_before' };
  if (!now.answered) return { comparable: false, why: 'unanswered_now' };
  // Asked alike, so both summaries are of one kind.
  const then = before as typeof now;
  if (now.kind === 'nps')
    return compared('nps', {
      from: (then as typeof now).nps.score!,
      to: now.nps.score!,
      better: true,
    });
  if (now.kind === 'choices') return compared('share', choiceChange(now, then as typeof now));
  return compared('average', {
    from: oneDecimal((then as typeof now).average!),
    to: oneDecimal(now.average!),
    ...(now.kind === 'rating' ? { better: true } : {}),
  });
}

// A figure as text: grouped, one decimal at most, with a true minus sign.
const figureText = (n: number) =>
  `${n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('en-GB', { maximumFractionDigits: 1 })}`;
const plural = (n: number, one: string) => `${figureText(n)} ${one}${n === 1 ? '' : 's'}`;

/** A row's own change, short enough to stand beside its share: "+12 pts", "−3 pts", "0 pts". */
export const pointsText = (by: number) =>
  `${by > 0 ? '+' : ''}${figureText(by)} ${Math.abs(by) === 1 ? 'pt' : 'pts'}`;

/** A change in words: `text` says it, `note` how many answered each time, or why it cannot be compared. */
export function changeWords(
  change: RoundChange,
  names: { now: string; before: string },
): { text: string; note?: string } {
  if (!change.comparable) {
    const { why } = change;
    if (why === 'unanswered_now' || why === 'unanswered_before')
      return {
        text: `Nobody answered this in ${why === 'unanswered_now' ? names.now : names.before}, so there is nothing to compare.`,
      };
    return {
      text: 'Can’t Be Compared',
      note:
        why === 'new'
          ? `New in ${names.now}.`
          : why === 'changed'
            ? `Changed since ${names.before}.`
            : 'Changed while a round was running.',
    };
  }
  const { figure, label, from, to, by, answers } = change;
  const unit = figure === 'share' ? '%' : '';
  const size = Math.abs(by);
  if (figure === 'answers')
    return {
      text: by
        ? `${plural(size, by > 0 ? 'more answer' : 'fewer answer')}, from ${figureText(from)} to ${figureText(to)}`
        : `No change, at ${plural(to, 'answer')}`,
    };
  const moved = by
    ? `${by > 0 ? 'Up' : 'Down'} ${figure === 'share' ? plural(size, 'point') : figureText(size)}, from ${figureText(from)}${unit} to ${figureText(to)}${unit}`
    : `No change, at ${figureText(to)}${unit}`;
  return {
    text: label ? `${label}: ${moved[0]!.toLowerCase()}${moved.slice(1)}` : moved,
    note: `${plural(answers.before, 'answer')} in ${names.before}, ${figureText(answers.now)} in ${names.now}.${change.few ? ' With so few, one answer can move this a lot.' : ''}`,
  };
}
