'use client';

// Taking a course (docs/specs/030-knowledgebase/courses.md "Study and Build"): its pages in order down the side (a
// strip across the top on a phone), the open page as it reads now, then its check: its questions, or I've Read
// This. Each answer is the learner's own, marked by the api; the course's progress and Passed follow. In Preview as a
// Learner (an Editor, or any Draft) the api marks each answer without keeping it, and progress lives here only. A
// Sign-off the caller signs shows who is waiting for them, with Signed Off and Decline (courses.md "Sign-off"); while
// a sign-off is in play (the learner's own waits, or the signer has its step open), the course is read again every
// SIGN_OFF_POLL_MS while the tab is visible (useSignOffPoll), so it lands without a reload.
import { noteCoursePassed } from '@/lib/knowledge-ask/courses-to-do';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CourseResponse,
  LearnerQuestion,
  QuestionAnswer as Answer,
} from '@liveknowledge/api-schema';
import { Button, lucideGlyph } from '@liveknowledge/ui';
import { lucideEye } from '@liveworkspace/icons/lucide';
import type { AskSession } from '@/components/ask/useAskSession';
import { useToast } from '@/hooks/ui/useToast';
import {
  apiAnswer,
  apiCourse,
  apiMark,
  apiPreviewAnswer,
  apiStepRead,
  courseFailureText,
} from '@/lib/api/courses';
import type { SignOffAnswer } from './SignOffAsks';
import { signsOnStep, useSignOffPoll, waitsOnSignOff } from './useSignOffPoll';
import { track } from '@/lib/telemetry';
import { DoneIcon, EditIcon, NextIcon, ReadIcon } from './course-icons';
import { ProgressBar, StatusPill, dueText } from './course-parts';
import { CoursePageReader } from './CoursePageView';
import { CourseStepRail } from './CourseStepRail';
import { QuestionAnswer } from './QuestionAnswer';
import { useStudyingCourseFlag } from '@/lib/knowledge-ask/studying-course';
import { CourseProblem, type CourseProblemKind, problemOf } from './CourseProblem';
import { findPassage, markPassage, showPassage, type PassageTone } from './course-passage';

const PreviewIcon = lucideGlyph(lucideEye, 16);

/** A preview starts afresh: no answers, nothing done. */
function freshPreview(d: CourseResponse): CourseResponse {
  return settlePreview({
    ...d,
    questions: d.questions.map((q) => ({ ...q, mine: undefined })),
    steps: d.steps.map((s) => ({ ...s, mine: { done: false } })),
  });
}

/** The api's rules, here: a step is done when each of its questions has an answer that isn't wrong; the course is
 *  passed when every page is done and the score reaches the pass mark. */
function settlePreview(d: CourseResponse): CourseResponse {
  const questions = d.questions as LearnerQuestion[];
  const steps = d.steps.map((s) => {
    if (s.check === 'read') return s;
    const own = questions.filter((q) => q.step === s.id);
    // A Sign-off counts once signed off, never while it waits (courses.md "Sign-off").
    const done =
      own.length > 0 &&
      own.every((q) =>
        q.body.style === 'sign_off' ? q.mine?.mark === 'right' : q.mine && q.mine.mark !== 'wrong',
      );
    return { ...s, mine: { done } };
  });
  const live = steps.filter((s) => !s.missing);
  const marks = questions.flatMap((q) =>
    q.mine && q.mine.mark !== 'waiting' ? [q.mine.mark] : [],
  );
  const score = marks.length
    ? Math.round((marks.filter((m) => m === 'right').length / marks.length) * 100)
    : undefined;
  const done = live.filter((s) => s.mine?.done).length;
  const passed =
    live.length > 0 && done === live.length && (score === undefined || score >= d.course.passMark);
  return {
    ...d,
    steps,
    course: {
      ...d.course,
      mine: {
        assigned: false,
        done,
        total: live.length,
        ...(score !== undefined ? { score } : {}),
        ...(passed ? { passed: Date.now() } : {}),
      },
    },
  };
}

export function CourseLearn({
  session,
  courseId,
  preview = false,
  startStep,
  onBackToEdit,
  onBack,
}: {
  session: AskSession;
  courseId: string;
  /** The page to open first (a sign-off's Open Request), when the course has it. */
  startStep?: string;
  /** Preview as a Learner: nothing is kept. A Draft is always a preview. */
  preview?: boolean;
  onBackToEdit?: () => void;
  /** Back to the overview, from a course that couldn't be shown. */
  onBack?: () => void;
}) {
  const { who, documentId } = session;
  const toast = useToast();
  useStudyingCourseFlag();
  const [data, setData] = useState<CourseResponse | null>(null);
  const [failed, setFailed] = useState<CourseProblemKind | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(preview);
  // The passage a marked answer points to, lit on the page: green after a right answer, amber after a wrong one.
  const pageBox = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState<{ step: string; passage: string; tone: PassageTone } | null>(null);

  const load = useCallback(
    (signal?: AbortSignal) =>
      apiCourse(who, documentId, courseId, false, signal)
        .then((d) => {
          if (signal?.aborted) return;
          const previewing = preview || d.course.state === 'draft';
          setPreviewing(previewing);
          setData(previewing ? freshPreview(d) : d);
          // The page asked for, else the first page not yet done, else the first.
          setOpen(
            (held) =>
              held ??
              d.steps.find((s) => s.id === startStep)?.id ??
              (d.steps.find((s) => !s.mine?.done) ?? d.steps[0])?.id ??
              null,
          );
        })
        .catch((err: unknown) => !signal?.aborted && setFailed(problemOf(err))),
    [who, documentId, courseId, preview, startStep],
  );
  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal);
    return () => abort.abort();
  }, [load]);

  // While a sign-off is in play (the learner's own waits, or the open step holds one the reader signs), read the
  // course again now and then, so Signed Off, a decline or a new ask lands without a reload (useSignOffPoll).
  const polling = !previewing && (waitsOnSignOff(data) || signsOnStep(data, open));
  // What is on screen, for the read's callback (whether this read is the one that passes the course).
  const shown = useRef(data);
  useEffect(() => {
    shown.current = data;
  }, [data]);
  const reread = useCallback(
    (signal: AbortSignal) =>
      void apiCourse(who, documentId, courseId, false, signal)
        .then((d) => {
          if (signal.aborted) return;
          if (d.course.mine.passed && !shown.current?.course.mine.passed) {
            track('UI', 'Used', 'CoursePassed');
            noteCoursePassed(documentId);
            toast.success(`You passed ${d.course.title}.`);
          }
          setData(d);
        })
        // A missed read is tried again at the next tick; the course on screen stays.
        .catch(() => {}),
    [who, documentId, courseId, toast],
  );
  useSignOffPoll(polling, reread);

  // The signer's Signed Off or Decline on one learner's ask: the ask leaves the list at once.
  const [signing, setSigning] = useState<string | null>(null);
  const signOff = async (questionId: string, a: SignOffAnswer, name: string) => {
    setSigning(a.ask);
    try {
      await apiMark(who, documentId, courseId, {
        question: questionId,
        ask: a.ask,
        mark: a.mark,
        ...(a.note ? { note: a.note } : {}),
      });
      track('UI', 'Used', a.mark === 'right' ? 'SignedOff' : 'SignOffDeclined');
      toast.success(
        a.mark === 'right' ? `Signed off for ${name}.` : `Declined. ${name} can ask again.`,
      );
    } catch (err) {
      // Already answered (another tab, or a second press): it leaves the list all the same.
      if ((err as { code?: string } | null)?.code !== 'not_waiting') {
        toast.error(courseFailureText(err));
        setSigning(null);
        return;
      }
      toast.info(`${name}’s sign-off was already answered.`);
    }
    setData((d) =>
      d
        ? {
            ...d,
            questions: d.questions.map((q) =>
              q.id === questionId && 'waiting' in q && q.waiting
                ? { ...q, waiting: q.waiting.filter((w) => w.ask !== a.ask) }
                : q,
            ),
          }
        : d,
    );
    setSigning(null);
  };

  const step = data?.steps.find((s) => s.id === open);
  const questions = useMemo(
    () => (data?.questions.filter((q) => q.step === open) ?? []) as LearnerQuestion[],
    [data, open],
  );

  // Lit only on its own step; the page may still be drawing, so it is looked for again as it changes.
  useEffect(() => {
    const root = pageBox.current;
    if (!root || !lit || lit.step !== open) {
      markPassage(null);
      return;
    }
    const tryMark = () => {
      const range = findPassage(root, lit.passage);
      if (range) markPassage(range, lit.tone);
      return !!range;
    };
    if (tryMark()) return () => markPassage(null);
    const watch = new MutationObserver(() => tryMark() && watch.disconnect());
    watch.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      watch.disconnect();
      markPassage(null);
    };
  }, [lit, open]);

  const light = (q: LearnerQuestion) => {
    if (!q.passage || !q.mine || q.mine.mark === 'waiting' || !open) return;
    setLit({ step: open, passage: q.passage, tone: q.mine.mark === 'right' ? 'right' : 'wrong' });
  };
  const showMe = (q: LearnerQuestion) => {
    track('UI', 'Used', 'CoursePassageShown');
    light(q);
    const root = pageBox.current;
    const range = root && q.passage ? findPassage(root, q.passage) : null;
    if (range) showPassage(range);
  };

  if (failed)
    return (
      <CourseProblem
        what="course"
        kind={failed}
        onRetry={() => {
          setFailed(null);
          void load();
        }}
        onBack={onBack}
      />
    );
  if (!data)
    return (
      <div className="mx-auto h-64 max-w-4xl animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/60" />
    );
  const { course, steps } = data;
  // Asked to be read again with every question already answered: nothing is left to answer, so reading finishes it.
  const readsAgain =
    !!step?.mine?.again &&
    questions.length > 0 &&
    questions.every((q) =>
      q.body.style === 'sign_off' ? q.mine?.mark === 'right' : !!q.mine && q.mine.mark !== 'wrong',
    );
  const index = steps.findIndex((s) => s.id === open);
  const next = steps[index + 1];

  const answer = async (questionId: string, a: Answer) => {
    setBusy(true);
    if (previewing) {
      try {
        const { question } = await apiPreviewAnswer(who, documentId, courseId, {
          question: questionId,
          answer: a,
        });
        setData((d) =>
          d
            ? settlePreview({
                ...d,
                questions: d.questions.map((q) => (q.id === questionId ? question : q)),
              })
            : d,
        );
        light(question);
      } catch (err) {
        toast.error(courseFailureText(err));
      } finally {
        setBusy(false);
      }
      return;
    }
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
      light(result.question);
      // Each answer once, by how it was marked; a Sign-off asked of its signer as its own.
      track(
        'UI',
        'Used',
        a.style === 'sign_off'
          ? 'SignOffAsked'
          : result.question.mine?.mark === 'right'
            ? 'QuestionAnsweredRight'
            : result.question.mine?.mark === 'wrong'
              ? 'QuestionAnsweredWrong'
              : 'QuestionAnsweredWaiting',
      );
      // A page counts as done once: the answer that finished it, never a later try on a page already done.
      const wasDone = data?.steps.find((s) => s.id === result.step.id)?.mine?.done;
      if (result.step.mine?.done && !wasDone) track('UI', 'Used', 'StepDone');
      if (result.mine.passed && !course.mine.passed) {
        track('UI', 'Used', 'CoursePassed');
        noteCoursePassed(documentId);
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
    if (previewing) {
      setData((d) =>
        d
          ? settlePreview({
              ...d,
              steps: d.steps.map((s) => (s.id === step.id ? { ...s, mine: { done: true } } : s)),
            })
          : d,
      );
      return;
    }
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
      if (!step.mine?.done) track('UI', 'Used', 'StepDone');
      if (result.mine.passed && !course.mine.passed) {
        track('UI', 'Used', 'CoursePassed');
        noteCoursePassed(documentId);
        toast.success(`You passed ${course.title}.`);
      }
    } catch (err) {
      toast.error(courseFailureText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    // Three panes, as Ask: the pages down a sidebar, the page in the middle, its check down the right; narrower, the
    // check goes under the page; on a phone, all stack.
    <div className="flex flex-col lg:min-h-0 lg:flex-1">
      {previewing ? (
        <div
          role="status"
          className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100"
        >
          <PreviewIcon />
          <span className="min-w-0 flex-1">
            <span className="font-semibold">Previewing as a Learner.</span> Nothing you answer is
            saved, and it starts afresh each time.
          </span>
          {onBackToEdit ? (
            <Button variant="secondary" size="xs" onClick={onBackToEdit}>
              <EditIcon />
              <span>Back to Edit</span>
            </Button>
          ) : null}
        </div>
      ) : null}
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
            {/* A rule across the sidebar parts my progress from the pages, as the Build sidebar's foot is parted. */}
            <div className="-mx-4 mt-4 border-t border-slate-200 px-4 pt-3 dark:border-slate-800">
              <CourseStepRail
                label="Pages in this course"
                steps={steps.map((s) => ({ ...s, done: !!s.mine?.done }))}
                current={open ?? undefined}
                onOpen={setOpen}
                badges={(s) =>
                  s.mine?.again ? (
                    <span className="rounded-full bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                      <span className="text-optical-centre">Read Again</span>
                    </span>
                  ) : null
                }
              />
            </div>
          </div>
        </aside>
        {step ? (
          <div className="min-w-0 flex-1 lg:overflow-y-auto xl:flex xl:overflow-hidden">
            <div ref={pageBox} className="min-w-0 xl:flex-1 xl:overflow-y-auto">
              <StepPage session={session} tab={step.tab} title={step.title} />
            </div>
            <div className="flex min-w-0 flex-col gap-4 border-slate-200 px-4 pt-2 pb-8 sm:px-6 xl:w-[24rem] xl:shrink-0 xl:overflow-y-auto xl:border-l xl:px-5 xl:pt-5 xl:pb-24 2xl:w-[27rem] dark:border-slate-800">
              {step.check === 'read' || questions.length === 0 || readsAgain ? (
                <section className="flex flex-col items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-5 sm:flex-row sm:items-center dark:border-brand-400/30 dark:bg-brand-500/10">
                  <span className="text-brand-700 dark:text-brand-300">
                    {step.mine?.done ? <DoneIcon /> : <ReadIcon />}
                  </span>
                  <p className="flex-1 text-[14px] text-slate-700 dark:text-slate-200">
                    {step.mine?.done
                      ? 'You’ve read this page.'
                      : readsAgain
                        ? 'This page has changed since you finished it. Read it again, then confirm you have. Your answers are kept.'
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
              ) : null}
              {step.check === 'read' || questions.length === 0 ? null : (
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
                      onShowMe={() => showMe(q)}
                      signing={signing}
                      onSignOff={
                        previewing
                          ? undefined
                          : (a) =>
                              void signOff(
                                q.id,
                                a,
                                q.waiting?.find((w) => w.ask === a.ask)?.name ?? 'them',
                              )
                      }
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
