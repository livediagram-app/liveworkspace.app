'use client';

// The open course in a space's Courses tab: its cover, what it covers, its knowledgebase, pages, due date and who it
// is for, the reader's pages as steps and one large button, then the space's progress.

import { courseTintOf } from '@liveworkspace/ui/course-tint';
import { useId, type ReactNode } from 'react';
import { APP_KINDS, type SpaceCourse } from '@liveworkspace/index-client';
import { withQuery } from '../../place';
import { FOCUS_RING, MUTED } from '../../ui/classes';
import { GraduationCapIcon, OrganisationIcon, lucide } from '../../ui/icons';
import { useExplorer } from '../context';
import { audienceWords, CAP, PILLS, shortDate, StatePill, statusOf } from './course-bits';
import { ByTeam, Progress } from './CourseProgress';

const PlayIcon = lucide(<path d="M6 4v16l14-8z" />, 14);
const BookIcon = lucide(
  <path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />,
  14,
);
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

// ---------- The open course ----------

const PRIMARY =
  'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-micro hover:bg-brand-800 motion-reduce:transition-none dark:bg-brand-600 dark:hover:bg-brand-500 @max-[28rem]:min-h-11 @max-[28rem]:w-full max-sm:min-h-11 max-sm:w-full';

export function CoursePane({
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
