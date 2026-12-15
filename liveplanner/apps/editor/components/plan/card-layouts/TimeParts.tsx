'use client';

// The parts about time (docs/specs/026-plan/plan-board.md "The card layouts"): the strip of days from start to due,
// the bar of time in each status the card has been through, what it waits on, and who else has it open.
import { lucideGlyph } from '@liveplanner/ui';
import { lucideHourglass } from '@liveworkspace/icons/lucide';
import { PersonDisc } from '../PersonDisc';
import type { PlanCardPresence } from '../PlanContext';
import {
  daysBetween,
  daysText,
  type DateStrip,
  type StorySpan,
  type WaitReason,
} from './card-layout-data';

const WaitIcon = lucideGlyph(lucideHourglass, 14);

const TONE: Record<DateStrip['tone'], string> = {
  quiet: 'text-slate-600 dark:text-slate-300',
  soon: 'text-amber-700 dark:text-amber-300',
  late: 'text-rose-700 dark:text-rose-300',
};

/** A row of days, the past ones filled, today ringed, the start and due days marked. */
export function DateStripView({ strip, colour }: { strip: DateStrip; colour: string }) {
  const label = (at: number) =>
    new Date(at).toLocaleDateString(undefined, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  return (
    <div data-date-strip="" className="flex flex-col gap-2">
      <p className={`text-[20px] font-semibold tracking-tight ${TONE[strip.tone]}`}>{strip.text}</p>
      <ol aria-label="Days" className="flex gap-[3px]">
        {strip.days.map((d) => (
          <li
            key={d.at}
            aria-label={`${label(d.at)}${d.today ? ', today' : ''}${d.start ? ', start' : ''}${d.due ? ', due' : ''}`}
            className={`h-6 min-w-[6px] flex-1 rounded-[4px] ${d.today ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : ''} ${d.past ? '' : 'bg-slate-100 dark:bg-slate-800'}`}
            style={
              d.due
                ? { backgroundColor: strip.tone === 'late' ? '#e11d48' : colour }
                : d.past
                  ? { backgroundColor: colour, opacity: 0.35 }
                  : d.start
                    ? { boxShadow: `inset 0 0 0 2px ${colour}` }
                    : undefined
            }
          />
        ))}
      </ol>
      <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>{label(strip.days[0]!.at)}</span>
        <span>{label(strip.days[strip.days.length - 1]!.at)}</span>
      </div>
    </div>
  );
}

/** The card's journey: a bar for each stretch in a status, as wide as its share of the time, the current one ringed. */
export function TimeBar({
  spans,
  names,
  colourOf,
  compact,
}: {
  spans: readonly StorySpan[];
  names: ReadonlyMap<string, string>;
  colourOf: (status: string) => string;
  compact: boolean;
}) {
  if (spans.length === 0) return null;
  const total = spans.reduce((n, s) => n + Math.max(1, s.to - s.from), 0);
  return (
    <ol
      data-time-bar=""
      aria-label="Time in each status"
      className={`flex w-full items-stretch gap-1 ${compact ? 'h-2' : ''}`}
    >
      {spans.map((s, i) => {
        const days = daysText(daysBetween(s.from, s.to));
        const name = names.get(s.status) ?? s.status;
        const grow = Math.max(1, s.to - s.from) / total;
        return (
          <li
            key={`${s.status}-${i}`}
            aria-label={`${name}: ${days}${s.current ? ', now' : ''}`}
            className="flex min-w-0 flex-col gap-1"
            style={{ flexGrow: grow, flexBasis: compact ? 8 : 56 }}
          >
            <span
              aria-hidden
              className={`block rounded-full ${compact ? 'h-2' : 'h-2.5'} ${s.current ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : ''}`}
              style={{
                backgroundColor: colourOf(s.status),
                ['--tw-ring-color' as string]: colourOf(s.status),
              }}
            />
            {compact ? null : (
              <span aria-hidden className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-[12px] font-medium text-slate-800 dark:text-slate-100">
                  {name}
                </span>
                <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {s.current ? `${days}, now` : days}
                </span>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** What it waits on: an amber box of reasons, a blocker or a question a click away. Nothing when it waits on none. */
export function WaitsOn({
  reasons,
  onOpen,
  onQuestion,
  compact,
}: {
  reasons: readonly WaitReason[];
  onOpen: (itemId: string) => void;
  onQuestion?: (threadId: string) => void;
  compact: boolean;
}) {
  if (reasons.length === 0) return null;
  if (compact)
    return (
      <p
        data-waits-on="compact"
        className="flex min-w-0 items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-100"
      >
        <WaitIcon aria-hidden />
        <span className="min-w-0 truncate">
          <span className="font-semibold">Waits on</span> {reasons[0]!.text}
          {reasons.length > 1 ? ` and ${reasons.length - 1} more` : ''}
        </span>
      </p>
    );
  return (
    <section
      data-waits-on=""
      aria-label="What it waits on"
      className="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10"
    >
      <h3 className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-amber-900 dark:text-amber-100">
        <WaitIcon aria-hidden />
        What it waits on
      </h3>
      <ul className="flex flex-col gap-1">
        {reasons.map((r, i) => {
          const text = <span className="min-w-0 truncate">{r.text}</span>;
          const act =
            r.kind === 'blocker'
              ? () => onOpen(r.itemId)
              : r.kind === 'question' && onQuestion
                ? () => onQuestion(r.threadId)
                : null;
          return (
            <li key={i} className="flex min-w-0 text-[13px] text-amber-950 dark:text-amber-50">
              {act ? (
                <button
                  type="button"
                  onClick={act}
                  className="-mx-1.5 flex min-w-0 cursor-pointer items-center rounded-md px-1.5 py-0.5 text-left underline decoration-amber-400/60 underline-offset-2 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:hover:bg-amber-500/20"
                >
                  {text}
                </button>
              ) : (
                text
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Who else has the card open: their disc, ringed, and "Leo is here" (or editing). */
export function PresenceDiscs({ presence }: { presence: PlanCardPresence | undefined }) {
  if (!presence) return null;
  const words = `${presence.name} is ${presence.state === 'edit' ? 'editing' : 'here'}`;
  return (
    <span
      data-card-presence=""
      role="status"
      className="flex min-w-0 shrink items-center gap-1.5 text-[12px] text-slate-600 max-sm:hidden dark:text-slate-300"
    >
      <span
        className="rounded-full ring-2 ring-offset-1 ring-offset-white dark:ring-offset-slate-900"
        style={{ ['--tw-ring-color' as string]: presence.color }}
      >
        <PersonDisc person={{ id: presence.name, name: presence.name, color: presence.color }} />
      </span>
      <span className="truncate">{words}</span>
    </span>
  );
}
