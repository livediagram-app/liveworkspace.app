'use client';

// The Courses view's list (docs/specs/030-knowledgebase/courses.md "Learn and Build"): a card a course. In Learn,
// mine first, each with my progress and what to do next; in Build, every course with its state and counts.
import { Button } from '@liveknowledge/ui';
import type { CourseSummary, CoursesResponse } from '@liveknowledge/api-schema';
import type { CoursesMode } from '@/lib/knowledge-ask/courses-mode';
import { AddIcon, ChevronIcon, CourseIcon, PeopleIcon } from './course-icons';
import { ProgressBar, StatusPill, dueText, statusOf } from './course-parts';

type ListState =
  { status: 'loading' } | { status: 'ready'; data: CoursesResponse } | { status: 'failed' };

export function CourseList({
  state,
  mode,
  onOpen,
  onCreate,
  onRetry,
}: {
  state: ListState;
  mode: CoursesMode;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onRetry: () => void;
}) {
  if (state.status === 'loading')
    return (
      <div
        className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-2 sm:px-6 xl:grid-cols-3"
        aria-busy
        aria-label="Loading courses"
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-44 animate-pulse rounded-2xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800/60"
          />
        ))}
      </div>
    );
  if (state.status === 'failed')
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">Courses couldn’t be loaded.</p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try Again
        </Button>
      </div>
    );
  // Learn is what people take: a Draft is still being built, so it waits in Build.
  const courses =
    mode === 'learn' ? state.data.courses.filter((c) => c.state === 'open') : state.data.courses;
  if (courses.length === 0)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">
          <CourseIcon />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
          {mode === 'build' ? 'Make the first course' : 'No courses yet'}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {mode === 'build'
            ? 'Pick pages from this knowledgebase, add a few questions to each, and see who has understood them.'
            : state.data.builds
              ? 'Courses show here once they’re open. Switch to Build to make one, or to open a Draft.'
              : 'When an Editor makes a course from these pages, it shows here.'}
        </p>
        {mode === 'build' ? (
          <Button variant="primary" size="sm" className="mt-5" onClick={onCreate}>
            <AddIcon />
            <span>New Course</span>
          </Button>
        ) : null}
      </div>
    );
  const mine = mode === 'learn' ? courses.filter((c) => c.mine.assigned || c.mine.started) : [];
  const others =
    mode === 'learn' ? courses.filter((c) => !c.mine.assigned && !c.mine.started) : courses;
  // The cap is said only when it is close, as a reason, never as a running tally.
  const nearCap = mode === 'build' && courses.length >= state.data.max - 5;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {mine.length ? (
        <Section title="Your Courses" courses={mine} mode={mode} onOpen={onOpen} />
      ) : null}
      {others.length ? (
        <Section
          title={
            mode === 'build' ? 'All Courses' : mine.length ? 'Also Open to You' : 'Open to You'
          }
          note={
            nearCap
              ? `${courses.length} of ${state.data.max}, the most a knowledgebase holds`
              : undefined
          }
          courses={others}
          mode={mode}
          onOpen={onOpen}
        />
      ) : null}
    </div>
  );
}

function Section({
  title,
  note,
  courses,
  mode,
  onOpen,
}: {
  title: string;
  note?: string;
  courses: CourseSummary[];
  mode: CoursesMode;
  onOpen: (id: string) => void;
}) {
  return (
    <section className="mb-10 last:mb-0" aria-label={title}>
      <div className="mb-3 flex items-baseline gap-2">
        <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        <span className="text-[13px] tabular-nums text-slate-500 dark:text-slate-400">
          {note ?? courses.length}
        </span>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {courses.map((course) => (
          <li key={course.id} className="flex">
            <CourseCard course={course} mode={mode} onOpen={() => onOpen(course.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const AUDIENCE_TEXT: Record<CourseSummary['audience'], string> = {
  everyone: 'Everyone in the team',
  people: 'Chosen people',
  organisation: 'The whole organisation',
};

/** A course as one press: the whole card opens it, with what pressing does said at its foot. */
function CourseCard({
  course,
  mode,
  onOpen,
}: {
  course: CourseSummary;
  mode: CoursesMode;
  onOpen: () => void;
}) {
  const { mine } = course;
  const builds = mode === 'build';
  const cta = builds ? 'Edit' : mine.passed ? 'Look Back' : mine.started ? 'Continue' : 'Start';
  const facts = [
    `${course.steps} ${course.steps === 1 ? 'page' : 'pages'}`,
    builds ? AUDIENCE_TEXT[course.audience] : undefined,
    course.dueAt ? dueText(course.dueAt) : undefined,
  ].filter(Boolean);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${cta} ${course.title}`}
      className="group flex w-full flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] motion-safe:transition-[border-color,box-shadow,transform] motion-safe:duration-150 hover:border-slate-300 hover:shadow-[0_6px_18px_-8px_rgba(15,23,42,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 active:translate-y-px dark:border-slate-700/70 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:shadow-[0_6px_18px_-8px_rgba(0,0,0,0.6)]"
    >
      <span className="flex w-full items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-100">
            {course.title}
          </span>
          <span className="mt-1 block truncate text-[12.5px] text-slate-500 dark:text-slate-400">
            {facts.join(' · ')}
          </span>
        </span>
        <StatusPill
          status={builds ? (course.state === 'draft' ? 'draft' : 'open') : statusOf(course)}
        />
      </span>
      {course.description ? (
        <span className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
          {course.description}
        </span>
      ) : null}
      <span className="mt-auto block w-full pt-5">
        {builds ? <LearnersLine course={course} /> : <MineLine course={course} />}
        <span className="mt-4 flex items-center justify-between gap-3">
          <span className="min-w-0 truncate text-[12px] text-slate-500 dark:text-slate-400">
            {!builds && mine.score !== undefined
              ? `Score ${mine.score}%, pass at ${course.passMark}%`
              : builds && course.byAgent
                ? 'Made by an agent: check it before opening'
                : null}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand-700 dark:text-brand-300">
            {cta}
            <span
              aria-hidden
              className="motion-safe:transition-transform motion-safe:duration-150 group-hover:translate-x-0.5"
            >
              <ChevronIcon />
            </span>
          </span>
        </span>
      </span>
    </button>
  );
}

/** My progress: pages done of the pages there are. */
function MineLine({ course }: { course: CourseSummary }) {
  const { mine } = course;
  return (
    <span className="flex items-center gap-3">
      <ProgressBar done={mine.done} total={mine.total} passed={!!mine.passed} />
      <span className="whitespace-nowrap text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
        {mine.done} of {mine.total}
      </span>
    </span>
  );
}

/** Everyone's progress, for whoever builds: passed and in progress as one bar over those it is for. */
function LearnersLine({ course }: { course: CourseSummary }) {
  const { counts } = course;
  if (course.state === 'draft')
    return (
      <span className="flex items-center gap-2 text-[12.5px] text-slate-500 dark:text-slate-400">
        <PeopleIcon />
        Only Editors see a Draft. Open it when it’s ready.
      </span>
    );
  const of = Math.max(counts.assigned, counts.started, 1);
  const going = Math.max(0, counts.started - counts.passed);
  return (
    <span className="flex flex-col gap-2">
      <span
        role="img"
        aria-label={`${counts.passed} passed and ${going} in progress of ${counts.assigned}`}
        className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
      >
        <span
          className="h-full bg-emerald-500"
          style={{ width: `${(counts.passed / of) * 100}%` }}
        />
        <span
          className="h-full bg-brand-600/70 dark:bg-brand-400/70"
          style={{ width: `${(going / of) * 100}%` }}
        />
      </span>
      <span className="flex items-center gap-3 text-[12px] tabular-nums text-slate-600 dark:text-slate-300">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
          {counts.passed} passed
        </span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-1.5 rounded-full bg-brand-600/70 dark:bg-brand-400/70"
          />
          {going} in progress
        </span>
        <span className="text-slate-500 dark:text-slate-400">of {counts.assigned}</span>
      </span>
    </span>
  );
}
