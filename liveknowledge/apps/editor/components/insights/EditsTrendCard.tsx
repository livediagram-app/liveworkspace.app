// Edits Over 14 Days (docs/specs/030-knowledgebase/insights.md "Edits Over 14 Days", Work Tracker 1699): the twin of
// Reads Over 14 Days under it on Reading's page, the saves of the last 14 days as a large figure, people and agents
// apart in the Reads tones, the bars drawn tall and the agents' share. `EditsLine` is the Reading tile's one line of it.
import type { KnowledgeOverviewResponse } from '@liveknowledge/api-schema';
import {
  editsCountWords,
  editsFigures,
  editsSentence,
  editsSparkLabel,
  shortDay,
} from '@/lib/knowledge-ask/writing-words';
import { EditsIcon, WriteIcon } from './insights-icons';
import { INSIGHTS_CHIP, INSIGHTS_MUTED, InsightsSection } from './InsightsSection';
import { ReadsSparkline, ReadsSplit } from './ReadsSparkline';

type Edits = NonNullable<KnowledgeOverviewResponse['edits']>;
const ABOUT = 'Pages saved by people and written by agents, a bar a day, today at the right.';

export function EditsTrendCard({ edits }: { edits: Edits }) {
  const figures = editsFigures(edits);
  return (
    <InsightsSection id="ai-edits" title="Edits Over 14 Days" icon={<EditsIcon />} about={ABOUT}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
        <p className="flex items-baseline gap-2">
          <span className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-white">
            {figures.total.toLocaleString('en')}
          </span>
          <span className={`text-[13px] ${INSIGHTS_MUTED}`}>{editsCountWords(figures)}</span>
        </p>
        {figures.total > 0 ? (
          <span className={`pb-1 text-xs ${INSIGHTS_MUTED}`}>
            <ReadsSplit people={figures.people} agents={figures.agents} />
          </span>
        ) : null}
      </div>
      <div className="mt-4">
        <ReadsSparkline days={figures.days} tall label={editsSparkLabel(figures)} />
      </div>
      <div className={`mt-1.5 flex justify-between text-[11px] ${INSIGHTS_MUTED}`} aria-hidden>
        <span>
          {figures.keptSince ? shortDay(figures.keptSince) : `${figures.days.length} days ago`}
        </span>
        <span>Today</span>
      </div>
      {figures.total === 0 ? (
        <p data-edits-empty="" className={`mt-3 text-[13px] leading-5 ${INSIGHTS_MUTED}`}>
          <span className="font-semibold text-slate-900 dark:text-white">No Edits Yet.</span> Saving
          a page counts an edit, and so does an agent writing one.
        </p>
      ) : (
        <p
          className={`mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5 ${INSIGHTS_MUTED}`}
        >
          <span data-edits-share="" className={`${INSIGHTS_CHIP} tabular-nums`}>
            {figures.share}% by agents
          </span>
          <span>{editsSentence(figures)}</span>
        </p>
      )}
    </InsightsSection>
  );
}

/** The Reading tile's edits line: a pencil, the 14 days' edits, their small bars and the agents' share. */
export function EditsLine({ edits }: { edits: Edits }) {
  const figures = editsFigures(edits);
  return (
    <span
      data-edits-line=""
      className="mt-3 flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-800/60"
    >
      <span aria-hidden className="flex shrink-0 text-slate-500 dark:text-slate-400">
        <WriteIcon />
      </span>
      {figures.total === 0 ? (
        <span className="min-w-0 truncate text-[13px] text-slate-700 dark:text-slate-200">
          No edits in {figures.days.length} days
        </span>
      ) : (
        <>
          {/* Wraps rather than cuts the words beside the sparkline on a narrow tile (a 390 phone). */}
          <span className="min-w-0 text-[13px] leading-5 text-slate-700 dark:text-slate-200">
            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
              {figures.total.toLocaleString('en')}
            </span>{' '}
            {editsCountWords(figures)}
          </span>
          <span aria-hidden className="ml-auto hidden w-[84px] shrink-0 min-[360px]:block">
            <ReadsSparkline days={figures.days} className="h-4" />
          </span>
          <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-slate-600 dark:text-slate-400 max-[359px]:ml-auto">
            {figures.share}% agents
          </span>
        </>
      )}
    </span>
  );
}
