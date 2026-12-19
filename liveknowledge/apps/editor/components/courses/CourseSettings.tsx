'use client';

import { useState } from 'react';
import { type BuilderQuestion, type CourseResponse } from '@liveknowledge/api-schema';
import { Switch, SwitchRow } from '@liveknowledge/ui';
import { DraftIcon } from './course-icons';
import { CARD, CARD_TITLE, type Change } from './course-build-parts';

export function Settings({
  data,
  busy,
  change,
}: {
  data: CourseResponse;
  busy: boolean;
  change: Change;
}) {
  const { course } = data;
  // The mark as the slider stands while it is dragged, else the course's own; and what it means in questions.
  const [dragMark, setDragMark] = useState<number | null>(null);
  const mark = dragMark ?? course.passMark;
  const asked = (data.questions as BuilderQuestion[]).filter((q) => q.status === 'live').length;
  const needed = Math.ceil((mark / 100) * asked);
  const commitMark = () => {
    if (dragMark === null) return;
    setDragMark(null);
    if (dragMark !== course.passMark) change({ passMark: dragMark });
  };
  return (
    <div className="flex flex-col gap-4">
      <section className={`${CARD} flex flex-col gap-3`} aria-labelledby="settings-pass">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="settings-pass" className={CARD_TITLE}>
            Pass Mark
          </h3>
          <span className="text-[22px] leading-none font-bold text-slate-900 tabular-nums dark:text-slate-50">
            {mark}%
          </span>
        </div>
        {/* It follows the drag and saves where it is let go (pointer, key or leaving it). */}
        <div className="relative pb-5">
          <input
            type="range"
            min={50}
            max={100}
            step={5}
            value={mark}
            aria-labelledby="settings-pass"
            aria-valuetext={`${mark}%`}
            onChange={(e) => setDragMark(Number(e.target.value))}
            onPointerUp={commitMark}
            onKeyUp={commitMark}
            onBlur={commitMark}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-brand-600 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:bg-slate-700 dark:accent-brand-400 dark:focus-visible:ring-offset-slate-900"
            style={{
              backgroundImage: `linear-gradient(to right, var(--color-brand-500) ${((mark - 50) / 50) * 100}%, transparent 0)`,
            }}
          />
          <div aria-hidden className="absolute inset-x-0 top-full -mt-3.5 h-4">
            {[50, 60, 70, 80, 90, 100].map((t) => (
              <span
                key={t}
                className={`absolute -translate-x-1/2 text-[11px] tabular-nums ${t === mark ? 'font-semibold text-slate-900 dark:text-slate-50' : 'text-slate-500 dark:text-slate-400'}`}
                style={{ left: `calc(8px + (100% - 16px) * ${(t - 50) / 50})` }}
              >
                {t}%
              </span>
            ))}
          </div>
        </div>
        <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-700 dark:bg-slate-950/40 dark:text-slate-300">
          {asked
            ? `Learners pass with ${needed} of ${asked} ${asked === 1 ? 'question' : 'questions'} right.`
            : `Learners pass with ${mark}% of questions right.`}{' '}
          <span className="text-slate-500 dark:text-slate-400">
            Unlimited tries; each question counts its latest answer.
          </span>
        </p>
      </section>
      {/* The whole card is the switch: a press anywhere on it turns AI marking on or off. */}
      <SwitchRow
        checked={course.aiMarking}
        disabled={busy}
        onChange={(aiMarking) => change({ aiMarking })}
        track="none"
        layout="flex w-full items-center gap-3 text-left"
        className={`${CARD} cursor-pointer transition-colors duration-micro hover:border-brand-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-default dark:hover:border-brand-400/70`}
      >
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
        >
          <DraftIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-slate-900 dark:text-slate-50">
            AI Marks Short Answers
          </span>
          <span className="mt-0.5 block text-[13px] leading-snug text-slate-600 dark:text-slate-300">
            With this knowledgebase’s AI. Off, they wait for you in Results.
          </span>
        </span>
        <Switch presentational checked={course.aiMarking} size="sm" />
      </SwitchRow>
    </div>
  );
}
