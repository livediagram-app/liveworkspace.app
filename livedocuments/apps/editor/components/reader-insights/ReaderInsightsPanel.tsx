'use client';

// Reader Insights inside Tools (docs/specs/012-collaboration/reader-insights.md "The tool"; blueprint RI17 to RI19):
// the range, the totals, each page's reach and time with the biggest drop marked, the named people, and the switch at
// the foot. Every state is drawn in the loaded shape: loading as its skeleton, a failure with Try Again, and no opens
// as the explainer. Every plan reads the last 7 days; on a plan without the longer history (Work Tracker 1971) 30 Days
// and All Time wear the Pro mark and open the upgrade prompt instead of switching, and the Pro note sits under the
// numbers.
import { useCallback, useMemo, useRef, useState } from 'react';
import type { ReaderInsightsResponse, ReaderPerson, ReaderRange } from '@livedocuments/api-schema';
import { isOwnerScope } from '@liveworkspace/subscription';
import {
  ProBadge,
  ProNote,
  ownerViewOf,
  useOwnerView,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import { Button, SwitchRow } from '@liveworkspace/ui';
import { ToolExplainer } from '@liveworkspace/ui/tool-explainer';
import { readerInsightsArt } from '@liveworkspace/ui/tool-explainer-art';
import { SegmentedRadio } from '@liveworkspace/workbench/components/primitives/SegmentedRadio';
import { IDENTITY_FILL, PictureDisc, identityVars } from '@livedocuments/ui';
import { initialsOf } from '@/lib/identity';
import { useRelativeNow } from '@/lib/relative-time';
import type { ReaderWho } from '@/lib/api/reader-insights';
import {
  biggestDropIndex,
  endedPercent,
  formatDuration,
  insightsSentence,
  othersWords,
  pageRows,
  progressWords,
  relativeTime,
} from './reader-insights-words';
import { useReaderInsights } from './useReaderInsights';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';

const RANGES: readonly { id: ReaderRange; label: string }[] = [
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'all', label: 'All Time' },
];

const EXPLAINER = {
  title: 'No Readers Yet',
  description: 'Share this document and see who opened it and how far they read.',
  steps: [
    'Share it with a pass from Share.',
    'Readers see a line saying you can see they opened it.',
    'Come back here to see who read how far.',
  ],
} as const;

const SECTION_TITLE = 'text-xs font-semibold text-slate-700 dark:text-slate-200';
const QUIET = 'text-xs text-slate-500 dark:text-slate-400';

export type ReaderInsightsPanelProps = {
  documentId: string;
  who: ReaderWho;
  tabId: string;
  tabName: string;
  /** The open tab's pages, in order. */
  pageIds: readonly string[];
  noun: 'Slide' | 'Page';
  /** The document has more than one tab: the rows say whose pages they are. */
  manyTabs: boolean;
};

const LOCKED_MARK = (
  <>
    <ProBadge form="mark" size="sm" round decorative />
    <span className="sr-only">, part of Pro</span>
  </>
);

export function ReaderInsightsPanel(props: ReaderInsightsPanelProps) {
  // Null until someone picks one: the first read asks for none and the api answers with the plan's first.
  const [asked, setAsked] = useState<ReaderRange | null>(null);
  const { load, retry, setOn } = useReaderInsights(props.who, props.documentId, asked, props.tabId);
  const ready = load.status === 'ready' ? load.data : null;
  // The range the numbers are for: the answer's (a refused range is read again as the plan's first), else the one
  // being read.
  const range = ready?.range ?? asked;
  const longer = ready?.longer ?? true;
  const options = useMemo(
    () =>
      RANGES.map((r) => (longer || r.id === '7d' ? r : { ...r, locked: true, aside: LOCKED_MARK })),
    [longer],
  );
  const note = useRef<HTMLDivElement>(null);
  const upgrade = useUpgrade();
  const ownerView = useOwnerView(ready?.owner && isOwnerScope(ready.owner) ? ready.owner : null);
  // A locked range opens the way to it: the upgrade for someone who may upgrade the owner, Ask an Admin for a team's
  // member, and for anyone else the note that says what this document shows.
  const onLocked = useCallback(() => {
    const view = ownerViewOf(ownerView);
    const target = view ? { owner: view.owner, limit: 'readerInsights' as const } : {};
    if (view?.action === 'upgrade') upgrade.openUpgrade(target);
    else if (view?.action === 'ask_admin') upgrade.openAskAdmin(target);
    else {
      note.current?.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
      note.current?.focus({ preventScroll: true });
    }
  }, [ownerView, upgrade]);
  return (
    <div
      data-reader-insights=""
      aria-busy={load.status === 'loading'}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 pt-3">
        {range === null ? (
          // The first read: the plan's range isn't known yet, so the control waits in its own shape.
          <span
            aria-hidden
            data-reader-range-skeleton=""
            className={`h-[26px] !rounded-lg ${PULSE}`}
          />
        ) : (
          <SegmentedRadio
            label="Range"
            options={options}
            value={range}
            onChange={setAsked}
            onLocked={onLocked}
          />
        )}
        {load.status === 'loading' ? (
          <LoadingBody />
        ) : load.status === 'failed' ? (
          <FailedBody onRetry={retry} />
        ) : (
          <ReadyBody data={load.data} range={load.data.range} {...props} />
        )}
        {ready && !ready.longer ? (
          <div
            ref={note}
            tabIndex={-1}
            data-reader-pro-note=""
            className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <ProNote
              owner={ownerView}
              limitKey="readerInsights"
              layout="box"
              others="Readers from the last 7 days are shown for this document."
            >
              Free shows readers from the last 7 days. Pro shows 30 days and all time, and keeps
              them for 180 days.
            </ProNote>
          </div>
        ) : null}
      </div>
      {ready ? (
        <div className="sticky bottom-0 shrink-0 border-t border-slate-100 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <SwitchRow
            checked={ready.on}
            onChange={setOn}
            className="min-h-10 py-1"
            data-reader-insights-switch=""
          >
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Record Readers
              </span>
              <span className={QUIET}>Readers see a line saying you can see they opened it.</span>
            </span>
          </SwitchRow>
        </div>
      ) : null}
    </div>
  );
}

function ReadyBody({
  data,
  range,
  tabName,
  pageIds,
  noun,
  manyTabs,
}: ReaderInsightsPanelProps & { data: ReaderInsightsResponse; range: ReaderRange }) {
  const rows = useMemo(() => pageRows(pageIds, data.pages), [pageIds, data.pages]);
  const drop = useMemo(() => biggestDropIndex(rows), [rows]);
  const now = useRelativeNow();
  const nothing = data.totals.opens === 0;
  return (
    <>
      {data.on ? null : (
        <p
          role="status"
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
        >
          Recording is off. Readers are not being counted.
        </p>
      )}
      {nothing && data.kept === 0 ? (
        <ToolExplainer art={readerInsightsArt} {...EXPLAINER} />
      ) : (
        <>
          <Totals totals={data.totals} />
          {nothing ? (
            <p className={`${QUIET} text-center`}>
              No opens in the last {range === '7d' ? '7' : '30'} days.
            </p>
          ) : (
            <>
              <section aria-labelledby="reader-insights-pages" className="flex flex-col gap-2">
                <h3 id="reader-insights-pages" className={SECTION_TITLE}>
                  {manyTabs ? `${noun}s of “${tabName}”` : `${noun}s`}
                </h3>
                <ol className="flex flex-col">
                  {rows.map((row, i) => (
                    <PageRow
                      key={row.page}
                      label={`${noun} ${i + 1}`}
                      reached={row.reached}
                      of={data.tabOpens}
                      avgMs={row.avgMs}
                      drop={i === drop}
                    />
                  ))}
                </ol>
                {drop !== null ? (
                  <p className={`flex items-center gap-1.5 ${QUIET}`}>
                    <span aria-hidden className="size-2 rounded-full bg-amber-400" />
                    Biggest drop at {noun} {drop + 1}:{' '}
                    {rows[drop - 1]!.reached - rows[drop]!.reached} fewer readers.
                  </p>
                ) : null}
              </section>
              <section aria-labelledby="reader-insights-people" className="flex flex-col gap-1">
                <h3 id="reader-insights-people" className={SECTION_TITLE}>
                  People
                </h3>
                {data.readers.length ? (
                  <ul className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                    {data.readers.map((person) => (
                      <PersonRow
                        key={person.id}
                        person={person}
                        progress={progressWords(person.pages, pageIds, noun)}
                        now={now}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className={QUIET}>Nobody signed in has opened it yet.</p>
                )}
                {data.others > 0 ? (
                  <p className={`${QUIET} pt-1`}>{othersWords(data.others)}</p>
                ) : null}
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}

function Totals({ totals }: { totals: ReaderInsightsResponse['totals'] }) {
  const tiles = [
    { label: 'Opens', value: totals.opens.toLocaleString('en-GB') },
    { label: 'People', value: totals.people.toLocaleString('en-GB') },
    { label: 'Reached the End', value: `${endedPercent(totals.opens, totals.ended)}%` },
  ];
  return (
    <div>
      <p className="sr-only" aria-live="polite">
        {insightsSentence(totals)}
      </p>
      <dl aria-hidden className="grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div
            key={t.label}
            className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800/50"
          >
            <dd className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {t.value}
            </dd>
            <dt className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
              {t.label}
            </dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PageRow({
  label,
  reached,
  of,
  avgMs,
  drop,
}: {
  label: string;
  reached: number;
  of: number;
  avgMs: number;
  drop: boolean;
}) {
  const share = of > 0 ? Math.min(1, reached / of) : 0;
  const time = reached > 0 ? formatDuration(avgMs) : 'None';
  return (
    <li
      data-reader-page=""
      data-drop={drop || undefined}
      aria-label={`${label}: ${reached} of ${of} opens, ${reached > 0 ? `${time} on average` : 'not reached'}${drop ? ', the biggest drop' : ''}`}
      className={`-mx-2 grid grid-cols-[4.25rem_minmax(0,1fr)_4.5rem_3.5rem] items-center gap-2.5 rounded-md px-2 py-1.5 ${drop ? 'bg-amber-50 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:ring-amber-400/30' : ''}`}
    >
      <span
        aria-hidden
        className={`truncate text-xs font-medium ${drop ? 'text-amber-800 dark:text-amber-300' : 'text-slate-700 dark:text-slate-200'}`}
      >
        {label}
      </span>
      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <span
          className={`block h-full rounded-full ${drop ? 'bg-amber-500' : 'bg-brand-500 dark:bg-brand-400'}`}
          style={{ width: `${Math.round(share * 100)}%` }}
        />
      </span>
      <span
        aria-hidden
        className="text-right text-xs tabular-nums text-slate-500 dark:text-slate-400"
      >
        {reached} of {of}
      </span>
      <span
        aria-hidden
        className="text-right text-xs tabular-nums text-slate-700 dark:text-slate-200"
      >
        {time}
      </span>
    </li>
  );
}

function PersonRow({
  person,
  progress,
  now,
}: {
  person: ReaderPerson;
  progress: string;
  now: number;
}) {
  return (
    <li data-reader-person="" className="flex items-center gap-3 py-2">
      <PictureDisc
        as="span"
        pictureUrl={person.picture}
        name=""
        size={32}
        aria-hidden
        style={{ ...identityVars(person.color), fontSize: 13 }}
        className={`font-semibold text-white ${IDENTITY_FILL}`}
      >
        {initialsOf(person.name)}
      </PictureDisc>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
          {person.name}
        </span>
        <span className={`truncate ${QUIET}`}>
          {relativeTime(person.lastOpenedAt, now)}
          {person.opens > 1 ? ` · ${person.opens} opens` : ''}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span
          className={`text-xs font-medium ${progress === 'Finished' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}`}
        >
          {progress}
        </span>
        <span className={`tabular-nums ${QUIET}`}>{formatDuration(person.ms)}</span>
      </span>
    </li>
  );
}

const PULSE = 'animate-pulse rounded-md bg-slate-200/80 dark:bg-slate-700/60';

function LoadingBody() {
  return (
    <div role="status" aria-label="Loading Reader Insights" className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`h-[62px] !rounded-xl ${PULSE}`} />
        ))}
      </div>
      <span className={`h-3 w-16 ${PULSE}`} />
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <span key={i} className="grid grid-cols-[4.25rem_minmax(0,1fr)_4.5rem_3.5rem] gap-2.5">
            <span className={`h-3 ${PULSE}`} />
            <span className={`h-2 self-center ${PULSE}`} />
            <span className={`h-3 ${PULSE}`} />
            <span className={`h-3 ${PULSE}`} />
          </span>
        ))}
      </div>
    </div>
  );
}

function FailedBody({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
      <p className="text-sm text-slate-700 dark:text-slate-200">Reader Insights couldn’t load.</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try Again
      </Button>
    </div>
  );
}
