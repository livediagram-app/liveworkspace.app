'use client';

// The Courses view's overview (docs/specs/030-knowledgebase/courses.md "The overview"; owner's pick, Option 1 "Shelf
// and Guide" of "Courses Overview: Design Options"): a shelf of course cards beside a guide. Each card wears a cover in
// one of six tints, says my progress and, for an Editor, the team's, and carries its two actions as real buttons (Start,
// Continue or Look Back, and Edit), everything else in its ⋯ menu. Chips and a search narrow the shelf. On wide
// screens a sidebar puts the numbers at a glance over an illustrated How Courses Work; narrower, the guide runs as a
// strip above the shelf. No Study | Build switch: Study and Edit are on every card.
import { useNow } from '@liveworkspace/workbench/hooks/ui/useNow';
import { courseTintOf, type CourseTint } from '@liveworkspace/ui/course-tint';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button, CountBadge, lucideGlyph } from '@liveknowledge/ui';
import { CourseProblem, type CourseProblemKind } from './CourseProblem';
import type { CourseSummary, CoursesResponse } from '@liveknowledge/api-schema';
import {
  lucideBookOpen,
  lucideCalendar,
  lucideChartColumn,
  lucideCopy,
  lucideEye,
  lucideEllipsis,
  lucideEyeOff,
  lucideFileText,
  lucideLink,
  lucidePencil,
  lucidePlay,
  lucideSearch,
  lucideSend,
  lucideTrash2,
  lucideTriangleAlert,
  lucideUsers,
  lucideX,
} from '@liveworkspace/icons/lucide';
import {
  MenuActionRow,
  MenuGroupSeparator,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { AddIcon, CourseIcon, EditIcon } from './course-icons';
import { ProgressBar, StatusPill, dayText, statusOf } from './course-parts';
import {
  GUIDE_VARS,
  JourneyArt,
  LearnersArt,
  PagesArt,
  PassArt,
  QuestionsArt,
  ReadArt,
  ResultsArt,
} from './CourseGuideArt';

const MoreIcon = lucideGlyph(lucideEllipsis, 16);
const PlayIcon = lucideGlyph(lucidePlay, 14);
const LookBackIcon = lucideGlyph(lucideBookOpen, 14);
const SendIcon = lucideGlyph(lucideSend, 14);
const SearchIcon = lucideGlyph(lucideSearch, 15);
const ClearIcon = lucideGlyph(lucideX, 14);
const PagesIcon = lucideGlyph(lucideFileText, 13);
const AudienceIcon = lucideGlyph(lucideUsers, 13);
const DueIcon = lucideGlyph(lucideCalendar, 13);
const OverdueIcon = lucideGlyph(lucideTriangleAlert, 14);
const MenuResultsIcon = lucideGlyph(lucideChartColumn, 16);
const MenuLearnersIcon = lucideGlyph(lucideUsers, 16);
const MenuLinkIcon = lucideGlyph(lucideLink, 16);
const MenuDraftIcon = lucideGlyph(lucideEyeOff, 16);
const MenuOpenIcon = lucideGlyph(lucideSend, 16);
const MenuDeleteIcon = lucideGlyph(lucideTrash2, 16);
const MenuDuplicateIcon = lucideGlyph(lucideCopy, 16);
const MenuPreviewIcon = lucideGlyph(lucideEye, 16);
const GuideIcon = lucideGlyph(lucideBookOpen, 16);
const GlanceOpenIcon = lucideGlyph(lucideSend, 14);
const GlanceDraftIcon = lucideGlyph(lucidePencil, 14);

type ListState =
  | { status: 'loading' }
  | { status: 'ready'; data: CoursesResponse }
  | { status: 'failed'; kind: CourseProblemKind };

export type CoursePanel = 'learners' | 'results';

export type CourseListActions = {
  onStudy: (id: string) => void;
  onEdit: (id: string, panel?: CoursePanel) => void;
  onCreate: () => void;
  onRetry: () => void;
  /** Open to Learners or back to Draft, from a card. */
  onSetState: (course: CourseSummary, state: 'open' | 'draft') => void;
  /** Asks first (the caller's confirm), then deletes. */
  onDelete: (course: CourseSummary) => void;
  onCopyLink: (course: CourseSummary) => void;
  /** A Draft copy, opened in Build. */
  onDuplicate: (course: CourseSummary) => void;
  /** Study as a learner sees it, nothing kept. */
  onPreview: (id: string) => void;
};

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

// A Draft is nobody's to take yet, so it is never assigned to me.
const isMine = (c: CourseSummary) => c.state === 'open' && (c.mine.assigned || !!c.mine.started);
const isOverdue = (c: CourseSummary, now: number) =>
  c.state === 'open' && !!c.dueAt && c.dueAt < now && !c.mine.passed && isMine(c);

// ---- The guide's Hide, kept in this browser ----

const GUIDE_KEY = 'liveknowledge.courses.guideHidden';
const guideListeners = new Set<() => void>();
const readGuideHidden = () => {
  try {
    return localStorage.getItem(GUIDE_KEY) === '1';
  } catch {
    return false;
  }
};
function setGuideHidden(hidden: boolean) {
  try {
    if (hidden) localStorage.setItem(GUIDE_KEY, '1');
    else localStorage.removeItem(GUIDE_KEY);
  } catch {
    // A private window keeps it for this visit only.
  }
  guideListeners.forEach((l) => l());
}
function useGuideHidden() {
  return useSyncExternalStore(
    (l) => {
      guideListeners.add(l);
      return () => guideListeners.delete(l);
    },
    readGuideHidden,
    () => false,
  );
}

// ---- The view ----

type Filter = 'all' | 'mine' | 'open' | 'draft' | 'overdue' | 'todo' | 'passed';

export function CourseList({ state, actions }: { state: ListState; actions: CourseListActions }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const guideHidden = useGuideHidden();
  // A minute's grain is enough for Due and Overdue.
  const now = useNow(true, 60_000);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'failed')
    return <CourseProblem what="courses" kind={state.kind} onRetry={actions.onRetry} />;

  const { builds } = state.data;
  // A learner sees only Open courses; a Draft waits for its Editors.
  const all = builds ? state.data.courses : state.data.courses.filter((c) => c.state === 'open');
  if (all.length === 0)
    return builds ? <EmptyEditor onCreate={actions.onCreate} /> : <EmptyLearner />;

  const chips: { value: Filter; label: string; count: number }[] = builds
    ? [
        { value: 'all', label: 'All', count: all.length },
        { value: 'mine', label: 'Assigned to Me', count: all.filter(isMine).length },
        { value: 'open', label: 'Open', count: all.filter((c) => c.state === 'open').length },
        { value: 'draft', label: 'Draft', count: all.filter((c) => c.state === 'draft').length },
        { value: 'overdue', label: 'Overdue', count: all.filter((c) => isOverdue(c, now)).length },
      ]
    : [
        { value: 'all', label: 'All', count: all.length },
        { value: 'todo', label: 'To Do', count: all.filter((c) => !c.mine.passed).length },
        { value: 'passed', label: 'Passed', count: all.filter((c) => c.mine.passed).length },
        { value: 'overdue', label: 'Overdue', count: all.filter((c) => isOverdue(c, now)).length },
      ];
  const keeps: Record<Filter, (c: CourseSummary) => boolean> = {
    all: () => true,
    mine: isMine,
    open: (c) => c.state === 'open',
    draft: (c) => c.state === 'draft',
    overdue: (c) => isOverdue(c, now),
    todo: (c) => !c.mine.passed,
    passed: (c) => !!c.mine.passed,
  };
  const words = query.trim().toLowerCase();
  const shown = all.filter(
    (c) =>
      keeps[filter](c) &&
      (!words ||
        c.title.toLowerCase().includes(words) ||
        (c.description ?? '').toLowerCase().includes(words)),
  );
  const mine = shown.filter(isMine);
  const rest = shown.filter((c) => !isMine(c));
  const nearCap = builds && all.length >= state.data.max - 5;

  return (
    <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-5 pb-10 sm:px-6 xl:overflow-y-auto xl:px-7">
        {/* Narrower than the sidebar wants, the guide runs as a strip above the shelf; on a phone, below it, so the
            courses come first. */}
        {!guideHidden ? (
          <div className="max-sm:hidden xl:hidden">
            <GuideStrip builds={builds} />
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
            {chips.map((chip) => {
              const on = filter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(chip.value)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold whitespace-nowrap motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 max-sm:h-9 ${
                    on
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <span className="text-optical-centre">{chip.label}</span>
                  <CountBadge count={chip.count} tone={on ? 'neutral' : 'brand'} />
                </button>
              );
            })}
          </div>
          <span className="flex-1" />
          {guideHidden ? (
            <Button variant="ghost" size="xs" onClick={() => setGuideHidden(false)}>
              <GuideIcon />
              <span>How Courses Work</span>
            </Button>
          ) : null}
          <label className="flex h-8 w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-400 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25 sm:w-56 dark:border-slate-700 dark:bg-slate-900">
            <SearchIcon />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses"
              aria-label="Search courses"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear the search"
                onClick={() => setQuery('')}
                className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <ClearIcon />
              </button>
            ) : null}
          </label>
        </div>
        {shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-6 py-10 text-center text-[13.5px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No courses match. Try another filter{words ? ' or other words' : ''}.
          </p>
        ) : null}
        {mine.length ? (
          <Shelf
            title="Assigned to You"
            courses={mine}
            builds={builds}
            actions={actions}
            now={now}
          />
        ) : null}
        {rest.length ? (
          <Shelf
            title={
              builds
                ? mine.length
                  ? 'Everything Else'
                  : 'All Courses'
                : mine.length
                  ? 'Also Open to You'
                  : 'Open to You'
            }
            note={
              nearCap
                ? `${all.length} of ${state.data.max}, the most a knowledgebase holds`
                : undefined
            }
            courses={rest}
            builds={builds}
            actions={actions}
            now={now}
          />
        ) : null}
      </div>
      <aside
        aria-label="About courses"
        className="flex w-full flex-col gap-5 border-slate-200 bg-slate-50/70 px-4 pt-5 pb-10 max-xl:border-t sm:px-6 xl:w-[22rem] xl:flex-none xl:overflow-y-auto xl:border-l xl:px-5 dark:border-slate-800 dark:bg-slate-950/40"
      >
        {builds ? (
          <AtAGlance courses={all} now={now} filter={filter} onFilter={setFilter} />
        ) : (
          <YourLearning courses={all} now={now} />
        )}
        {!guideHidden ? (
          <div className="max-xl:hidden">
            <Guide builds={builds} />
          </div>
        ) : null}
        {!guideHidden ? (
          <div className="sm:hidden">
            <GuideStrip builds={builds} />
          </div>
        ) : null}
      </aside>
    </div>
  );
}

function Shelf({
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

function Legend({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`size-1.5 rounded-full ${className}`} />
      {children}
    </span>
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

// ---- The sidebar ----

function AtAGlance({
  courses,
  now,
  filter,
  onFilter,
}: {
  courses: CourseSummary[];
  now: number;
  filter: Filter;
  onFilter: (f: Filter) => void;
}) {
  const open = courses.filter((c) => c.state === 'open');
  const drafts = courses.length - open.length;
  const assigned = open.reduce((n, c) => n + c.counts.assigned, 0);
  const passed = open.reduce((n, c) => n + c.counts.passed, 0);
  const going = open.reduce((n, c) => n + Math.max(0, c.counts.started - c.counts.passed), 0);
  const waiting = Math.max(0, assigned - passed - going);
  // Past its due date, everyone it is for who hasn't passed.
  const overdue = open
    .filter((c) => c.dueAt && c.dueAt < now)
    .reduce((n, c) => n + Math.max(0, c.counts.assigned - c.counts.passed), 0);
  const share = assigned ? passed / assigned : 0;
  const size = 76;
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const of = Math.max(assigned, 1);
  return (
    <section
      aria-labelledby="courses-glance"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900"
    >
      <h2
        id="courses-glance"
        className="text-[14px] font-semibold text-slate-900 dark:text-slate-50"
      >
        At a Glance
      </h2>
      <div className="flex items-center gap-4">
        <span className="relative flex shrink-0 items-center justify-center">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={`${Math.round(share * 100)}% passed`}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={7}
              className="stroke-slate-100 dark:stroke-slate-800"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={7}
              // At 0% a round cap still paints a dot: no cap until there is an arc.
              strokeLinecap={share > 0 ? 'round' : 'butt'}
              strokeDasharray={`${(circ * share).toFixed(1)} ${circ.toFixed(1)}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              className="stroke-brand-600 motion-safe:transition-[stroke-dasharray] motion-safe:duration-250 dark:stroke-brand-400"
            />
          </svg>
          <span
            aria-hidden
            className="absolute text-[17px] font-bold tabular-nums text-slate-900 dark:text-slate-50"
          >
            {Math.round(share * 100)}%
          </span>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] font-bold text-slate-900 dark:text-slate-50">
            {assigned ? `${passed} of ${assigned} passed` : 'Nobody assigned yet'}
          </span>
          <span className="text-[12.5px] leading-snug text-slate-500 dark:text-slate-400">
            {assigned
              ? `Across ${open.length} open ${open.length === 1 ? 'course' : 'courses'}`
              : 'Open a course to learners to see progress here.'}
          </span>
        </span>
      </div>
      {assigned ? (
        <div className="flex flex-col gap-2">
          <span
            aria-hidden
            className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            <span
              className="h-full bg-brand-600 dark:bg-brand-400"
              style={{ width: `${(passed / of) * 100}%` }}
            />
            <span
              className="h-full bg-brand-300 dark:bg-brand-400/45"
              style={{ width: `${(going / of) * 100}%` }}
            />
          </span>
          <span className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] tabular-nums text-slate-600 dark:text-slate-300">
            <Legend className="bg-brand-600 dark:bg-brand-400">{passed} passed</Legend>
            <Legend className="bg-brand-300 dark:bg-brand-400/45">{going} in progress</Legend>
            <Legend className="bg-slate-300 dark:bg-slate-600">{waiting} not started</Legend>
          </span>
        </div>
      ) : null}
      <div className="grid grid-cols-3 gap-2">
        <GlanceTile
          icon={<GlanceOpenIcon />}
          value={open.length}
          label="Open"
          on={filter === 'open'}
          onClick={() => onFilter(filter === 'open' ? 'all' : 'open')}
        />
        <GlanceTile
          icon={<GlanceDraftIcon />}
          value={drafts}
          label={drafts === 1 ? 'Draft' : 'Drafts'}
          on={filter === 'draft'}
          onClick={() => onFilter(filter === 'draft' ? 'all' : 'draft')}
        />
        <GlanceTile
          icon={<OverdueIcon />}
          value={overdue}
          label="Overdue"
          warn={overdue > 0}
          on={filter === 'overdue'}
          onClick={() => onFilter(filter === 'overdue' ? 'all' : 'overdue')}
        />
      </div>
    </section>
  );
}

/** One of At a Glance's three counts; pressed, it filters the shelf to them (and again, back to All). */
function GlanceTile({
  icon,
  value,
  label,
  warn = false,
  on,
  onClick,
}: {
  icon: ReactNode;
  value: number;
  label: string;
  warn?: boolean;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${value} ${label}: show them`}
      onClick={onClick}
      className={`flex flex-col items-start gap-1 rounded-xl border px-2.5 py-2 text-left motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
        on
          ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15'
          : warn
            ? 'border-amber-200 bg-amber-50 hover:border-amber-300 dark:border-amber-400/25 dark:bg-amber-400/10 dark:hover:border-amber-400/45'
            : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-700/70 dark:bg-slate-800/50 dark:hover:border-slate-600'
      }`}
    >
      <span
        className={
          warn ? 'text-amber-600 dark:text-amber-300' : 'text-brand-700 dark:text-brand-300'
        }
      >
        {icon}
      </span>
      <span className="text-[18px] leading-none font-bold tabular-nums text-slate-900 dark:text-slate-50">
        {value}
      </span>
      <span className="text-[11.5px] text-slate-500 dark:text-slate-400">{label}</span>
    </button>
  );
}

function YourLearning({ courses, now }: { courses: CourseSummary[]; now: number }) {
  const passed = courses.filter((c) => c.mine.passed).length;
  const size = 64;
  const r = (size - 6) / 2;
  const circ = 2 * Math.PI * r;
  const share = courses.length ? passed / courses.length : 0;
  // What is next of mine: by due date, the undated last.
  const next = courses
    .filter((c) => !c.mine.passed && isMine(c))
    .sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity))
    .slice(0, 3);
  return (
    <section
      aria-labelledby="courses-yours"
      className="flex flex-col gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900"
    >
      <h2
        id="courses-yours"
        className="text-[14px] font-semibold text-slate-900 dark:text-slate-50"
      >
        Your Learning
      </h2>
      <div className="flex items-center gap-3.5">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${passed} of ${courses.length} courses passed`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={5}
            className="stroke-slate-100 dark:stroke-slate-800"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={`${(circ * share).toFixed(1)} ${circ.toFixed(1)}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className="stroke-brand-600 dark:stroke-brand-400"
          />
        </svg>
        <span className="flex flex-col gap-0.5">
          <span className="text-[22px] leading-tight font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {passed} of {courses.length}
          </span>
          <span className="text-[12.5px] text-slate-500 dark:text-slate-400">courses passed</span>
        </span>
      </div>
      {next.length ? (
        <ul className="flex flex-col gap-2 text-[12.5px] text-slate-700 dark:text-slate-300">
          {next.map((c) => {
            const late = isOverdue(c, now);
            return (
              <li key={c.id} className="flex items-center gap-2">
                <span className={late ? 'text-amber-600 dark:text-amber-300' : 'text-slate-400'}>
                  {late ? <OverdueIcon /> : <DueIcon />}
                </span>
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                <span
                  className={
                    late
                      ? 'font-semibold text-amber-700 dark:text-amber-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {late ? 'Overdue' : c.dueAt ? dayText(c.dueAt) : 'No date'}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

const STEPS_BUILD = [
  {
    Art: PagesArt,
    title: 'Pick Pages',
    line: 'Choose pages, in reading order.',
  },
  {
    Art: QuestionsArt,
    title: 'Add Questions',
    line: 'Write a few, or let AI draft them.',
  },
  {
    Art: LearnersArt,
    title: 'Open to Learners',
    line: 'Pick who and when it’s due.',
  },
  {
    Art: ResultsArt,
    title: 'See Results',
    line: 'See who passed and who’s stuck.',
  },
];
const STEPS_STUDY = [
  {
    Art: ReadArt,
    title: 'Read a Page',
    line: 'A few pages, one at a time.',
  },
  {
    Art: QuestionsArt,
    title: 'Answer a Few Questions',
    line: 'Wrong ones point you back to the page.',
  },
  {
    Art: PassArt,
    title: 'Pass the Course',
    line: 'Reach the pass mark to pass.',
  },
];

function GuideHead() {
  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden
        className="flex size-7 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
      >
        <GuideIcon />
      </span>
      <h2 className="flex-1 text-[14px] font-semibold text-slate-900 dark:text-slate-50">
        How Courses Work
      </h2>
      <Button variant="ghost" size="xs" onClick={() => setGuideHidden(true)}>
        Hide
      </Button>
    </div>
  );
}

function Guide({ builds }: { builds: boolean }) {
  const steps = builds ? STEPS_BUILD : STEPS_STUDY;
  return (
    <section
      aria-label="How Courses Work"
      className={`flex flex-col gap-1 rounded-2xl border border-slate-200 bg-brand-50/50 p-4 dark:border-slate-700/70 dark:bg-brand-500/[0.06] ${GUIDE_VARS}`}
    >
      <GuideHead />
      <ol className="mt-2 flex flex-col">
        {steps.map(({ Art, title, line }, i) => (
          <li
            key={title}
            className={`flex gap-3 py-2.5 ${i ? 'border-t border-dashed border-slate-300/70 dark:border-slate-700' : ''}`}
          >
            <span
              aria-hidden
              className="flex h-14 w-[72px] flex-none items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
            >
              <Art />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex items-center gap-1.5 text-[13.5px] font-bold text-slate-900 dark:text-slate-50">
                <CountBadge count={i + 1} tone="brand" />
                {title}
              </span>
              <span className="text-[12.5px] leading-snug text-slate-600 dark:text-slate-300">
                {line}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function GuideStrip({ builds }: { builds: boolean }) {
  const steps = builds ? STEPS_BUILD : STEPS_STUDY;
  return (
    <section
      aria-label="How Courses Work"
      className={`flex flex-col gap-3 rounded-2xl border border-slate-200 bg-brand-50/50 p-3.5 dark:border-slate-700/70 dark:bg-brand-500/[0.06] ${GUIDE_VARS}`}
    >
      <GuideHead />
      <ol className={`grid gap-2.5 ${builds ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
        {steps.map(({ Art, title }, i) => (
          <li
            key={title}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-1.5 pt-2 pb-2.5 text-center dark:border-slate-700 dark:bg-slate-900"
          >
            <Art />
            <span className="flex items-center gap-1 text-[12px] font-bold text-slate-900 dark:text-slate-50">
              <CountBadge count={i + 1} tone="brand" />
              {title}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ---- Empty and loading ----

function EmptyEditor({ onCreate }: { onCreate: () => void }) {
  return (
    <section
      className={`mx-auto flex max-w-2xl flex-col items-center gap-3 px-6 py-12 text-center ${GUIDE_VARS}`}
    >
      <div className="flex w-full justify-center rounded-2xl bg-brand-50/60 px-4 pt-5 pb-2 dark:bg-brand-500/[0.07]">
        <JourneyArt />
      </div>
      <h2 className="mt-2 text-[22px] font-bold text-slate-900 dark:text-slate-50">
        Make Your First Course
      </h2>
      <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
        Turn pages your team already has into something people take: read a page, answer a few
        questions, and see who has understood it.
      </p>
      <Button variant="primary" size="md" className="mt-1" onClick={onCreate}>
        <AddIcon />
        <span>New Course</span>
      </Button>
      <ol className="mt-3 flex w-full flex-wrap justify-center gap-2">
        {STEPS_BUILD.map(({ title }, i) => (
          <li
            key={title}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] font-semibold whitespace-nowrap text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          >
            <CountBadge count={i + 1} tone="brand" />
            {title}
          </li>
        ))}
      </ol>
    </section>
  );
}

function EmptyLearner() {
  return (
    <section
      className={`mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-12 text-center ${GUIDE_VARS}`}
    >
      <div className="flex w-full justify-center gap-1 rounded-2xl bg-brand-50/60 pt-4 pb-2.5 dark:bg-brand-500/[0.07]">
        <ReadArt />
        <QuestionsArt />
        <PassArt />
      </div>
      <h2 className="mt-2 text-[20px] font-bold text-slate-900 dark:text-slate-50">
        No Courses for You Yet
      </h2>
      <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
        When someone opens a course made from these pages, it shows here and in your Inbox, with its
        due date.
      </p>
    </section>
  );
}

function Loading() {
  return (
    <div
      role="status"
      aria-busy
      aria-label="Loading courses"
      className="flex flex-col gap-5 px-4 pt-5 sm:px-6 xl:px-7"
    >
      <div className="flex gap-2">
        {[64, 120, 72].map((w) => (
          <span
            key={w}
            className="h-8 animate-pulse rounded-full bg-slate-100 motion-reduce:animate-none dark:bg-slate-800/60"
            style={{ width: w }}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/70"
          >
            <span className="block h-[92px] animate-pulse bg-slate-100 motion-reduce:animate-none dark:bg-slate-800/60" />
            <div className="flex flex-col gap-2.5 px-4 pt-7 pb-4">
              <span className="h-4 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
              <span className="h-2.5 w-11/12 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
              <span className="h-2.5 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
              <span className="mt-2 h-8 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
