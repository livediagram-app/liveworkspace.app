'use client';

import { courseTintOf, type CourseTint } from '@liveworkspace/ui/course-tint';
import { useState, type ReactNode } from 'react';
import { Button, CountBadge, lucideGlyph } from '@liveknowledge/ui';
import type { CourseSummary } from '@liveknowledge/api-schema';
import {
  lucideBookOpen,
  lucideChartColumn,
  lucideCopy,
  lucideEye,
  lucideEllipsis,
  lucideEyeOff,
  lucideFileText,
  lucideLink,
  lucidePlay,
  lucideSend,
  lucideTrash2,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import {
  MenuActionRow,
  MenuGroupSeparator,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { CourseIcon, EditIcon } from './course-icons';
import { ProgressBar, StatusPill, dayText, statusOf } from './course-parts';
import { DueIcon, Legend, isOverdue, type CourseListActions } from './course-list-parts';

const MoreIcon = lucideGlyph(lucideEllipsis, 16);
const PlayIcon = lucideGlyph(lucidePlay, 14);
const LookBackIcon = lucideGlyph(lucideBookOpen, 14);
const SendIcon = lucideGlyph(lucideSend, 14);
const PagesIcon = lucideGlyph(lucideFileText, 13);
const AudienceIcon = lucideGlyph(lucideUsers, 13);
const MenuResultsIcon = lucideGlyph(lucideChartColumn, 16);
const MenuLearnersIcon = lucideGlyph(lucideUsers, 16);
const MenuLinkIcon = lucideGlyph(lucideLink, 16);
const MenuDraftIcon = lucideGlyph(lucideEyeOff, 16);
const MenuOpenIcon = lucideGlyph(lucideSend, 16);
const MenuDeleteIcon = lucideGlyph(lucideTrash2, 16);
const MenuDuplicateIcon = lucideGlyph(lucideCopy, 16);
const MenuPreviewIcon = lucideGlyph(lucideEye, 16);

// As Learners names them, so a course reads the same on its card, in its panel and on a team's Courses tab.
const AUDIENCE_TEXT: Record<CourseSummary['audience'], string> = {
  everyone: 'Everyone in the Team',
  people: 'Chosen People',
  organisation: 'The Whole Organisation',
};
// Whose progress the card's second bar is.
const GROUP_TEXT: Record<CourseSummary['audience'], string> = {
  everyone: 'Team',
  people: 'Learners',
  organisation: 'Organisation',
};

export function Shelf({
  title,
  note,
  courses,
  builds,
  actions,
  now,
}: {
  title: string;
  note?: string;
  courses: CourseSummary[];
  builds: boolean;
  actions: CourseListActions;
  now: number;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
        <CountBadge count={courses.length} tone="brand" />
        {note ? (
          <span className="ml-auto text-[12px] text-slate-500 dark:text-slate-400">{note}</span>
        ) : null}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {courses.map((c) => (
          <CourseCard key={c.id} course={c} builds={builds} actions={actions} now={now} />
        ))}
      </div>
    </section>
  );
}

// ---- A card ----

const CAP = 'text-[11.5px] font-semibold tracking-wide text-slate-500 dark:text-slate-400';

function CourseCard({
  course,
  builds,
  actions,
  now,
}: {
  course: CourseSummary;
  builds: boolean;
  actions: CourseListActions;
  now: number;
}) {
  const tint = courseTintOf(course.id);
  const draft = course.state === 'draft';
  const { mine, counts } = course;
  // The ⋯ button the menu hangs from, kept while it is open.
  const [menu, setMenu] = useState<HTMLButtonElement | null>(null);
  const verb = mine.passed ? 'Look Back' : mine.started ? 'Continue' : 'Start';
  const overdue = isOverdue(course, now);
  const going = Math.max(0, counts.started - counts.passed);
  const notStarted = Math.max(0, counts.assigned - counts.started);
  const of = Math.max(counts.assigned, counts.started, 1);
  const title = course.title || 'Untitled Course';
  const run = (fn: () => void) => () => {
    setMenu(null);
    fn();
  };

  return (
    <article
      aria-label={title}
      className="relative flex flex-col rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] motion-safe:transition-[border-color,box-shadow] motion-safe:duration-150 hover:border-slate-300 hover:shadow-[0_12px_32px_-12px_rgba(15,23,42,0.2)] dark:border-slate-700/70 dark:bg-slate-900 dark:shadow-none dark:hover:border-slate-600 dark:hover:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.6)]"
    >
      <div className="relative h-[92px] overflow-hidden rounded-t-2xl">
        <Cover tint={tint} />
        <div className="absolute inset-x-3 top-2.5 flex items-center gap-1.5">
          {builds ? <StatusPill status={draft ? 'draft' : 'open'} /> : null}
          {course.audience === 'organisation' ? (
            <span className="rounded-full bg-white/85 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700 dark:bg-slate-900/80 dark:text-slate-200">
              <span className="text-optical-centre">Organisation</span>
            </span>
          ) : null}
          <span className="flex-1" />
          <button
            type="button"
            aria-label={`More for ${title}`}
            aria-haspopup="menu"
            aria-expanded={menu !== null}
            onClick={(e) => {
              const button = e.currentTarget;
              setMenu((m) => (m ? null : button));
            }}
            className={`flex size-8 items-center justify-center rounded-lg border bg-white/90 text-slate-600 motion-safe:transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:bg-slate-900/85 dark:text-slate-300 dark:hover:text-white ${
              menu
                ? 'border-brand-500 dark:border-brand-400'
                : 'border-slate-200/80 dark:border-slate-700/80'
            }`}
          >
            <MoreIcon />
          </button>
        </div>
      </div>
      <span
        aria-hidden
        className={`absolute top-[66px] left-4 flex size-11 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 ${tint.ink}`}
      >
        <CourseIcon />
      </span>
      <div className="flex flex-1 flex-col gap-3 px-4 pt-7 pb-4">
        <div className="flex flex-col gap-1.5">
          <h3 className="text-[16px] leading-snug font-bold text-slate-900 dark:text-slate-50">
            {title}
          </h3>
          {course.description ? (
            <p className="line-clamp-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
              {course.description}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <PagesIcon />
            {course.steps} {course.steps === 1 ? 'page' : 'pages'}
          </span>
          {builds ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <AudienceIcon />
              {AUDIENCE_TEXT[course.audience]}
            </span>
          ) : null}
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap ${overdue ? 'font-semibold text-amber-700 dark:text-amber-300' : ''}`}
          >
            <DueIcon />
            {course.dueAt
              ? `${overdue ? 'Was due' : 'Due'} ${dayText(course.dueAt)}`
              : 'No due date'}
          </span>
        </div>
        {draft ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            {course.byAgent
              ? 'Made by an agent: check it before opening.'
              : 'Only Editors see a Draft. Open it to learners when it’s ready.'}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className={CAP}>{builds ? 'You' : 'Your Progress'}</span>
              <StatusPill status={statusOf(course)} />
            </div>
            <div className="flex items-center gap-2.5">
              <ProgressBar done={mine.done} total={mine.total} passed={!!mine.passed} />
              <span className="text-[12px] whitespace-nowrap tabular-nums text-slate-500 dark:text-slate-400">
                {mine.done} of {mine.total} pages
              </span>
            </div>
          </div>
        )}
        {builds && !draft ? (
          <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-700/70">
            <div className="flex items-center justify-between">
              <span className={CAP}>{GROUP_TEXT[course.audience]}</span>
              <span className="text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
                {counts.passed} of {counts.assigned} passed
              </span>
            </div>
            <span
              role="img"
              aria-label={`${counts.passed} passed, ${going} in progress, ${notStarted} not started`}
              className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
            >
              <span
                className="h-full bg-brand-600 dark:bg-brand-400"
                style={{ width: `${(counts.passed / of) * 100}%` }}
              />
              <span
                className="h-full bg-brand-300 dark:bg-brand-400/45"
                style={{ width: `${(going / of) * 100}%` }}
              />
            </span>
            <span className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] tabular-nums text-slate-600 dark:text-slate-300">
              <Legend className="bg-brand-600 dark:bg-brand-400">{counts.passed} passed</Legend>
              <Legend className="bg-brand-300 dark:bg-brand-400/45">{going} in progress</Legend>
              <Legend className="bg-slate-300 dark:bg-slate-600">{notStarted} not started</Legend>
            </span>
          </div>
        ) : null}
        <div className="mt-auto flex gap-2 pt-1">
          {draft ? (
            <>
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                aria-label={`Edit ${title}`}
                onClick={() => actions.onEdit(course.id)}
              >
                <EditIcon />
                <span>Edit</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => actions.onSetState(course, 'open')}
              >
                <SendIcon />
                <span>Open to Learners</span>
              </Button>
            </>
          ) : (
            <>
              <Button
                variant={mine.passed ? 'secondary' : 'primary'}
                size="sm"
                className="flex-1"
                aria-label={`${verb} ${title}`}
                onClick={() => actions.onStudy(course.id)}
              >
                {mine.passed ? <LookBackIcon /> : <PlayIcon />}
                <span>{verb}</span>
              </Button>
              {builds ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  aria-label={`Edit ${title}`}
                  onClick={() => actions.onEdit(course.id)}
                >
                  <EditIcon />
                  <span>Edit</span>
                </Button>
              ) : null}
            </>
          )}
        </div>
      </div>
      {menu ? (
        <PortalMenu
          anchor={menu}
          placement="below"
          onClose={() => setMenu(null)}
          landmark={`${title} actions`}
        >
          {builds && !draft ? (
            <>
              <MenuActionRow
                plain
                icon={<MenuResultsIcon />}
                label="Results"
                onClick={run(() => actions.onEdit(course.id, 'results'))}
              />
              <MenuActionRow
                plain
                icon={<MenuLearnersIcon />}
                label="Learners"
                onClick={run(() => actions.onEdit(course.id, 'learners'))}
              />
            </>
          ) : null}
          <MenuActionRow
            plain
            icon={<MenuLinkIcon />}
            label="Copy Link"
            onClick={run(() => actions.onCopyLink(course))}
          />
          {builds ? (
            <>
              <MenuActionRow
                plain
                icon={draft ? <MenuOpenIcon /> : <MenuDraftIcon />}
                label={draft ? 'Open to Learners' : 'Move to Draft'}
                onClick={run(() => actions.onSetState(course, draft ? 'open' : 'draft'))}
              />
              <MenuActionRow
                plain
                icon={<MenuDuplicateIcon />}
                label="Duplicate"
                onClick={run(() => actions.onDuplicate(course))}
              />
              <MenuActionRow
                plain
                icon={<MenuPreviewIcon />}
                label="Preview as a Learner"
                onClick={run(() => actions.onPreview(course.id))}
              />
              <MenuGroupSeparator />
              <MenuActionRow
                plain
                icon={<MenuDeleteIcon />}
                label="Delete…"
                onClick={run(() => actions.onDelete(course))}
              />
            </>
          ) : null}
        </PortalMenu>
      ) : null}
    </article>
  );
}

/** A course's cover: its tint, a field of dots, a dashed arc and a page with a tick, as the hero art draws. */
function Cover({ tint }: { tint: CourseTint }) {
  const dots: ReactNode[] = [];
  for (let x = 0; x < 11; x++)
    for (let y = 0; y < 5; y++)
      dots.push(
        <circle
          key={`${x}-${y}`}
          cx={128 + x * 13}
          cy={12 + y * 14}
          r={1.5}
          opacity={0.25 + x * 0.07}
        />,
      );
  return (
    <svg
      viewBox="0 0 320 96"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      className={`absolute inset-0 size-full ${tint.wash}`}
    >
      <g className={tint.mid} fill="currentColor">
        {dots}
      </g>
      <g transform="translate(-48 0)">
        <g className={tint.mid} fill="none" stroke="currentColor">
          <circle cx={292} cy={104} r={70} strokeWidth={1.25} strokeDasharray="3 4" />
          <rect
            x={210}
            y={26}
            width={52}
            height={66}
            rx={7}
            transform="rotate(-7 240 60)"
            className="fill-white dark:fill-slate-900"
          />
          <rect
            x={232}
            y={20}
            width={56}
            height={72}
            rx={8}
            className="fill-white dark:fill-slate-900"
          />
        </g>
        <g className={tint.mid} fill="currentColor">
          <rect x={242} y={44} width={36} height={4} rx={2} />
          <rect x={242} y={53} width={28} height={4} rx={2} />
          <rect x={256} y={68} width={22} height={4} rx={2} />
        </g>
        <g className={tint.ink} fill="currentColor">
          <rect x={242} y={32} width={30} height={5} rx={2.5} opacity={0.7} />
          <circle cx={247} cy={70} r={5} />
        </g>
        <path
          d="m244.6 70 1.6 1.6 3.2-3.2"
          className="stroke-white dark:stroke-slate-900"
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
