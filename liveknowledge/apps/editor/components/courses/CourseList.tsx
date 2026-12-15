'use client';

// The Courses view's list (docs/specs/030-knowledgebase/courses.md "Learn and Build"): a card a course. In Learn,
// mine first, each with my progress and what to do next; in Build, every course with its state and counts.
import { Button } from '@liveknowledge/ui';
import type { CourseSummary, CoursesResponse } from '@liveknowledge/api-schema';
import type { CoursesMode } from '@/lib/knowledge-ask/courses-mode';
import { AddIcon, CourseIcon, DueIcon, PeopleIcon } from './course-icons';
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
      <div className="mx-auto grid max-w-5xl gap-4 px-4 py-6 sm:grid-cols-2 sm:px-8" aria-busy>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-40 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/60"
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
  const courses = state.data.courses;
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
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8">
      {mine.length ? (
        <Section title="Your Courses" courses={mine} mode={mode} onOpen={onOpen} />
      ) : null}
      {others.length ? (
        <Section
          title={
            mode === 'build'
              ? `Every Course (${courses.length} of ${state.data.max})`
              : mine.length
                ? 'Also Open to You'
                : 'Open to You'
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
  courses,
  mode,
  onOpen,
}: {
  title: string;
  courses: CourseSummary[];
  mode: CoursesMode;
  onOpen: (id: string) => void;
}) {
  return (
    <section className="mb-8" aria-label={title}>
      <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
        {title}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {courses.map((course) => (
          <li key={course.id} className="flex">
            <CourseCard course={course} mode={mode} onOpen={() => onOpen(course.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function CourseCard({
  course,
  mode,
  onOpen,
}: {
  course: CourseSummary;
  mode: CoursesMode;
  onOpen: () => void;
}) {
  const { mine, counts } = course;
  const status = statusOf(course);
  const cta =
    mode === 'build' ? 'Open' : mine.passed ? 'Look Back' : mine.started ? 'Continue' : 'Start';
  return (
    <article className="flex w-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700/70 dark:bg-slate-900">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">
          <CourseIcon />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            {course.title}
          </h3>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
            {course.steps} {course.steps === 1 ? 'page' : 'pages'}
            {course.dueAt ? ` · ${dueText(course.dueAt)}` : ''}
          </p>
        </div>
        <StatusPill
          status={mode === 'build' ? (course.state === 'draft' ? 'draft' : 'open') : status}
        />
      </div>
      {course.description ? (
        <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
          {course.description}
        </p>
      ) : null}
      <div className="mt-auto pt-4">
        {mode === 'build' ? (
          <div className="flex items-center gap-4 text-[13px] text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <PeopleIcon />
              {counts.assigned} assigned
            </span>
            <span>{counts.started} started</span>
            <span>{counts.passed} passed</span>
            {course.byAgent ? (
              <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:bg-violet-500/15 dark:text-violet-200">
                From an agent
              </span>
            ) : null}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <ProgressBar done={mine.done} total={mine.total} passed={!!mine.passed} />
            <span className="whitespace-nowrap text-[12px] text-slate-500 dark:text-slate-400">
              {mine.done} of {mine.total}
            </span>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-[12px] text-slate-500 dark:text-slate-400">
            {mode === 'learn' && mine.score !== undefined
              ? `Score ${mine.score}% · pass ${course.passMark}%`
              : null}
            {mode === 'learn' && mine.score === undefined && course.dueAt ? (
              <>
                <DueIcon />
                {dueText(course.dueAt)}
              </>
            ) : null}
          </span>
          <Button
            variant={mode === 'learn' && !mine.passed ? 'primary' : 'secondary'}
            size="xs"
            onClick={onOpen}
          >
            {cta}
          </Button>
        </div>
      </div>
    </article>
  );
}
