'use client';

import { useEffect } from 'react';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { GraduationCapIcon } from '../../ui/icons';
import { useExplorer } from '../context';
import { SECONDARY } from './course-bits';

// ---------- Loading and failure ----------

export function CoursesSkeleton() {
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

export function Unread({ onRetry }: { onRetry: () => void }) {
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
