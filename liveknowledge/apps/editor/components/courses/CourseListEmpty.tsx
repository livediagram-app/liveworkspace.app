'use client';

import { Button, CountBadge } from '@liveknowledge/ui';
import { AddIcon } from './course-icons';
import { GUIDE_VARS, JourneyArt, PassArt, QuestionsArt, ReadArt } from './CourseGuideArt';
import { STEPS_BUILD } from './CourseGuide';

// ---- Empty and loading ----

export function EmptyEditor({ onCreate }: { onCreate: () => void }) {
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

export function EmptyLearner() {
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

export function Loading() {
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
