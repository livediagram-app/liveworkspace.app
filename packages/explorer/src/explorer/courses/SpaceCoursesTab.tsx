'use client';

// A team's or an organisation's Courses tab (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Courses
// tab", owner's pick 2026-12-15: option 4, "List and Course"): the courses as a short grouped list, and the open one
// beside it with room to explain itself (its cover, what it covers, its knowledgebase, pages, due date and who it is
// for, the reader's pages as steps and one large button). Admins see the space's progress (a ring and four figures,
// with Results); an organisation's add each team as a row. On a narrow pane the list and the course are two screens.
// The course itself is the knowledgebase's: every button opens it there.

import { Tooltip } from '@liveworkspace/ui';
import { courseTintOf } from '@liveworkspace/ui/course-tint';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  APP_KINDS,
  type SpaceCourse,
  type SpaceCourseCounts,
  type SpaceCourses,
} from '@liveworkspace/index-client';
import { withQuery } from '../../place';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { FindField } from '../../ui/FindField';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  GraduationCapIcon,
  OrganisationIcon,
  lucide,
} from '../../ui/icons';
import { useExplorer } from '../context';
import type { SpaceCoursesState } from './useSpaceCourses';

const PlayIcon = lucide(<path d="M6 4v16l14-8z" />, 14);
const BookIcon = lucide(
  <path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />,
  14,
);
const ChartIcon = lucide(<path d="M3 3v16a2 2 0 0 0 2 2h16M18 17V9M13 17V5M8 17v-3" />, 14);
const EyeIcon = lucide(
  <>
    <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
    <circle cx="12" cy="12" r="3" />
  </>,
  14,
);
const ExternalIcon = lucide(
  <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />,
  13,
);

// ---------- How a course reads ----------

/** A course's tint, the same for it wherever it shows: one of six, by its id. */
const keyOf = (c: SpaceCourse) => `${c.item.id}:${c.course}`;

type Status = 'none' | 'started' | 'overdue' | 'passed';

/** The reader's own state in a course of theirs. */
function statusOf(c: SpaceCourse, now: number): Status | null {
  const m = c.mine;
  if (!m) return null;
  if (m.passedAt !== undefined) return 'passed';
  if (c.dueAt !== undefined && c.dueAt < now) return 'overdue';
  return m.startedAt !== undefined || m.done > 0 ? 'started' : 'none';
}

function shortDate(at: number, now: number): string {
  const d = new Date(at);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

const share = (c: SpaceCourseCounts) =>
  c.assigned > 0 ? Math.round((c.passed / c.assigned) * 100) : 0;

function audienceWords(c: SpaceCourse, spaceName: string): string {
  if (c.audience === 'organisation') return 'The Whole Organisation';
  if (c.audience === 'everyone')
    return spaceName ? `Everyone in ${spaceName}` : 'Everyone in the Team';
  // How many it names is the admins' alone (the index gives it them); anyone else is told it was chosen people.
  if (c.people === undefined) return 'Chosen People';
  return c.people === 1 ? '1 person' : `${c.people} people`;
}

const PILL =
  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1';
const PILLS: Record<Status | 'theirs', string> = {
  none: `${PILL} bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:ring-slate-600`,
  started: `${PILL} bg-brand-50 text-brand-800 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/40`,
  overdue: `${PILL} bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/40`,
  passed: `${PILL} bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-500/40`,
  theirs: `${PILL} bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-700/60 dark:text-slate-300 dark:ring-slate-600`,
};

function StatePill({ c, now }: { c: SpaceCourse; now: number }) {
  const s = statusOf(c, now);
  if (!s) return <span className={PILLS.theirs}>Not Assigned to You</span>;
  const m = c.mine!;
  const words = {
    none: 'Not Started',
    started: `In Progress · ${m.done} of ${m.total}`,
    overdue: `Overdue · ${m.done} of ${m.total}`,
    passed: 'Passed',
  }[s];
  return (
    <span className={PILLS[s]}>
      {s === 'passed' ? <CheckIcon size={11} /> : null}
      {words}
    </span>
  );
}

/** The row's line under the name: the reader's state in words and colour (or the space's, to an organisation), then
 *  when it is due. */
function RowLine({ c, now, organisation }: { c: SpaceCourse; now: number; organisation: boolean }) {
  const s = statusOf(c, now);
  let state: ReactNode;
  if (organisation && c.counts) {
    state = c.counts.overdue ? (
      <span className="font-semibold text-amber-700 dark:text-amber-300">
        {c.counts.overdue} overdue
      </span>
    ) : (
      <span className={MUTED}>
        {c.counts.passed} of {c.counts.assigned} passed
      </span>
    );
  } else if (!s) state = <span className={MUTED}>Not assigned to you</span>;
  else
    state = {
      none: <span className={MUTED}>Not started</span>,
      started: (
        <span className="font-semibold text-brand-700 dark:text-brand-300">
          {c.mine!.done} of {c.mine!.total} pages
        </span>
      ),
      overdue: <span className="font-semibold text-amber-700 dark:text-amber-300">Overdue</span>,
      passed: (
        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckIcon size={11} />
          Passed
        </span>
      ),
    }[s];
  const due =
    c.dueAt === undefined
      ? 'no due date'
      : c.dueAt < now && s !== 'passed'
        ? `was due ${shortDate(c.dueAt, now)}`
        : `due ${shortDate(c.dueAt, now)}`;
  return (
    <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[12px]">
      {state}
      <span className={`truncate ${MUTED}`}>· {due}</span>
    </span>
  );
}

function Tile({ c, size = 38 }: { c: SpaceCourse; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-slate-700 ${courseTintOf(c.course).tile}`}
    >
      <GraduationCapIcon size={Math.round(size * 0.48)} />
    </span>
  );
}

// ---------- The tab ----------

// The pane's @3xl (48rem): narrower, the list and the course are two screens.
const NARROW_PX = 768;

export function SpaceCoursesTab({
  state,
  organisation,
}: {
  state: SpaceCoursesState;
  /** An organisation's tab: its courses' progress team by team, no rows of the reader's own. */
  organisation: boolean;
}) {
  const { data, error, retry } = state;
  if (!data) return error ? <Unread onRetry={retry} /> : <CoursesSkeleton />;
  return <Loaded data={data} organisation={organisation} />;
}

function Loaded({ data, organisation }: { data: SpaceCourses; organisation: boolean }) {
  // Due and overdue are judged against the time the courses were read.
  const [now] = useState(() => Date.now());
  const [find, setFind] = useState('');
  // The course chosen; on a wide pane the first shows until one is.
  const [picked, setPicked] = useState<string | null>(null);
  const shownCourses = useMemo(() => {
    const q = find.trim().toLowerCase();
    return q
      ? data.courses.filter(
          (c) => c.title.toLowerCase().includes(q) || c.item.title.toLowerCase().includes(q),
        )
      : data.courses;
  }, [data.courses, find]);
  const groups = useMemo((): [string, SpaceCourse[]][] => {
    if (organisation) return [['Asked of the Organisation', shownCourses]];
    const toDo = shownCourses.filter((c) => c.mine && c.mine.passedAt === undefined);
    const passed = shownCourses.filter((c) => c.mine && c.mine.passedAt !== undefined);
    const others = shownCourses.filter((c) => !c.mine);
    return [
      ['To Do', toDo],
      ['Passed', passed],
      ['Not Assigned to You', others],
    ];
  }, [shownCourses, organisation]);
  const order = groups.flatMap(([, g]) => g);
  const open = order.find((c) => keyOf(c) === picked) ?? order[0] ?? null;
  const openKey = open ? keyOf(open) : null;
  const rows = useRef<Map<string, HTMLButtonElement>>(new Map());
  // Whether the pane is narrow (the list and the course two screens, as the container queries draw it), for what
  // assistive technology hears: no course is open there until one is picked.
  const root = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setNarrow((entry?.contentRect.width ?? 0) < NARROW_PX),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const listId = useId();

  // Arrow keys walk the list, as a mail client's does; the course opens as the row is reached.
  const step = (from: string, by: number) => {
    const at = order.findIndex((c) => keyOf(c) === from);
    const next = order[Math.max(0, Math.min(order.length - 1, at + by))];
    if (!next) return;
    setPicked(keyOf(next));
    rows.current.get(keyOf(next))?.focus();
  };

  return (
    <div ref={root} className="flex items-start gap-5 @5xl:gap-6" data-space-courses="">
      <nav
        aria-label="Courses"
        className={`flex w-full shrink-0 flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] @3xl:w-[17.5rem] @5xl:w-[21rem] dark:border-slate-700 dark:bg-slate-800 ${
          picked ? '@max-[48rem]:hidden max-sm:hidden' : ''
        }`}
      >
        {data.courses.length > 4 ? (
          <div className="px-1 pb-1.5 pt-1">
            <FindField value={find} onChange={setFind} label="Find a course" />
          </div>
        ) : null}
        {order.length === 0 ? (
          <p className={`m-0 px-3 py-6 text-center text-[13px] ${MUTED}`}>
            No course matches “{find.trim()}”.
          </p>
        ) : null}
        {groups
          .filter(([, g]) => g.length > 0)
          .map(([label, g]) => (
            <section key={label} aria-labelledby={`${listId}-${label}`} className="flex flex-col">
              <h3
                id={`${listId}-${label}`}
                className="m-0 flex items-center gap-1.5 px-3 pb-1 pt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-slate-500 dark:text-slate-400"
              >
                {label}
                <span className="font-medium normal-case tracking-normal tabular-nums">
                  {g.length}
                </span>
              </h3>
              <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {g.map((c) => {
                  const k = keyOf(c);
                  const on = k === openKey;
                  const pct = c.counts ? share(c.counts) : null;
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        ref={(el) => {
                          if (el) rows.current.set(k, el);
                          else rows.current.delete(k);
                        }}
                        aria-current={on && (picked || !narrow) ? 'true' : undefined}
                        onClick={() => setPicked(k)}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                            e.preventDefault();
                            step(k, e.key === 'ArrowDown' ? 1 : -1);
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-micro motion-reduce:transition-none ${FOCUS_RING} ${
                          on && picked
                            ? 'bg-brand-50 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-500/40'
                            : on
                              ? // The first course, shown beside the list on a wide pane; on a narrow one nothing is open yet.
                                'hover:bg-slate-50 @3xl:bg-brand-50 @3xl:ring-1 @3xl:ring-inset @3xl:ring-brand-200 dark:hover:bg-slate-700/50 @3xl:dark:bg-brand-500/10 @3xl:dark:ring-brand-500/40'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                        }`}
                      >
                        <Tile c={c} />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="truncate text-[14px] font-semibold text-slate-900 dark:text-slate-50">
                            {c.title}
                          </span>
                          <RowLine c={c} now={now} organisation={organisation} />
                        </span>
                        {pct !== null ? (
                          <Tooltip label={`${pct}% passed`}>
                            <span className="text-[12.5px] font-bold tabular-nums text-slate-800 dark:text-slate-100">
                              {pct}%
                            </span>
                          </Tooltip>
                        ) : null}
                        <ChevronRightIcon size={16} className={`@3xl:hidden ${MUTED}`} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
      </nav>
      {open ? (
        <div className={`min-w-0 flex-1 ${picked ? '' : '@max-[48rem]:hidden max-sm:hidden'}`}>
          <button
            type="button"
            onClick={() => {
              const back = picked;
              setPicked(null);
              requestAnimationFrame(() => back && rows.current.get(back)?.focus());
            }}
            className={`mb-3 inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg pr-2 text-sm font-semibold text-slate-700 @3xl:hidden dark:text-slate-200 ${FOCUS_RING}`}
          >
            <ChevronLeftIcon size={18} />
            All Courses
          </button>
          <CoursePane
            key={openKey}
            c={open}
            now={now}
            organisation={organisation}
            spaceName={data.name}
          />
        </div>
      ) : null}
    </div>
  );
}

// ---------- The open course ----------

const PRIMARY =
  'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-micro hover:bg-brand-800 motion-reduce:transition-none dark:bg-brand-600 dark:hover:bg-brand-500 @max-[28rem]:min-h-11 @max-[28rem]:w-full max-sm:min-h-11 max-sm:w-full';
const SECONDARY =
  'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 shadow-sm transition-colors duration-micro hover:bg-slate-50 motion-reduce:transition-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700';
const CAP =
  'text-[11.5px] font-semibold uppercase tracking-[0.04em] text-slate-500 dark:text-slate-400';

function CoursePane({
  c,
  now,
  organisation,
  spaceName,
}: {
  c: SpaceCourse;
  now: number;
  organisation: boolean;
  spaceName: string;
}) {
  const { Link, itemHref, onWorkspace } = useExplorer();
  const tint = courseTintOf(c.course);
  const at = itemHref({
    id: c.item.id,
    app: c.item.app,
    kind: APP_KINDS[c.item.app],
    sharedVia: null,
  });
  const href = withQuery(at, { view: 'courses', course: c.course });
  const resultsHref = withQuery(at, { view: 'courses', course: c.course, panel: 'results' });
  const s = statusOf(c, now);
  // Start before the first page is done, Continue after, Look Back once passed; Open for an admin's course not theirs.
  const verb = !s
    ? 'Open'
    : s === 'passed'
      ? 'Look Back'
      : (c.mine?.done ?? 0) > 0
        ? 'Continue'
        : 'Start';
  const VerbIcon = !s ? EyeIcon : s === 'passed' ? BookIcon : PlayIcon;
  const headingId = useId();
  const overdue = c.dueAt !== undefined && c.dueAt < now && s !== 'passed';

  const facts: [string, ReactNode][] = [
    [
      'Knowledgebase',
      <span key="kb" className="inline-flex min-w-0 items-center gap-1.5">
        <KnowledgeMark />
        <span className="truncate">{c.item.title}</span>
      </span>,
    ],
    ['Pages', c.steps],
    [
      'Due',
      c.dueAt === undefined ? (
        'No due date'
      ) : overdue ? (
        <span className="text-amber-700 dark:text-amber-300">
          {shortDate(c.dueAt, now)}, overdue
        </span>
      ) : (
        shortDate(c.dueAt, now)
      ),
    ],
    ['For', audienceWords(c, spaceName)],
  ];

  return (
    <article
      aria-labelledby={headingId}
      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] motion-safe:animate-[space-course-in_200ms_ease-out] dark:border-slate-700 dark:bg-slate-800"
    >
      <style>{`@keyframes space-course-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}`}</style>
      <Cover c={c} />
      <span
        aria-hidden
        className={`absolute left-5 top-[5.25rem] inline-flex size-[3.25rem] items-center justify-center rounded-[14px] border border-slate-200 bg-white shadow-[0_2px_6px_rgba(15,23,42,0.08)] @md:left-6 @md:top-[5.5rem] dark:border-slate-600 dark:bg-slate-800 ${tint.ink}`}
      >
        <GraduationCapIcon size={26} />
      </span>
      <div className="flex flex-col gap-5 px-4 pb-5 pt-10 @md:px-6 @md:pb-6 @md:pt-11">
        <div className="flex flex-col gap-1.5">
          {c.audience === 'organisation' && !organisation ? (
            <span className={`${PILLS.theirs} self-start`}>
              <OrganisationIcon size={11} />
              The Organisation
            </span>
          ) : null}
          <h2
            id={headingId}
            className="m-0 text-[21px] font-bold tracking-[-0.015em] text-slate-900 @md:text-2xl dark:text-white"
          >
            {c.title}
          </h2>
          {c.description ? (
            <p className="m-0 max-w-[40rem] text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              {c.description}
            </p>
          ) : null}
        </div>

        <dl className="m-0 grid grid-cols-2 gap-3 @5xl:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                {k}
              </dt>
              <dd className="m-0 min-w-0 text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                {v}
              </dd>
            </div>
          ))}
        </dl>

        {!organisation && c.mine ? <Steps c={c} now={now} /> : null}

        {!organisation ? (
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={href}
              className={`${PRIMARY} ${FOCUS_RING}`}
              onClick={() => onWorkspace?.('Courses.Opened')}
            >
              <VerbIcon />
              {verb}
            </Link>
            <span
              className={`inline-flex items-center gap-1.5 text-[12.5px] @max-[28rem]:hidden max-sm:hidden ${MUTED}`}
            >
              <ExternalIcon />
              Opens the course in {c.item.title}
            </span>
          </div>
        ) : null}

        {c.counts ? (
          <Progress
            counts={c.counts}
            label={organisation ? 'The Organisation' : spaceName || 'This Team'}
            resultsHref={resultsHref}
          />
        ) : null}
        {organisation && c.teams && c.teams.length > 0 ? <ByTeam teams={c.teams} /> : null}
      </div>
    </article>
  );
}

/** The cover: the course's tint, a dot field and a dashed arc, in the hero art's language. */
function Cover({ c }: { c: SpaceCourse }) {
  const tint = courseTintOf(c.course);
  const id = useId();
  return (
    <div
      aria-hidden
      className={`relative h-[6.75rem] overflow-hidden @md:h-[7.25rem] ${tint.cover}`}
    >
      <svg className={`absolute inset-0 size-full ${tint.mid}`} preserveAspectRatio="none">
        <defs>
          <pattern id={`${id}-dots`} width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.3" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}-dots)`} />
      </svg>
      <svg
        className={`absolute -right-6 -top-10 h-56 w-56 opacity-60 ${tint.ink}`}
        viewBox="0 0 200 200"
        fill="none"
      >
        <circle
          cx="100"
          cy="100"
          r="70"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="5 6"
        />
        <circle
          cx="100"
          cy="100"
          r="44"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="3 6"
        />
      </svg>
    </div>
  );
}

// liveknowledge's open book, in its lime.
const KnowledgeBookIcon = lucide(
  <>
    <path d="M12 7v14" />
    <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
  </>,
  14,
);

function KnowledgeMark() {
  return (
    <span aria-hidden className="flex shrink-0 text-lime-600 dark:text-lime-400">
      <KnowledgeBookIcon />
    </span>
  );
}

/** The reader's pages as a row of steps, the next one named. */
function Steps({ c, now }: { c: SpaceCourse; now: number }) {
  const m = c.mine!;
  const s = statusOf(c, now)!;
  const total = Math.max(1, m.total);
  const steps = Array.from({ length: total }, (_, i) => i);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className={CAP}>Your Progress</span>
        <StatePill c={c} now={now} />
      </div>
      <ol
        aria-label={`${m.done} of ${m.total} pages done`}
        className="m-0 grid list-none gap-1.5 p-0"
        style={{ gridTemplateColumns: `repeat(${Math.min(total, 12)}, minmax(0, 1fr))` }}
      >
        {steps.map((i) => {
          const done = i < m.done;
          const next = i === m.done && s !== 'passed';
          return (
            <li key={i} className="flex min-w-0 flex-col gap-1">
              <span
                className={`h-2 rounded-full ${
                  done
                    ? s === 'passed'
                      ? 'bg-emerald-500'
                      : 'bg-brand-600 dark:bg-brand-400'
                    : next
                      ? 'bg-brand-200 dark:bg-brand-500/40'
                      : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
              {total <= 8 ? (
                <span
                  className={`truncate text-[11px] ${
                    next
                      ? 'font-semibold text-slate-800 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {next ? 'Next: ' : ''}Page {i + 1}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const SEGMENTS = [
  ['passed', 'Passed', 'bg-emerald-500', 'stroke-emerald-500'],
  ['inProgress', 'In Progress', 'bg-sky-500', 'stroke-sky-500'],
  ['overdue', 'Overdue', 'bg-amber-500', 'stroke-amber-500'],
  [
    'notStarted',
    'Not Started',
    'bg-slate-300 dark:bg-slate-600',
    'stroke-slate-300 dark:stroke-slate-600',
  ],
] as const;

/** The space's progress on the course: a ring and four figures, with Results. */
function Progress({
  counts,
  label,
  resultsHref,
}: {
  counts: SpaceCourseCounts;
  label: string;
  resultsHref: string;
}) {
  const { Link, onWorkspace } = useExplorer();
  return (
    <section
      aria-label={`${label}’s progress`}
      className="flex flex-col gap-3 border-t border-slate-200 pt-5 dark:border-slate-700"
    >
      <div className="flex items-center justify-between gap-3">
        <span className={CAP}>{label}</span>
        <Link
          href={resultsHref}
          className={`${SECONDARY} ${FOCUS_RING}`}
          onClick={() => onWorkspace?.('Courses.Results')}
        >
          <ChartIcon />
          Results
        </Link>
      </div>
      <div className="flex flex-col gap-4 @md:flex-row @md:items-center @md:gap-5">
        <Ring counts={counts} />
        <div className="grid flex-1 grid-cols-2 gap-2">
          {SEGMENTS.map(([k, words, dot]) => {
            const n = counts[k];
            return (
              <div
                key={k}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/40"
              >
                <i aria-hidden className={`size-2.5 shrink-0 rounded-[3px] ${dot}`} />
                <span
                  className={`text-xl font-bold tabular-nums ${
                    k === 'overdue' && n > 0
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {n}
                </span>
                <span className={`text-[12.5px] ${MUTED}`}>{words.toLowerCase()}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Ring({ counts, size = 116 }: { counts: SpaceCourseCounts; size?: number }) {
  const sw = 13;
  const r = (size - sw) / 2;
  const len = 2 * Math.PI * r;
  const total = Math.max(1, counts.assigned);
  const pct = share(counts);
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${pct}% passed: ${counts.passed} passed, ${counts.inProgress} in progress, ${counts.overdue} overdue, ${counts.notStarted} not started, of ${counts.assigned}`}
      className="shrink-0 self-center"
    >
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={sw}
          className="stroke-slate-100 dark:stroke-slate-700"
        />
        {SEGMENTS.slice(0, 3).map(([k, , , stroke], i) => {
          const part = (counts[k] / total) * len;
          // Each arc starts where the ones before it end.
          const offset = SEGMENTS.slice(0, i).reduce(
            (sum, [p]) => sum + (counts[p] / total) * len,
            0,
          );
          return part > 0 ? (
            <circle
              key={k}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={sw}
              strokeDasharray={`${part} ${len - part}`}
              strokeDashoffset={-offset}
              className={stroke}
            />
          ) : null;
        })}
      </g>
      <text
        x="50%"
        y="47%"
        textAnchor="middle"
        className="fill-slate-900 text-[22px] font-bold dark:fill-white"
      >
        {pct}%
      </text>
      <text
        x="50%"
        y="64%"
        textAnchor="middle"
        className="fill-slate-500 text-[11px] dark:fill-slate-400"
      >
        passed
      </text>
    </svg>
  );
}

const TEAM_TILES = [
  'bg-sky-600',
  'bg-violet-600',
  'bg-amber-600',
  'bg-emerald-600',
  'bg-rose-600',
  'bg-teal-600',
] as const;

/** An organisation's course, team by team: each team's people, a bar, the share passed, and what is left. */
function ByTeam({ teams }: { teams: NonNullable<SpaceCourse['teams']> }) {
  const ranked = [...teams].sort((a, b) => b.overdue - a.overdue || share(a) - share(b));
  return (
    <section
      aria-label="By team"
      className="flex flex-col gap-2 border-t border-slate-200 pt-5 dark:border-slate-700"
    >
      <span className={CAP}>By Team</span>
      <ul className="m-0 flex list-none flex-col p-0">
        {ranked.map((t, i) => {
          const pct = share(t);
          const initials = t.name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0]!.toUpperCase())
            .join('');
          const left = t.overdue
            ? `${t.overdue} overdue`
            : t.notStarted
              ? `${t.notStarted} not started`
              : t.inProgress
                ? `${t.inProgress} in progress`
                : t.assigned
                  ? 'All passed'
                  : 'No one yet';
          return (
            <li
              key={t.id}
              className={`grid grid-cols-[1.75rem_minmax(0,1fr)_3rem] items-center gap-3 py-2.5 @3xl:grid-cols-[1.75rem_10rem_minmax(0,1fr)_3.5rem_7.5rem] ${
                i ? 'border-t border-slate-100 dark:border-slate-700/70' : ''
              }`}
            >
              <span
                aria-hidden
                className={`inline-flex size-7 items-center justify-center rounded-lg text-[10px] font-bold text-white ${
                  TEAM_TILES[i % TEAM_TILES.length]
                }`}
              >
                {initials}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                  {t.name}
                </span>
                <span className={`text-[12px] ${MUTED}`}>
                  {t.assigned === 1 ? '1 person' : `${t.assigned} people`}
                </span>
                <span className="mt-1.5 @3xl:hidden">
                  <Bar counts={t} />
                </span>
              </span>
              <span className="@max-[48rem]:hidden max-sm:hidden">
                <Bar counts={t} />
              </span>
              <span className="text-right text-[14px] font-bold tabular-nums text-slate-900 dark:text-white">
                {pct}%
              </span>
              <span
                className={`text-right text-[12.5px] @max-[48rem]:hidden max-sm:hidden ${
                  t.overdue ? 'font-semibold text-amber-700 dark:text-amber-300' : MUTED
                }`}
              >
                {left}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Bar({ counts }: { counts: SpaceCourseCounts }) {
  const total = Math.max(1, counts.assigned);
  return (
    <span
      role="img"
      aria-label={`${counts.passed} passed, ${counts.inProgress} in progress, ${counts.overdue} overdue, ${counts.notStarted} not started, of ${counts.assigned}`}
      className="flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"
    >
      {SEGMENTS.slice(0, 3).map(([k, , dot]) =>
        counts[k] > 0 ? (
          <span key={k} className={dot} style={{ width: `${(counts[k] / total) * 100}%` }} />
        ) : null,
      )}
    </span>
  );
}

// ---------- Loading and failure ----------

function CoursesSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading courses" className="flex items-start gap-5">
      <div className="flex w-full shrink-0 flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-2 @3xl:w-[17.5rem] @5xl:w-[21rem] dark:border-slate-700 dark:bg-slate-800">
        <span className={`mx-3 mb-1 mt-3 block h-2.5 w-16 ${SKELETON}`} />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-2.5">
            <span className={`block size-[38px] shrink-0 rounded-xl ${SKELETON}`} />
            <span className="flex flex-1 flex-col gap-1.5">
              <span className={`block h-3 w-[70%] ${SKELETON}`} />
              <span className={`block h-2.5 w-1/2 ${SKELETON}`} />
            </span>
          </div>
        ))}
      </div>
      <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white @max-[48rem]:hidden max-sm:hidden dark:border-slate-700 dark:bg-slate-800">
        <span className={`block h-[7.25rem] rounded-none ${SKELETON}`} />
        <div className="flex flex-col gap-3.5 px-6 pb-6 pt-11">
          <span className={`block h-6 w-2/5 ${SKELETON}`} />
          <span className={`block h-3 w-4/5 ${SKELETON}`} />
          <span className={`block h-3 w-3/5 ${SKELETON}`} />
          <span className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`block h-9 ${SKELETON}`} />
            ))}
          </span>
          <span className={`block h-2 w-full rounded-full ${SKELETON}`} />
          <span className={`block h-10 w-36 rounded-xl ${SKELETON}`} />
        </div>
      </div>
    </div>
  );
}

function Unread({ onRetry }: { onRetry: () => void }) {
  const { onWorkspace } = useExplorer();
  // Counted each time it shows: a failed read of the tab, and its Try Again, as Home and Inbox count theirs.
  useEffect(() => onWorkspace?.('Courses.Unread'), [onWorkspace]);
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-800"
    >
      <span
        aria-hidden
        className="inline-flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
      >
        <GraduationCapIcon size={24} />
      </span>
      <h2 className="m-0 mt-1 text-base font-bold text-slate-900 dark:text-white">
        Courses Didn’t Load
      </h2>
      <p className={`m-0 text-[13.5px] ${MUTED}`}>
        Something went wrong on our side. Nothing is lost.
      </p>
      <button
        type="button"
        onClick={() => {
          onWorkspace?.('Courses.Retry');
          onRetry();
        }}
        className={`${SECONDARY} mt-2 ${FOCUS_RING}`}
      >
        Try Again
      </button>
    </div>
  );
}
