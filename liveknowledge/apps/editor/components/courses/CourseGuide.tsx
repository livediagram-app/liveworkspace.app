'use client';

import { useSyncExternalStore } from 'react';
import { Button, CountBadge, lucideGlyph } from '@liveknowledge/ui';
import { lucideBookOpen } from '@liveworkspace/icons/lucide';
import {
  GUIDE_VARS,
  LearnersArt,
  PagesArt,
  PassArt,
  QuestionsArt,
  ReadArt,
  ResultsArt,
} from './CourseGuideArt';

export const GuideIcon = lucideGlyph(lucideBookOpen, 16);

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
export function setGuideHidden(hidden: boolean) {
  try {
    if (hidden) localStorage.setItem(GUIDE_KEY, '1');
    else localStorage.removeItem(GUIDE_KEY);
  } catch {
    // A private window keeps it for this visit only.
  }
  guideListeners.forEach((l) => l());
}
export function useGuideHidden() {
  return useSyncExternalStore(
    (l) => {
      guideListeners.add(l);
      return () => guideListeners.delete(l);
    },
    readGuideHidden,
    () => false,
  );
}

export const STEPS_BUILD = [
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

export function Guide({ builds }: { builds: boolean }) {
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

export function GuideStrip({ builds }: { builds: boolean }) {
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
