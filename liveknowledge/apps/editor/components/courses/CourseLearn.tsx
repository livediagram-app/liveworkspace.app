'use client';

// Taking a course (docs/specs/030-knowledgebase/courses.md "Learn and Build"): its pages in order down the side (a
// strip across the top on a phone), the open page as it reads now, then its check: its questions, or I've Read
// This. Each answer is the learner's own, marked by the api; the course's progress and Passed follow.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  CourseResponse,
  LearnerQuestion,
  QuestionAnswer as Answer,
} from '@liveknowledge/api-schema';
import { Button } from '@liveknowledge/ui';
import type { AskSession } from '@/components/ask/useAskSession';
import { useToast } from '@/hooks/ui/useToast';
import { apiAnswer, apiCourse, apiStepRead, courseFailureText } from '@/lib/api/courses';
import { track } from '@/lib/telemetry';
import { DoneIcon, NextIcon, ReadIcon, SmallTickIcon } from './course-icons';
import { ProgressBar, StatusPill, dueText } from './course-parts';
import { CoursePageReader, CoursePageThumb } from './CoursePageView';
import { QuestionAnswer } from './QuestionAnswer';

export function CourseLearn({ session, courseId }: { session: AskSession; courseId: string }) {
  const { who, documentId } = session;
  const toast = useToast();
  const [data, setData] = useState<CourseResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    (signal?: AbortSignal) =>
      apiCourse(who, documentId, courseId, false, signal)
        .then((d) => {
          if (signal?.aborted) return;
          setData(d);
          // The first page not yet done, else the first.
          setOpen((held) => held ?? (d.steps.find((s) => !s.mine?.done) ?? d.steps[0])?.id ?? null);
        })
        .catch(() => !signal?.aborted && setFailed(true)),
    [who, documentId, courseId],
  );
  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal);
    return () => abort.abort();
  }, [load]);

  const step = data?.steps.find((s) => s.id === open);
  const questions = useMemo(
    () => (data?.questions.filter((q) => q.step === open) ?? []) as LearnerQuestion[],
    [data, open],
  );

  if (failed)
    return (
      <p className="px-6 py-16 text-center text-sm text-slate-600 dark:text-slate-300">
        This course couldn’t be loaded.
      </p>
    );
  if (!data)
    return (
      <div className="mx-auto h-64 max-w-4xl animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/60" />
    );
  const { course, steps } = data;
  const index = steps.findIndex((s) => s.id === open);
  const next = steps[index + 1];

  const answer = async (questionId: string, a: Answer) => {
    setBusy(true);
    try {
      const result = await apiAnswer(who, documentId, courseId, {
        question: questionId,
        answer: a,
      });
      setData((d) =>
        d
          ? {
              ...d,
              course: { ...d.course, mine: result.mine },
              steps: d.steps.map((s) => (s.id === result.step.id ? result.step : s)),
              questions: d.questions.map((q) => (q.id === questionId ? result.question : q)),
            }
          : d,
      );
      if (result.step.mine?.done) track('UI', 'Used', 'StepDone');
      if (result.mine.passed && !course.mine.passed) {
        track('UI', 'Used', 'CoursePassed');
        toast.success(`You passed ${course.title}.`);
      }
    } catch (err) {
      toast.error(courseFailureText(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmRead = async () => {
    if (!step) return;
    setBusy(true);
    try {
      const result = await apiStepRead(who, documentId, courseId, step.id);
      setData((d) =>
        d
          ? {
              ...d,
              course: { ...d.course, mine: result.mine },
              steps: d.steps.map((s) => (s.id === step.id ? result.step : s)),
            }
          : d,
      );
      track('UI', 'Used', 'StepDone');
      if (result.mine.passed && !course.mine.passed) toast.success(`You passed ${course.title}.`);
    } catch (err) {
      toast.error(courseFailureText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    // Three panes, as Ask: the pages down a sidebar, the page in the middle, its check down the right; narrower, the
    // check goes under the page; on a phone, all stack.
    <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:overflow-hidden">
      <aside
        className="shrink-0 border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50 lg:w-80 lg:overflow-y-auto lg:border-r lg:border-b-0"
        aria-label="Course"
      >
        <div className="p-4">
          {/* The view's header names the course; the card says where I am in it. */}
          <h2 className="sr-only">{course.title}</h2>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">
              Your Progress
            </span>
            {course.mine.passed ? <StatusPill status="passed" /> : null}
          </div>
          {course.description ? (
            <p className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
              {course.description}
            </p>
          ) : null}
          <div className="mt-3 flex items-center gap-3">
            <ProgressBar
              done={course.mine.done}
              total={course.mine.total}
              passed={!!course.mine.passed}
            />
            <span className="whitespace-nowrap text-[12px] text-slate-500 dark:text-slate-400">
              {course.mine.done} of {course.mine.total}
            </span>
          </div>
          <p className="mt-2 text-[12px] text-slate-500 dark:text-slate-400">
            {course.mine.score !== undefined
              ? `Score ${course.mine.score}%, pass at ${course.passMark}%`
              : `Pass at ${course.passMark}%`}
            {course.dueAt ? ` · ${dueText(course.dueAt)}` : ''}
          </p>
          <ol className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {steps.map((s, i) => {
              const on = s.id === open;
              return (
                <li key={s.id} className="w-44 shrink-0 lg:w-auto">
                  <button
                    type="button"
                    aria-current={on ? 'step' : undefined}
                    onClick={() => setOpen(s.id)}
                    className={`flex w-full items-start gap-2.5 rounded-lg p-2 text-left text-[13px] transition-colors duration-micro ${on ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-500/15 dark:text-brand-100' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/60'}`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${s.mine?.done ? 'bg-emerald-500 text-white' : on ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-900' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}
                    >
                      {s.mine?.done ? <SmallTickIcon /> : i + 1}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span
                        className={`block aspect-[16/10] overflow-hidden rounded-md bg-white ring-1 dark:bg-slate-900 ${on ? 'ring-2 ring-brand-500' : 'ring-slate-900/10 dark:ring-white/10'}`}
                      >
                        <CoursePageThumb tabId={s.tab} />
                      </span>
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="min-w-0 flex-1 truncate">{s.title}</span>
                        {s.mine?.done ? <span className="sr-only">, done</span> : null}
                        {s.mine?.again ? (
                          <span className="shrink-0 rounded-full bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                            Read Again
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>
      {step ? (
        <div className="min-w-0 flex-1 lg:overflow-y-auto xl:flex xl:overflow-hidden">
          <div className="min-w-0 xl:flex-1 xl:overflow-y-auto">
            <StepPage session={session} tab={step.tab} title={step.title} />
          </div>
          <div className="flex min-w-0 flex-col gap-4 border-slate-200 px-4 pt-2 pb-8 sm:px-6 xl:w-[26rem] xl:shrink-0 xl:overflow-y-auto xl:border-l xl:px-5 xl:pt-5 xl:pb-24 2xl:w-[30rem] dark:border-slate-800">
            {step.check === 'read' || questions.length === 0 ? (
              <section className="flex flex-col items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-5 sm:flex-row sm:items-center dark:border-brand-400/30 dark:bg-brand-500/10">
                <span className="text-brand-700 dark:text-brand-300">
                  {step.mine?.done ? <DoneIcon /> : <ReadIcon />}
                </span>
                <p className="flex-1 text-[14px] text-slate-700 dark:text-slate-200">
                  {step.mine?.done
                    ? 'You’ve read this page.'
                    : 'Read the page, then confirm you have.'}
                </p>
                {!step.mine?.done ? (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy}
                    onClick={() => void confirmRead()}
                  >
                    I’ve Read This
                  </Button>
                ) : null}
              </section>
            ) : (
              <>
                <h2 className="flex items-baseline gap-2 text-[15px] font-semibold text-slate-900 dark:text-slate-50">
                  Check What Stuck
                  <span className="text-[13px] font-normal text-slate-500 tabular-nums dark:text-slate-400">
                    {questions.length === 1 ? '1 question' : `${questions.length} questions`}
                  </span>
                </h2>
                {questions.map((q, i) => (
                  <QuestionAnswer
                    key={`${q.id}:${q.mine?.at ?? 0}`}
                    question={q}
                    number={i + 1}
                    busy={busy}
                    onAnswer={(a) => void answer(q.id, a)}
                  />
                ))}
              </>
            )}
            {next && step.mine?.done ? (
              <div className="flex justify-end">
                <Button variant="secondary" size="sm" onClick={() => setOpen(next.id)}>
                  <span>Next: {next.title}</span>
                  <NextIcon />
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="flex-1 py-16 text-center text-sm text-slate-600 dark:text-slate-300">
          This course has no pages yet.
        </p>
      )}
    </div>
  );
}

/** The step's page, drawn as Pages draws it, in the middle pane. */
export function StepPage({
  session,
  tab,
  title,
}: {
  session?: AskSession;
  tab: string;
  title: string;
}) {
  return (
    <div className="pb-24">
      <CoursePageReader tabId={tab} title={title} who={session?.who ?? null} />
    </div>
  );
}
