'use client';

// Building a course (docs/specs/030-knowledgebase/courses.md "Study and Build"): four tabs. Content holds the pages in
// order and each page's questions, with Add a Question (the gallery) and Draft for Me; Learners who it is for and when
// it is due; Results each person's progress and answers, with Export; Configure its pass mark, AI marking,
// Open or Draft, and Delete. Questions an agent or the AI drafted wait as suggestions to Add or Dismiss.
import { reportApiError } from '@/lib/api/error-report';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useCallback, useEffect, useMemo, useRef, useState, useId, type ReactElement } from 'react';
import {
  type BuilderQuestion,
  type CourseAudience,
  type CourseChange,
  type CourseResponse,
  type CourseResultsResponse,
  type QuestionStyle,
} from '@liveknowledge/api-schema';
import {
  Button,
  CompactEmptyState,
  DateInput,
  IDENTITY_FILL,
  identityVars,
  Switch,
  SwitchRow,
} from '@liveknowledge/ui';
import { initialsOf } from '@/lib/identity';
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
  apiCourseResults,
  apiDraftQuestions,
  apiMark,
  apiRemoveQuestion,
  apiRemindCourse,
  apiRemoveStep,
  courseFailureText,
  courseResultsCsvUrl,
} from '@/lib/api/courses';
import { apiHeaders } from '@/lib/api/core';
import { track } from '@/lib/telemetry';
import { AddQuestionGallery } from './AddQuestionGallery';
import { StepPage } from './CourseLearn';
import { QuestionCard } from './QuestionCard';
import { Presence, useNewIds } from './Presence';
import { audienceNote, canPick } from './audience-choices';
import { AddMoreQuestions, draftCountFor } from './AddMoreQuestions';
import {
  AddIcon,
  ChevronIcon,
  DraftIcon,
  ExportIcon,
  ReadIcon,
  SmallTickIcon,
  LearnersClusterIcon,
  ResultsClusterIcon,
  SettingsClusterIcon,
  PeopleIcon,
  HelpIcon,
} from './course-icons';
import { createPortal } from 'react-dom';
import { PopoverOrSheet } from '@liveworkspace/workbench/components/primitives/PopoverOrSheet';
import { DialogCloseButton } from '@liveworkspace/ui';
import {
  ClusterPopoverSegment,
  ClusterStrip,
} from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { HERO_TOKEN_STYLE, HeroDialogHeader, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import {
  courseLearnersHeroArt,
  courseResultsHeroArt,
  courseSettingsHeroArt,
} from './CourseHeroArt';
import { ConfirmDialog } from '@liveworkspace/workbench/components/dialogs/ConfirmDialog';
import { ProgressBar, dayText } from './course-parts';
import { CoursePagesDialog } from './CoursePagesDialog';
import { CourseProblem, type CourseProblemKind, problemOf } from './CourseProblem';
import { CourseStepRail } from './CourseStepRail';
import { NoQuestionsYet } from './NoQuestionsYet';
import { QuestionEditor, emptyBody, type QuestionDraft } from './QuestionEditor';

type Panel = 'learners' | 'results' | 'settings';

// Each opens as a popover wearing the hero band with art of its own (dialog-hero-header.md "the popovers").
const PANELS: {
  value: Panel;
  label: string;
  tip: string;
  width: number;
  art: HeroArt;
  Icon: () => ReactElement;
}[] = [
  {
    value: 'learners',
    label: 'Learners',
    tip: 'Who the course is for, and when it is due.',
    width: 440,
    art: courseLearnersHeroArt,
    Icon: LearnersClusterIcon,
  },
  {
    value: 'results',
    label: 'Results',
    tip: 'Who has started and passed, and their answers.',
    width: 560,
    art: courseResultsHeroArt,
    Icon: ResultsClusterIcon,
  },
  {
    value: 'settings',
    label: 'Configure',
    tip: 'Pass mark and AI marking.',
    width: 440,
    art: courseSettingsHeroArt,
    Icon: SettingsClusterIcon,
  },
];

export function CourseBuild({
  session,
  courseId,
  onChanged,
  onBack,
  partsSlot,
  actionsSlot,
  startPanel,
}: {
  session: AskSession;
  courseId: string;
  /** Opened from a card's ⋯ menu straight to Learners or Results. */
  startPanel?: 'learners' | 'results';
  // Where its parts' switch and Open to Learners go (CoursesView's bottom right and header).
  partsSlot: HTMLElement | null;
  actionsSlot: HTMLElement | null;
  // A change the list shows too (its title in the header, Draft or Open).
  onChanged: () => void;
  /** Back to the overview, from a course that couldn't be shown. */
  onBack?: () => void;
}) {
  const { who, documentId } = session;
  const toast = useToast();
  const [data, setData] = useState<CourseResponse | null>(null);
  // Learners, Results and Settings open over the course from the bottom right; the content stays open beneath.
  const [panel, setPanel] = useState<{ which: Panel; anchor: HTMLElement } | null>(null);
  // From a card's Results or Learners: that panel opens over the course as soon as its button is there.
  const started = useRef(false);
  // Its button is drawn into the slot by the render that shows the course, so it is looked for a frame later.
  useEffect(() => {
    if (!startPanel || started.current || !data || !partsSlot) return;
    const frame = requestAnimationFrame(() => {
      const label = PANELS.find((p) => p.value === startPanel)?.label;
      const button = [...partsSlot.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
      );
      if (!button) return;
      started.current = true;
      setPanel({ which: startPanel, anchor: button });
    });
    return () => cancelAnimationFrame(frame);
  }, [startPanel, data, partsSlot]);
  const openPanel = panel ? PANELS.find((p) => p.value === panel.which) : undefined;
  const panelTitleId = useId();
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);

  const [failed, setFailed] = useState<CourseProblemKind | null>(null);
  const loaded = useLatest(data !== null);
  const load = useCallback(
    () =>
      apiCourse(who, documentId, courseId, true)
        .then((d) => {
          setFailed(null);
          setData(d);
        })
        .catch((err: unknown) => {
          // Already loaded: keep the course and say why in a toast. Never loaded: the problem panel.
          if (loaded.current) toast.error(courseFailureText(err));
          else setFailed(problemOf(err));
        }),
    [who, documentId, courseId, toast, loaded],
  );
  useEffect(() => {
    void load();
  }, [load]);

  // Runs one change, the view busy meanwhile; a failure says why. Never awaited by a control.
  const run: Run = (action, after) => {
    setBusy(true);
    action()
      .then(async (result) => {
        await after?.(result);
      })
      .catch((err: unknown) => toast.error(courseFailureText(err)))
      .finally(() => setBusy(false));
  };

  const change: Change = (c, after) =>
    run(
      () => apiChangeCourse(who, documentId, courseId, c),
      (d) => {
        setData(d);
        onChanged();
        after?.();
      },
    );

  if (!data && failed)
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
      <div className="mx-auto mt-6 h-64 max-w-5xl animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/60" />
    );
  const { course } = data;

  // Pages checked by questions that have none yet: opening still works, but says so first.
  const unready = data.steps.filter(
    (st) =>
      st.check === 'questions' &&
      !(data.questions as BuilderQuestion[]).some((q) => q.step === st.id && q.status === 'live'),
  );
  const openCourse = () => {
    setOpening(false);
    change({ state: 'open' }, () =>
      toast.success(`${course.title} is open. It’s in its learners’ Inbox now.`),
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The course's parts float at the view's bottom right, beside Learn or Build (courses.md "Study and Build"). */}
      {partsSlot
        ? createPortal(
            // The cluster's own strip and buttons (packages/workbench ClusterStrip), as Layers and Card Types sit in
            // livediagram's and liveplanner's bottom right: named on a wide desktop, a hairline between them.
            <ClusterStrip>
              {PANELS.map((p, i) => (
                <ClusterPopoverSegment
                  key={p.value}
                  label={p.label}
                  name={p.label}
                  hoverTitle={p.label}
                  hoverDescription={p.tip}
                  icon={<p.Icon />}
                  divided={i > 0}
                  popoverOpen={panel?.which === p.value}
                  onTogglePopover={(button) => {
                    const opening = panel?.which !== p.value;
                    if (opening)
                      track(
                        'UI',
                        'Opened',
                        p.value === 'learners'
                          ? 'CourseLearners'
                          : p.value === 'results'
                            ? 'CourseResults'
                            : 'CourseConfigure',
                      );
                    setPanel(opening ? { which: p.value, anchor: button } : null);
                  }}
                />
              ))}
            </ClusterStrip>,
            partsSlot,
          )
        : null}
      {/* A Draft opens from the header; an open course says nothing more there. */}
      {actionsSlot && course.state === 'draft'
        ? createPortal(
            <>
              <Button
                variant="primary"
                size="xs"
                disabled={busy}
                onClick={() => (unready.length ? setOpening(true) : openCourse())}
              >
                Open to Learners
              </Button>
              <ConfirmDialog
                open={opening}
                title="Open With Pages Unchecked?"
                message={`${unready.map((st) => st.title).join(', ')} ${unready.length === 1 ? 'has' : 'have'} no questions yet, so learners only read ${unready.length === 1 ? 'it' : 'them'}. Add questions first, or open it as it is.`}
                confirmLabel="Open Anyway"
                onConfirm={openCourse}
                onCancel={() => setOpening(false)}
              />
            </>,
            actionsSlot,
          )
        : null}
      <div className="flex min-h-0 flex-1 flex-col">
        <Content
          session={session}
          data={data}
          busy={busy}
          run={run}
          reload={load}
          setData={setData}
        />
      </div>
      {panel ? (
        <PopoverOrSheet
          anchor={panel.anchor}
          name={openPanel!.label}
          width={openPanel!.width}
          align="end"
          onClose={() => setPanel(null)}
        >
          {(sheet) => (
            <div
              role="group"
              aria-labelledby={panelTitleId}
              className="relative flex max-h-[min(42rem,calc(100dvh-8rem))] min-h-0 flex-col [border-radius:inherit] [color-scheme:light] dark:[color-scheme:dark]"
              style={HERO_TOKEN_STYLE}
            >
              <HeroDialogHeader
                art={openPanel!.art}
                titleId={panelTitleId}
                title={openPanel!.label}
                subtitle={openPanel!.tip}
                underHandle={sheet}
                // The title and its line stop short of the art in the bottom right and the close above it.
                className="max-sm:pr-[4.5rem] sm:pr-[7.5rem]"
              />
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                {panel.which === 'learners' ? (
                  <Learners
                    data={data}
                    busy={busy}
                    change={change}
                    onRemind={() =>
                      run(
                        () => apiRemindCourse(who, documentId, courseId),
                        (d) => {
                          setData(d);
                          track('UI', 'Used', 'CourseReminded');
                          toast.success(
                            'Asked again. Everyone not yet passed has it in their Inbox.',
                          );
                        },
                      )
                    }
                  />
                ) : panel.which === 'results' ? (
                  <Results session={session} data={data} />
                ) : (
                  <Settings data={data} busy={busy} change={change} />
                )}
              </div>
              {/* Centred on the band's row with a hero header's inset, as Learn's close; last in the DOM, so
                  opening focuses the panel's first control. */}
              <div className="absolute right-4 top-7 sm:right-6">
                <DialogCloseButton onClick={() => setPanel(null)} />
              </div>
            </div>
          )}
        </PopoverOrSheet>
      ) : null}
    </div>
  );
}

type Run = <T>(action: () => Promise<T>, after?: (result: T) => void | Promise<void>) => void;
type Change = (c: CourseChange, after?: () => void) => void;

function Content({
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
  const [editing, setEditing] = useState<{ id: string | null; draft: QuestionDraft } | null>(null);
  const step = data.steps.find((s) => s.id === selected) ?? data.steps[0];
  const questions = useMemo(
    () => (data.questions as BuilderQuestion[]).filter((q) => q.step === step?.id),
    [data.questions, step?.id],
  );
  // Questions that arrive while the page is open (added, or drafted by AI) grow in.
  const freshQuestions = useNewIds(questions.map((q) => q.id));

  // Course Pages: the pages ticked, in order. New ones join first (so the course never empties), unticked ones leave,
  // then the order is set; one reload shows it all.
  const savePages = (tabs: string[]) =>
    run(
      async () => {
        const had = new Map(data.steps.map((s) => [s.tab, s.id]));
        let latest = data;
        for (const tab of tabs)
          if (!had.has(tab)) latest = await apiAddStep(who, documentId, courseId, tab);
        for (const s of data.steps)
          if (!tabs.includes(s.tab)) await apiRemoveStep(who, documentId, courseId, s.id);
        const idOf = new Map(latest.steps.map((s) => [s.tab, s.id]));
        const order = tabs.map((t) => idOf.get(t)).filter((x): x is string => !!x);
        return apiChangeCourse(who, documentId, courseId, { steps: order });
      },
      (d) => {
        track('UI', 'Used', 'CoursePagesChanged');
        setData(d);
        const added = d.steps.find((s) => !data.steps.some((x) => x.tab === s.tab));
        setSelected(
          (now) =>
            added?.id ?? (d.steps.some((s) => s.id === now) ? now : (d.steps[0]?.id ?? null)),
        );
        setPicking(false);
      },
    );

  const save = (draft: QuestionDraft) => {
    if (!step) return;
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
          : apiAddQuestion(who, documentId, courseId, { step: step.id, ...fields, body }),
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
                ? 'No more drafts today. Try tomorrow, or add your own key.'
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
        setSelected(d.steps[0]?.id ?? null);
        setGoingStep(null);
      },
    );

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
                    onDraft={draftForMe}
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
                    onDraft={draftForMe}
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
        message={`${data.steps.find((x) => x.id === removing)?.title ?? 'The page'} leaves the course with its ${questions.length === 1 ? 'question' : `${questions.length} questions`} and everyone’s answers to them. The page itself stays in the knowledgebase.`}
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
              draft: { prompt: '', explanation: '', passage: '', body: emptyBody(style) },
            });
          }}
        />
      ) : null}
    </div>
  );
}

const AUDIENCE_CHOICES: { value: CourseAudience; label: string }[] = [
  { value: 'everyone', label: 'Everyone in the Team' },
  { value: 'people', label: 'Chosen People' },
  { value: 'organisation', label: 'The Whole Organisation' },
];

const CARD =
  'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-900';
const CARD_TITLE = 'text-[15px] font-semibold text-slate-900 dark:text-slate-50';
const CARD_LINE = 'mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300';

function Learners({
  data,
  busy,
  change,
  onRemind,
}: {
  data: CourseResponse;
  busy: boolean;
  change: Change;
  onRemind: () => void;
}) {
  const { course } = data;
  const { people } = useKnowledgePeople();
  const [audience, setAudience] = useState<CourseAudience>(course.audience);
  const [chosen, setChosen] = useState<string[]>(course.people ?? []);
  const saved = course.people ?? [];
  const chosenChanged =
    course.audience !== 'people' ||
    chosen.length !== saved.length ||
    chosen.some((id) => !saved.includes(id));
  const due = course.dueAt ? localDay(course.dueAt) : undefined;
  const open = course.state === 'open';

  return (
    <div className="flex flex-col gap-4">
      <section className={CARD} aria-labelledby="learners-who">
        <h3 id="learners-who" className={CARD_TITLE}>
          Who It’s For
        </h3>
        <div
          className="mt-4 flex flex-col gap-2"
          role="radiogroup"
          aria-labelledby="learners-who"
          aria-describedby={audienceNote(data.audiences) ? 'learners-who-note' : undefined}
        >
          {AUDIENCE_CHOICES.map(({ value, label }) => {
            const on = audience === value;
            // Greyed, not hidden, when this Editor may not pick it; the course's own choice always stays pickable.
            const allowed =
              value === 'people' || value === course.audience || canPick(data.audiences, value);
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                aria-disabled={!allowed || undefined}
                disabled={busy}
                onClick={() => {
                  if (!allowed) return;
                  setAudience(value);
                  // Chosen People waits for its people; the others save at once.
                  if (value !== 'people') change({ audience: value });
                }}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left motion-safe:transition-colors motion-safe:duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${!allowed ? 'cursor-not-allowed border-dashed border-slate-200 opacity-55 dark:border-slate-700' : on ? 'border-brand-500 bg-brand-50/70 dark:border-brand-400 dark:bg-brand-500/10' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'}`}
              >
                <RadioDot on={on} />
                <span className="text-[14px] font-semibold text-slate-900 dark:text-slate-50">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
        {audienceNote(data.audiences) ? (
          <p
            id="learners-who-note"
            className="mt-2 text-[12.5px] leading-snug text-slate-500 dark:text-slate-400"
          >
            {audienceNote(data.audiences)}
          </p>
        ) : null}
        {audience === 'people' ? (
          <div className="mt-5">
            <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
              People in this team
            </p>
            <ul className="mt-2 flex max-h-72 flex-col gap-0.5 overflow-y-auto">
              {people.map((p) => {
                const on = chosen.includes(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() =>
                        setChosen((c) => (on ? c.filter((x) => x !== p.id) : [...c, p.id]))
                      }
                      className="flex min-h-9 w-full items-center gap-3 rounded-lg px-2 text-left text-[14px] text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 dark:text-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span
                        aria-hidden
                        className={`flex size-4 shrink-0 items-center justify-center rounded border ${on ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600' : 'border-slate-300 dark:border-slate-600'}`}
                      >
                        {on ? <SmallTickIcon /> : null}
                      </span>
                      {p.name}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-[12.5px] text-slate-500 tabular-nums dark:text-slate-400">
                {chosen.length} chosen
              </span>
              <Button
                variant="primary"
                size="xs"
                disabled={busy || chosen.length === 0 || !chosenChanged}
                onClick={() => change({ audience: 'people', people: chosen })}
              >
                {chosenChanged ? 'Save Chosen People' : 'Saved'}
              </Button>
            </div>
          </div>
        ) : null}
      </section>
      <div className="flex flex-col gap-5">
        <section className={CARD} aria-labelledby="learners-due">
          <h3 id="learners-due" className={CARD_TITLE}>
            Due
          </h3>
          <p className={CARD_LINE}>After it, anyone who hasn’t passed shows as Overdue.</p>
          <div className="mt-3 flex items-center gap-2">
            <DateInput
              aria-labelledby="learners-due"
              className="max-w-48"
              value={due}
              onCommit={(day) =>
                // The end of the chosen day where the Editor is, so "due Friday" means all of Friday.
                change({ dueAt: day ? new Date(`${day}T23:59:59`).getTime() : null })
              }
            />
            {course.dueAt ? (
              <Button
                variant="ghost"
                size="xs"
                disabled={busy}
                onClick={() => change({ dueAt: null })}
              >
                No Due Date
              </Button>
            ) : null}
          </div>
        </section>
        <section className={CARD} aria-labelledby="learners-inbox">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <h3 id="learners-inbox" className={CARD_TITLE}>
                In Their Inbox
              </h3>
              <p className={CARD_LINE}>
                {open
                  ? 'Everyone it’s for has it in their Inbox until they pass. Remind asks again, once a day at most.'
                  : 'Open it to learners and it goes to the Inbox of everyone it’s for.'}
              </p>
            </div>
            <Button variant="secondary" size="sm" disabled={busy || !open} onClick={onRemind}>
              Remind
            </Button>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {(
              [
                ['For', course.counts.assigned],
                ['Started', course.counts.started],
                ['Passed', course.counts.passed],
              ] as const
            ).map(([label, n]) => (
              <div key={label}>
                <dt className="text-[12px] text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="text-[18px] font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                  {n}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

/** A day as `YYYY-MM-DD` where the person is (not UTC, which would move a late-evening date a day on). */
function localDay(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function RadioDot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid size-4 shrink-0 place-items-center rounded-full border ${on ? 'border-brand-600 dark:border-brand-400' : 'border-slate-300 dark:border-slate-600'}`}
    >
      {on ? <span className="size-2 rounded-full bg-brand-600 dark:bg-brand-400" /> : null}
    </span>
  );
}

function Results({ session, data }: { session: AskSession; data: CourseResponse }) {
  const { who, documentId } = session;
  const toast = useToast();
  const courseId = data.course.id;
  const [results, setResults] = useState<CourseResultsResponse | 'failed' | null>(null);
  const [turn, setTurn] = useState(0);
  const [openRow, setOpenRow] = useState<string | null>(null);
  useEffect(() => {
    apiCourseResults(who, documentId, courseId)
      .then(setResults)
      .catch(() => setResults('failed'));
  }, [who, documentId, courseId, turn]);

  const exportCsv = async () => {
    try {
      const res = await fetch(courseResultsCsvUrl(documentId, courseId), {
        headers: await apiHeaders(who.ownerId, { share: who.shareCode }),
        credentials: 'include',
      });
      // Not through the api client (a file, not JSON), so its failure is reported here as the client would.
      if (!res.ok) {
        reportApiError(res.status, 'ExportCourseResults');
        throw new Error(String(res.status));
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${data.course.title || 'course'}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      track('UI', 'Used', 'CourseExported');
    } catch {
      toast.error('The results couldn’t be exported. Try again.');
    }
  };

  const ready = results && results !== 'failed' ? results : null;
  const waiting = useMemo(() => {
    if (!ready) return [];
    const shortAnswers = new Map(
      ready.questions.filter((q) => q.body.style === 'short_answer').map((q) => [q.id, q]),
    );
    return ready.rows.flatMap((r) =>
      Object.entries(r.answers)
        .filter(([qid, a]) => a.mark === 'waiting' && shortAnswers.has(qid))
        .map(([qid, a]) => ({
          person: r.person,
          name: r.name,
          question: shortAnswers.get(qid)!,
          text: a.text ?? '',
        })),
    );
  }, [ready]);

  if (results === 'failed')
    return (
      <CourseProblem
        what="results"
        kind="failed"
        compact
        onRetry={() => {
          setResults(null);
          setTurn((n) => n + 1);
        }}
      />
    );
  if (!ready)
    return (
      <div className="flex flex-col gap-3" role="status" aria-busy aria-label="Loading results">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-14 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800/60"
          />
        ))}
      </div>
    );
  const passed = ready.rows.filter((r) => r.passed).length;
  const started = ready.rows.filter((r) => r.started).length;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <dl className="flex gap-8">
          {(
            [
              ['Passed', `${passed}`, `of ${ready.rows.length}`],
              ['Started', `${started}`, ''],
              ['Pass mark', `${data.course.passMark}%`, ''],
            ] as const
          ).map(([label, n, of]) => (
            <div key={label}>
              <dt className="text-[12px] text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="text-[20px] font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                {n}
                {of ? (
                  <span className="ml-1 text-[13px] font-normal text-slate-500 dark:text-slate-400">
                    {of}
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
        <Button
          variant="secondary"
          size="xs"
          disabled={ready.rows.length === 0}
          onClick={() => void exportCsv()}
        >
          <ExportIcon />
          <span>Export CSV</span>
        </Button>
      </div>
      {waiting.length ? (
        <section
          aria-labelledby="results-to-mark"
          className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-400/30 dark:bg-amber-500/10"
        >
          <h3
            id="results-to-mark"
            className="text-[14px] font-semibold text-slate-900 dark:text-slate-50"
          >
            Short Answers to Mark{' '}
            <span className="font-normal text-slate-500 tabular-nums dark:text-slate-400">
              {waiting.length}
            </span>
          </h3>
          <ul className="mt-3 flex flex-col gap-2">
            {waiting.map((w) => (
              <li
                key={`${w.person}:${w.question.id}`}
                className="flex flex-col gap-3 rounded-xl bg-white p-3 sm:flex-row sm:items-start dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    {w.name}, on {w.question.prompt}
                  </p>
                  <p className="mt-1 text-[14px] leading-relaxed text-slate-900 dark:text-slate-50">
                    {w.text}
                  </p>
                  {w.question.body.style === 'short_answer' && w.question.body.model ? (
                    <p className="mt-1.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                      Model answer: {w.question.body.model}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  {(['wrong', 'right'] as const).map((mark) => (
                    <Button
                      key={mark}
                      variant={mark === 'right' ? 'primary' : 'secondary'}
                      size="xs"
                      onClick={() =>
                        void apiMark(who, documentId, courseId, {
                          person: w.person,
                          question: w.question.id,
                          mark,
                        })
                          .then(() => {
                            track('UI', 'Used', 'ShortAnswerMarked');
                            setTurn((t) => t + 1);
                          })
                          .catch((err) => toast.error(courseFailureText(err)))
                      }
                    >
                      {mark === 'right' ? 'Mark Right' : 'Mark Wrong'}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {ready.rows.length === 0 ? (
        <CompactEmptyState
          className="rounded-2xl border border-dashed border-slate-300 py-10 dark:border-slate-700"
          icon={<PeopleIcon />}
          title="No Learners Started"
          description={
            data.course.state === 'open'
              ? 'Each person shows here as they start, with their answers.'
              : 'Open it to learners, and each person shows here as they start.'
          }
        />
      ) : (
        <ul className="flex flex-col divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-700/70 dark:bg-slate-900">
          {ready.rows.map((r) => (
            <li key={r.person}>
              <ResultRow
                row={r}
                questions={ready.questions}
                open={openRow === r.person}
                onToggle={() => setOpenRow((o) => (o === r.person ? null : r.person))}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One person: their progress at a glance, and each answer when opened. */
function ResultRow({
  row: r,
  questions,
  open,
  onToggle,
}: {
  row: CourseResultsResponse['rows'][number];
  questions: BuilderQuestion[];
  open: boolean;
  onToggle: () => void;
}) {
  const answered = questions.filter((q) => r.answers[q.id]);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="grid w-full grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_4rem_minmax(0,1fr)_1rem] items-center gap-4 px-4 py-3 text-left text-[13px] hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 dark:hover:bg-slate-800/50"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            style={r.color ? identityVars(r.color) : undefined}
            className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${r.color ? IDENTITY_FILL : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200'}`}
          >
            <span className="text-optical-centre">{initialsOf(r.name)}</span>
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-slate-900 dark:text-slate-50">
              {r.name}
            </span>
            {!r.assigned ? (
              <span className="block text-[11.5px] text-slate-500 dark:text-slate-400">
                Took it without being asked
              </span>
            ) : null}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <ProgressBar done={r.done} total={r.total} passed={!!r.passed} />
          <span className="whitespace-nowrap text-slate-500 tabular-nums dark:text-slate-400">
            {r.done} of {r.total}
          </span>
        </span>
        <span className="text-slate-700 tabular-nums dark:text-slate-200">
          {r.score !== undefined ? `${r.score}%` : <span className="text-slate-400">None</span>}
        </span>
        <span>
          {r.passed ? (
            <span className="text-emerald-700 dark:text-emerald-300">
              Passed {dayText(r.passed)}
            </span>
          ) : r.started ? (
            <span className="text-slate-600 dark:text-slate-300">Started {dayText(r.started)}</span>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">Not started</span>
          )}
        </span>
        <span
          aria-hidden
          className={`text-slate-400 motion-safe:transition-transform motion-safe:duration-150 ${open ? 'rotate-90' : ''}`}
        >
          <ChevronIcon />
        </span>
      </button>
      {open ? (
        <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/30">
          {answered.length === 0 ? (
            <CompactEmptyState size="small" icon={<HelpIcon />} title="No Answers" />
          ) : (
            <ol className="flex flex-col gap-2.5">
              {answered.map((q) => {
                const a = r.answers[q.id]!;
                return (
                  <li key={q.id} className="flex items-start gap-3 text-[13px]">
                    <MarkChip mark={a.mark} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-slate-800 dark:text-slate-100">{q.prompt}</span>
                      {a.text ? (
                        <span className="mt-0.5 block text-slate-600 dark:text-slate-300">
                          {a.text}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-[12px] text-slate-500 tabular-nums dark:text-slate-400">
                      {a.tries === 1 ? '1 try' : `${a.tries} tries`}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      ) : null}
    </>
  );
}

function MarkChip({ mark }: { mark: 'right' | 'wrong' | 'waiting' }) {
  const look = {
    right: ['Right', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200'],
    wrong: ['Wrong', 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-200'],
    waiting: ['To mark', 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'],
  }[mark];
  return (
    <span
      className={`mt-px w-16 shrink-0 rounded-full px-2 py-0.5 text-center text-[11px] font-semibold ${look[1]}`}
    >
      <span className="text-optical-centre">{look[0]}</span>
    </span>
  );
}

function Settings({ data, busy, change }: { data: CourseResponse; busy: boolean; change: Change }) {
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
