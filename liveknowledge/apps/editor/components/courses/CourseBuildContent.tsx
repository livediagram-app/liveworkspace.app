'use client';

import { useMemo, useState } from 'react';
import {
  type BuilderQuestion,
  type CourseResponse,
  type QuestionStyle,
} from '@liveknowledge/api-schema';
import { Button } from '@liveknowledge/ui';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import type { AskSession } from '@/components/ask/useAskSession';
import { useKnowledgePeople } from '@/components/knowledge/usePageKnowledge';
import { useToast } from '@/hooks/ui/useToast';
import {
  apiAddQuestion,
  apiAddStep,
  apiChangeCourse,
  apiChangeQuestion,
  apiChangeStep,
  apiCourse,
  apiDraftQuestions,
  apiRemoveQuestion,
  apiRemoveStep,
} from '@/lib/api/courses';
import { track } from '@/lib/telemetry';
import { AddQuestionGallery } from './AddQuestionGallery';
import { StepPage } from './CourseLearn';
import { QuestionCard } from './QuestionCard';
import { Presence, useNewIds } from './Presence';
import { AddMoreQuestions, draftCountFor } from './AddMoreQuestions';
import { AddIcon, ReadIcon } from './course-icons';
import { ConfirmDialog } from '@liveworkspace/workbench/components/dialogs/ConfirmDialog';
import { CoursePagesDialog } from './CoursePagesDialog';
import { CourseStepRail } from './CourseStepRail';
import { NoQuestionsYet } from './NoQuestionsYet';
import { QuestionEditor, emptyBody, type QuestionDraft } from './QuestionEditor';
import type { Run } from './course-build-parts';

export function Content({
  session,
  data,
  busy,
  run,
  reload,
  setData,
}: {
  session: AskSession;
  data: CourseResponse;
  busy: boolean;
  run: Run;
  reload: () => Promise<void>;
  setData: (d: CourseResponse) => void;
}) {
  const { who, documentId } = session;
  const toast = useToast();
  // No AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"): no Draft for Me, and back with AI.
  const aiEnabled = useAiEnabled();
  const courseId = data.course.id;
  const { people } = useKnowledgePeople();
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<string | null>(data.steps[0]?.id ?? null);
  const [gallery, setGallery] = useState(false);
  // The page asked about before it goes, with its questions.
  const [removing, setRemoving] = useState<string | null>(null);
  const [quote, setQuote] = useState<{ text: string; at: number } | undefined>();
  const [deleting, setDeleting] = useState<BuilderQuestion | null>(null);
  const [goingStep, setGoingStep] = useState<string | null>(null);
  const [going, setGoing] = useState<string | null>(null);
  // Draft for Me takes the AI a few seconds: its button spins and says so meanwhile (busy-buttons.md).
  const [drafting, setDrafting] = useState(false);
  // `step` is the page a new question is for, whatever page is shown by the time it is saved.
  const [editing, setEditing] = useState<{
    id: string | null;
    step: string;
    draft: QuestionDraft;
  } | null>(null);
  const step = data.steps.find((s) => s.id === selected) ?? data.steps[0];
  const questions = useMemo(
    () => (data.questions as BuilderQuestion[]).filter((q) => q.step === step?.id),
    [data.questions, step?.id],
  );
  // Questions that arrive while the page is open (added, or drafted by AI) grow in.
  const freshQuestions = useNewIds(questions.map((q) => q.id));

  // Course Pages: the pages ticked, in order. New ones join first (so the course never empties), unticked ones leave,
  // then the order is set; one reload shows it all. Read afresh first: a page someone else added meanwhile stays (after
  // these), and a save tried again after a failure never adds a page twice.
  const savePages = (tabs: string[]) =>
    run(
      async () => {
        let latest = await apiCourse(who, documentId, courseId, true);
        const had = new Set(latest.steps.map((s) => s.tab));
        const shown = new Set(data.steps.map((s) => s.tab));
        const others = latest.steps.filter((s) => !shown.has(s.tab) && !tabs.includes(s.tab));
        for (const tab of tabs)
          if (!had.has(tab)) latest = await apiAddStep(who, documentId, courseId, tab);
        for (const s of latest.steps)
          if (shown.has(s.tab) && !tabs.includes(s.tab))
            await apiRemoveStep(who, documentId, courseId, s.id);
        const idOf = new Map(latest.steps.map((s) => [s.tab, s.id]));
        const order = [...tabs, ...others.map((s) => s.tab)]
          .map((t) => idOf.get(t))
          .filter((x): x is string => !!x);
        return apiChangeCourse(who, documentId, courseId, { steps: order });
      },
      (d) => {
        track('UI', 'Used', 'CoursePagesChanged');
        setData(d);
        const added = d.steps.find((s) => !data.steps.some((x) => x.tab === s.tab));
        setSelected(
          (now) =>
            // A question being written keeps its page open.
            (editing && d.steps.some((s) => s.id === now) ? now : added?.id) ??
            (d.steps.some((s) => s.id === now) ? now : (d.steps[0]?.id ?? null)),
        );
        setPicking(false);
      },
    );

  const save = (draft: QuestionDraft) => {
    if (!editing) return;
    const body =
      draft.body.style === 'fill_the_gap'
        ? { ...draft.body, accepted: draft.body.accepted.map((a) => a.trim()).filter(Boolean) }
        : draft.body;
    const fields = {
      prompt: draft.prompt.trim(),
      explanation: draft.explanation.trim() || undefined,
      passage: draft.passage.trim() || undefined,
    };
    run(
      () =>
        editing?.id
          ? apiChangeQuestion(who, documentId, courseId, editing.id, {
              ...fields,
              explanation: fields.explanation ?? null,
              passage: fields.passage ?? null,
              body,
            })
          : apiAddQuestion(who, documentId, courseId, { step: editing.step, ...fields, body }),
      async () => {
        track('UI', 'Used', editing?.id ? 'QuestionEdited' : 'QuestionAdded');
        setEditing(null);
        await reload();
      },
    );
  };

  const draftForMe = () => {
    if (!step || drafting) return;
    setDrafting(true);
    run(
      () =>
        apiDraftQuestions(who, documentId, courseId, {
          step: step.id,
          count: Math.max(1, draftCountFor(questions.length)),
        }).finally(() => setDrafting(false)),
      async (result) => {
        if (result.outcome === 'drafted') {
          track('UI', 'Used', 'QuestionsDrafted');
          toast.success(`${result.questions.length} questions drafted. Add the ones you want.`);
        } else {
          // Why no draft came: no AI here, the day's drafts used, too little on the page, or the model failed.
          track(
            'UI',
            'Used',
            result.outcome === 'no_ai'
              ? 'QuestionsDraftNoAi'
              : result.outcome === 'out_of_credits'
                ? 'QuestionsDraftNoCredits'
                : result.outcome === 'too_little'
                  ? 'QuestionsDraftTooLittle'
                  : 'QuestionsDraftFailed',
          );
          toast.info(
            result.outcome === 'no_ai'
              ? 'No AI can draft here. Add a key in AI Settings, or turn AI on for your team.'
              : result.outcome === 'out_of_credits'
                ? 'No more drafts today. Try tomorrow, or add a key in AI Settings.'
                : result.outcome === 'too_little'
                  ? `There isn’t enough on ${step.title} to ask about yet. Write more on the page, or write a question yourself.`
                  : 'The AI couldn’t draft questions from this page. Try again.',
          );
        }
        await reload();
      },
    );
  };

  // Up or down one place; the server takes the whole new order.
  // A question leaves by shrinking out (Presence); only once it has gone is it removed on the server.
  const removeQuestion = (id: string) => {
    setDeleting(null);
    setGoing(id);
  };
  const dropQuestion = (id: string) =>
    run(
      () =>
        apiRemoveQuestion(who, documentId, courseId, id).catch((err: unknown) => {
          setGoing(null);
          throw err;
        }),
      async () => {
        track('UI', 'Used', 'QuestionDeleted');
        await reload();
        setGoing(null);
      },
    );

  // A page leaves the sidebar by shrinking away; once it has gone the server lets it go.
  const removeStep = (id: string) => {
    setRemoving(null);
    setGoingStep(id);
  };
  const dropStep = (id: string) =>
    run(
      () =>
        apiRemoveStep(who, documentId, courseId, id).catch((err: unknown) => {
          setGoingStep(null);
          throw err;
        }),
      (d) => {
        setData(d);
        // The page open stays open when another one goes.
        setSelected((now) => (d.steps.some((s) => s.id === now) ? now : (d.steps[0]?.id ?? null)));
        setEditing((now) => (now?.step === id ? null : now));
        setGoingStep(null);
      },
    );

  const removingCount = (data.questions as BuilderQuestion[]).filter(
    (q) => q.step === removing,
  ).length;

  return (
    // Three panes, as Ask: the course's pages down a sidebar, the page in the middle, its questions down the right.
    <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:overflow-hidden">
      <aside
        className="flex shrink-0 flex-col border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50 lg:w-80 lg:border-r lg:border-b-0"
        aria-label="Pages in this course"
      >
        <div className="min-h-0 flex-1 p-3 lg:overflow-y-auto">
          <CourseStepRail
            label="Pages in this course"
            steps={data.steps}
            current={step?.id}
            onOpen={(id) => {
              setSelected(id);
              setEditing(null);
            }}
            edit={{
              busy,
              leaving: goingStep,
              left: dropStep,
              moveTo: (id, to) => {
                const order = data.steps.map((x) => x.id).filter((x) => x !== id);
                order.splice(to, 0, id);
                run(() => apiChangeCourse(who, documentId, courseId, { steps: order }), setData);
              },
              // A page with questions asks first: its questions and their answers go with it.
              remove: (id) =>
                (data.questions as BuilderQuestion[]).some((q) => q.step === id)
                  ? setRemoving(id)
                  : removeStep(id),
            }}
            badges={(s) => {
              const live = (data.questions as BuilderQuestion[]).filter(
                (q) => q.step === s.id && q.status === 'live',
              ).length;
              const suggested = (data.questions as BuilderQuestion[]).filter(
                (q) => q.step === s.id && q.status === 'suggested',
              ).length;
              return (
                <>
                  {suggested ? (
                    <span className="rounded-full bg-violet-50 px-1.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-200">
                      <span className="text-optical-centre">{suggested} new</span>
                    </span>
                  ) : null}
                  <StepCheckNote check={s.check} count={live} />
                </>
              );
            }}
          />
        </div>
        {/* Pinned at the sidebar's foot, as livedocuments' Contents ends on Add Slide. */}
        <div className="shrink-0 border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="optical-edges flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/20 dark:hover:text-brand-100"
          >
            <AddIcon />
            <span>Add Page</span>
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1 border-slate-200 px-4 pt-5 pb-24 sm:px-6 lg:overflow-y-auto xl:order-3 xl:w-[24rem] xl:flex-none xl:border-l xl:px-5 2xl:w-[27rem] dark:border-slate-800">
        {!step ? (
          <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center dark:border-slate-700">
            <p className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">
              Add the first page
            </p>
            <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">
              A course is pages from this knowledgebase, in the order people read them.
            </p>
            <Button variant="primary" size="sm" className="mt-4" onClick={() => setPicking(true)}>
              <AddIcon />
              <span>Add Page</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Wide, the page is in the middle under its own title; here it would say it twice, so it is for screen
                readers alone and takes no room (no gap above the first card). */}
            <h3 className="min-w-0 truncate text-[17px] font-semibold text-slate-900 xl:sr-only dark:text-slate-50">
              {step.title}
            </h3>
            {step.check === 'questions' ? (
              <>
                {/* A question being edited is edited in its own place: its card gives way to the editor. */}
                {questions.map((q, i) => (
                  <Presence
                    key={q.id}
                    appear={freshQuestions.has(q.id)}
                    leaving={going === q.id}
                    onLeft={() => dropQuestion(q.id)}
                  >
                    {editing?.id === q.id ? (
                      <QuestionEditor
                        initial={editing.draft}
                        people={people}
                        pageTitle={step.title}
                        quote={quote}
                        busy={busy}
                        onSave={save}
                        onCancel={() => setEditing(null)}
                      />
                    ) : (
                      <QuestionCard
                        q={q}
                        number={i + 1}
                        busy={busy}
                        onEdit={() =>
                          setEditing({
                            id: q.id,
                            step: q.step,
                            draft: {
                              prompt: q.prompt,
                              explanation: q.explanation ?? '',
                              passage: q.passage ?? '',
                              body: q.body,
                            },
                          })
                        }
                        onAdd={() =>
                          run(
                            () =>
                              apiChangeQuestion(who, documentId, courseId, q.id, {
                                status: 'live',
                              }),
                            () => reload(),
                          )
                        }
                        onRemove={() =>
                          // A suggestion goes at once; a live question asks first, as its answers go too.
                          q.status === 'suggested' ? removeQuestion(q.id) : setDeleting(q)
                        }
                      />
                    )}
                  </Presence>
                ))}
                {/* A new question's editor comes last; while any is open, the ways to add wait. */}
                {editing ? (
                  questions.some((q) => q.id === editing.id) ? null : (
                    <Presence key={editing.id ?? editing.draft.body.style} appear>
                      <QuestionEditor
                        initial={editing.draft}
                        people={people}
                        pageTitle={step.title}
                        quote={quote}
                        busy={busy}
                        onSave={save}
                        onCancel={() => setEditing(null)}
                      />
                    </Presence>
                  )
                ) : questions.length === 0 ? (
                  <NoQuestionsYet
                    pageTitle={step.title}
                    drafting={drafting}
                    canDraft={!busy}
                    onWrite={() => setGallery(true)}
                    onDraft={aiEnabled ? draftForMe : undefined}
                    onConfirmReading={() =>
                      run(() => apiChangeStep(who, documentId, courseId, step.id, 'read'), setData)
                    }
                  />
                ) : (
                  <AddMoreQuestions
                    count={questions.length}
                    pageTitle={step.title}
                    drafting={drafting}
                    busy={busy}
                    onWrite={() => setGallery(true)}
                    onDraft={aiEnabled ? draftForMe : undefined}
                  />
                )}
              </>
            ) : (
              <section
                aria-label="Confirm Reading"
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-700/70 dark:bg-slate-900"
              >
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
                >
                  <ReadIcon />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[14px] font-semibold text-slate-900 dark:text-slate-50">
                    Confirm Reading
                  </span>
                  <span className="text-[13px] leading-snug text-slate-600 dark:text-slate-300">
                    Learners read {step.title} and confirm they have.
                  </span>
                </span>
                <Button
                  variant="secondary"
                  size="xs"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => apiChangeStep(who, documentId, courseId, step.id, 'questions'),
                      setData,
                    )
                  }
                >
                  <AddIcon />
                  <span>Add Questions</span>
                </Button>
              </section>
            )}
          </div>
        )}
      </div>
      {/* Wide, the page itself in the middle and its questions down the right, to write against (courses.md
          "Writing questions"). */}
      {step ? (
        <aside
          aria-label={`${step.title}, as learners read it`}
          className={`hidden min-w-0 flex-1 selection:bg-brand-300/40 xl:order-2 xl:block xl:overflow-y-auto motion-safe:transition-shadow motion-safe:duration-200 dark:selection:bg-brand-400/30 ${editing ? 'ring-2 ring-brand-500/40 ring-inset' : ''}`}
          // While a question is open, words selected here become its passage.
          onMouseUp={() => {
            if (!editing) return;
            const text = window.getSelection()?.toString().replace(/\s+/g, ' ').trim();
            if (text) setQuote({ text, at: Date.now() });
          }}
        >
          <StepPage session={session} tab={step.tab} title={step.title} />
        </aside>
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete This Question?"
        message={`“${deleting?.prompt ?? ''}” and everyone’s answers to it are deleted. This cannot be undone.`}
        confirmLabel="Delete Question"
        onConfirm={() => (deleting ? removeQuestion(deleting.id) : undefined)}
        onCancel={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        title="Remove This Page?"
        message={`${data.steps.find((x) => x.id === removing)?.title ?? 'The page'} leaves the course with its ${removingCount === 1 ? 'question' : `${removingCount} questions`} and everyone’s answers to them. The page itself stays in the knowledgebase.`}
        confirmLabel="Remove Page"
        onConfirm={() => (removing ? removeStep(removing) : undefined)}
        onCancel={() => setRemoving(null)}
      />
      {picking ? (
        <CoursePagesDialog
          initial={data.steps.map((s) => s.tab)}
          questionsOn={(tab) => {
            const id = data.steps.find((s) => s.tab === tab)?.id;
            return (data.questions as BuilderQuestion[]).filter((q) => q.step === id).length;
          }}
          titleOf={(tab) => data.steps.find((s) => s.tab === tab)?.title ?? 'A page'}
          busy={busy}
          onSave={savePages}
          onClose={() => setPicking(false)}
        />
      ) : null}
      {gallery && step ? (
        <AddQuestionGallery
          pageTitle={step.title}
          onClose={() => setGallery(false)}
          onPick={(style: QuestionStyle) => {
            setGallery(false);
            setEditing({
              id: null,
              step: step.id,
              draft: { prompt: '', explanation: '', passage: '', body: emptyBody(style) },
            });
          }}
        />
      ) : null}
    </div>
  );
}

/** What a page in the outline holds: its questions, or a read to confirm. None yet is said in amber. */
function StepCheckNote({ check, count }: { check: 'questions' | 'read'; count: number }) {
  if (check === 'read')
    return (
      <span className="text-slate-400">
        <ReadIcon />
        <span className="sr-only">Confirm I’ve Read</span>
      </span>
    );
  const words = count === 0 ? 'No questions' : count === 1 ? '1 question' : `${count} questions`;
  return (
    <span
      role="img"
      aria-label={words}
      className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold tabular-nums ${count ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200'}`}
    >
      <span aria-hidden className="text-optical-centre">
        {count}
      </span>
    </span>
  );
}
