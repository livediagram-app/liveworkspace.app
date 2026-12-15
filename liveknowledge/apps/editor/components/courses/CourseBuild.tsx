'use client';

// Building a course (docs/specs/030-knowledgebase/courses.md "Learn and Build"): four tabs. Content holds the pages in
// order and each page's questions, with Add a Question (the gallery) and Draft for Me; Learners who it is for and when
// it is due; Results each person's progress and answers, with Export; Settings its title, pass mark, AI marking,
// Open or Draft, and Delete. Questions an agent or the AI drafted wait as suggestions to Add or Dismiss.
import { useCallback, useEffect, useMemo, useState, useId, type ReactNode } from 'react';
import {
  QUESTION_STYLE_NAMES,
  type BuilderQuestion,
  type CourseAudience,
  type CourseChange,
  type CourseResponse,
  type CourseResultsResponse,
  type QuestionStyle,
} from '@liveknowledge/api-schema';
import {
  Button,
  DateInput,
  IDENTITY_FILL,
  identityVars,
  SegmentedToggle,
  Switch,
  TextArea,
  TextInput,
  Tooltip,
} from '@liveknowledge/ui';
import { initialsOf } from '@/lib/identity';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { sameTabsForBar } from '@/app/document/[id]/editor-view-bars';
import { PagePickerDialog } from '@/components/ask/PagePickerDialog';
import { Spinner } from '@/components/palette/template-picker-icons';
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
  apiDeleteCourse,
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
import {
  AddIcon,
  ChevronIcon,
  DownIcon,
  DraftIcon,
  ExportIcon,
  ReadIcon,
  RemoveIcon,
  SmallTickIcon,
  STYLE_ICONS,
  UpIcon,
} from './course-icons';
import { createPortal } from 'react-dom';
import { PopoverOrSheet } from '@liveworkspace/workbench/components/primitives/PopoverOrSheet';
import { DialogCloseButton } from '@liveworkspace/ui';
import { HERO_TOKEN_STYLE, HeroDialogHeader, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import {
  courseLearnersHeroArt,
  courseResultsHeroArt,
  courseSettingsHeroArt,
} from './CourseHeroArt';
import { ConfirmDialog } from '@liveworkspace/workbench/components/dialogs/ConfirmDialog';
import { ProgressBar, dayText } from './course-parts';
import { CoursePageThumb } from './CoursePageView';
import { NoQuestionsYet } from './NoQuestionsYet';
import { QuestionEditor, emptyBody, type QuestionDraft } from './QuestionEditor';

type Panel = 'learners' | 'results' | 'settings';

// Each opens as a popover wearing the hero band with art of its own (dialog-hero-header.md "the popovers").
const PANELS: { value: Panel; label: string; tip: string; width: number; art: HeroArt }[] = [
  {
    value: 'learners',
    label: 'Learners',
    tip: 'Who the course is for, and when it is due.',
    width: 440,
    art: courseLearnersHeroArt,
  },
  {
    value: 'results',
    label: 'Results',
    tip: 'Who has started and passed, and their answers.',
    width: 560,
    art: courseResultsHeroArt,
  },
  {
    value: 'settings',
    label: 'Settings',
    tip: 'Name, pass mark, AI marking and more.',
    width: 440,
    art: courseSettingsHeroArt,
  },
];

export function CourseBuild({
  session,
  courseId,
  onDeleted,
  onChanged,
  partsSlot,
  actionsSlot,
}: {
  session: AskSession;
  courseId: string;
  // Where its parts' switch and Open to Learners go (CoursesView's bottom right and header).
  partsSlot: HTMLElement | null;
  actionsSlot: HTMLElement | null;
  onDeleted: () => void;
  // A change the list shows too (its title in the header, Draft or Open).
  onChanged: () => void;
}) {
  const { who, documentId } = session;
  const toast = useToast();
  const [data, setData] = useState<CourseResponse | null>(null);
  // Learners, Results and Settings open over the course from the bottom right; the content stays open beneath.
  const [panel, setPanel] = useState<{ which: Panel; anchor: HTMLElement } | null>(null);
  const openPanel = panel ? PANELS.find((p) => p.value === panel.which) : undefined;
  const panelTitleId = useId();
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);

  const load = useCallback(
    () =>
      apiCourse(who, documentId, courseId, true)
        .then(setData)
        .catch((err) => toast.error(courseFailureText(err))),
    [who, documentId, courseId, toast],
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
      {/* The course's parts float at the view's bottom right, beside Learn or Build (courses.md "Learn and Build"). */}
      {partsSlot
        ? createPortal(
            <div
              role="toolbar"
              aria-label="Course"
              className="pointer-events-auto flex animate-fade-in items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
            >
              {PANELS.map((p) => {
                const on = panel?.which === p.value;
                return (
                  <Tooltip key={p.value} label={p.tip}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={on}
                      onClick={(e) =>
                        setPanel(on ? null : { which: p.value, anchor: e.currentTarget })
                      }
                      className={`flex h-9 items-center rounded-md px-3 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-brand-600 ${on ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-100' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'}`}
                    >
                      {p.label}
                    </button>
                  </Tooltip>
                );
              })}
            </div>,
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
                  <Settings
                    data={data}
                    busy={busy}
                    change={change}
                    onDelete={() =>
                      run(
                        () => apiDeleteCourse(who, documentId, courseId),
                        () => {
                          track('UI', 'Used', 'CourseDeleted');
                          toast.success(`${course.title} deleted.`);
                          onDeleted();
                        },
                      )
                    }
                  />
                )}
              </div>
              {/* Centred on the band's row with a hero header's inset, as Get Started's close; last in the DOM, so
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
  const pages = useEditorChrome((s) => s.tabs, sameTabsForBar);
  const { people } = useKnowledgePeople();
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<string | null>(data.steps[0]?.id ?? null);
  const [gallery, setGallery] = useState(false);
  // The page asked about before it goes, with its questions.
  const [removing, setRemoving] = useState<string | null>(null);
  const [quote, setQuote] = useState<{ text: string; at: number } | undefined>();
  const [deleting, setDeleting] = useState<BuilderQuestion | null>(null);
  // Draft for Me takes the AI a few seconds: its button spins and says so meanwhile (busy-buttons.md).
  const [drafting, setDrafting] = useState(false);
  const [editing, setEditing] = useState<{ id: string | null; draft: QuestionDraft } | null>(null);
  const step = data.steps.find((s) => s.id === selected) ?? data.steps[0];
  const questions = useMemo(
    () => (data.questions as BuilderQuestion[]).filter((q) => q.step === step?.id),
    [data.questions, step?.id],
  );
  const pickable = useMemo(() => pages.map((p) => ({ ...p, name: p.name || 'Untitled' })), [pages]);
  const inCourse = new Set(data.steps.map((s) => s.tab));

  const addPage = (tab: string) =>
    run(
      () => apiAddStep(who, documentId, courseId, tab),
      (d) => {
        setData(d);
        setSelected(d.steps.at(-1)?.id ?? null);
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
        if (!editing?.id) track('UI', 'Used', 'QuestionAdded');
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
        apiDraftQuestions(who, documentId, courseId, { step: step.id, count: 3 }).finally(() =>
          setDrafting(false),
        ),
      async (result) => {
        if (result.outcome === 'drafted') {
          track('UI', 'Used', 'QuestionsDrafted');
          toast.success(`${result.questions.length} questions drafted. Add the ones you want.`);
        } else
          toast.info(
            result.outcome === 'no_ai'
              ? 'No AI can draft here. Add a key in AI Settings, or turn AI on for your team.'
              : result.outcome === 'out_of_credits'
                ? 'No more drafts today. Try tomorrow, or add your own key.'
                : result.outcome === 'too_little'
                  ? `There isn’t enough on ${step.title} to ask about yet. Write more on the page, or write a question yourself.`
                  : 'The AI couldn’t draft questions from this page. Try again.',
          );
        await reload();
      },
    );
  };

  // Up or down one place; the server takes the whole new order.
  const move = (at: number, by: -1 | 1) => {
    const order = data.steps.map((x) => x.id);
    const to = at + by;
    if (to < 0 || to >= order.length) return;
    [order[at], order[to]] = [order[to]!, order[at]!];
    run(() => apiChangeCourse(who, documentId, courseId, { steps: order }), setData);
  };

  const removeQuestion = (id: string) =>
    run(
      () => apiRemoveQuestion(who, documentId, courseId, id),
      () => {
        setDeleting(null);
        return reload();
      },
    );

  const removeStep = (id: string) =>
    run(
      () => apiRemoveStep(who, documentId, courseId, id),
      (d) => {
        setData(d);
        setSelected(d.steps[0]?.id ?? null);
        setRemoving(null);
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
          <ol className="flex flex-col gap-0.5">
            {data.steps.map((s, i) => {
              const count = (data.questions as BuilderQuestion[]).filter(
                (q) => q.step === s.id && q.status === 'live',
              ).length;
              const suggested = (data.questions as BuilderQuestion[]).filter(
                (q) => q.step === s.id && q.status === 'suggested',
              ).length;
              return (
                <li key={s.id} className="group/step relative">
                  <button
                    type="button"
                    aria-current={s.id === step?.id ? 'true' : undefined}
                    onClick={() => {
                      setSelected(s.id);
                      setEditing(null);
                    }}
                    // A preview of the page, as livedocuments' Contents shows each slide: its number at the left,
                    // the page's top under its name.
                    className={`flex w-full items-start gap-2.5 rounded-lg p-2 text-left text-[13px] motion-safe:transition-colors motion-safe:duration-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 ${s.id === step?.id ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-500/15 dark:text-brand-100' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/60'}`}
                  >
                    <span className="mt-0.5 w-4 shrink-0 text-center text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                      {i + 1}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span
                        className={`block aspect-[16/10] overflow-hidden rounded-md bg-white ring-1 dark:bg-slate-900 motion-safe:transition-shadow ${s.id === step?.id ? 'ring-2 ring-brand-500' : 'ring-slate-900/10 dark:ring-white/10'}`}
                      >
                        <CoursePageThumb tabId={s.tab} />
                      </span>
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={`min-w-0 flex-1 truncate ${s.missing ? 'line-through opacity-60' : ''}`}
                        >
                          {s.title}
                        </span>
                        {suggested ? (
                          <span className="rounded-full bg-violet-50 px-1.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-200">
                            {suggested} new
                          </span>
                        ) : null}
                        <StepCheckNote check={s.check} count={count} />
                      </span>
                    </span>
                  </button>
                  {data.steps.length > 1 ? (
                    // Order, for the selected page or on hover: the order is the order people read in.
                    <span
                      className={`absolute top-3 right-3 items-center gap-0.5 rounded-md bg-white/95 p-0.5 shadow-sm ring-1 ring-slate-900/10 group-hover/step:flex group-focus-within/step:flex dark:bg-slate-900/95 dark:ring-white/10 hidden`}
                    >
                      <MoveButton
                        label={`Move ${s.title} up`}
                        disabled={busy || i === 0}
                        onClick={() => move(i, -1)}
                      >
                        <UpIcon />
                      </MoveButton>
                      <MoveButton
                        label={`Move ${s.title} down`}
                        disabled={busy || i === data.steps.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <DownIcon />
                      </MoveButton>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
        {/* Pinned at the sidebar's foot, as livedocuments' Contents ends on Add Slide. */}
        <div className="shrink-0 border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="optical-edges flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/20 dark:hover:text-brand-100"
          >
            <AddIcon />
            <span>Add Pages</span>
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1 border-slate-200 px-4 pt-5 pb-24 sm:px-6 lg:overflow-y-auto xl:order-3 xl:w-[28rem] xl:flex-none xl:border-l xl:px-5 2xl:w-[32rem] dark:border-slate-800">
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
              <span>Add Pages</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Wide, the page is in the middle under its own title; here it would say it twice. */}
              <h3 className="min-w-0 flex-1 truncate text-[17px] font-semibold text-slate-900 xl:sr-only dark:text-slate-50">
                {step.title}
              </h3>
              <SegmentedToggle<'questions' | 'read'>
                label="How this page is checked"
                value={step.check}
                onChange={(check) =>
                  run(() => apiChangeStep(who, documentId, courseId, step.id, check), setData)
                }
                options={[
                  {
                    value: 'questions',
                    label: 'Questions',
                    description: 'Learners answer questions on this page.',
                  },
                  {
                    value: 'read',
                    label: 'Confirm I’ve Read',
                    description: 'Learners confirm they read the page.',
                  },
                ]}
              />
              <Button
                variant="ghost"
                size="xs"
                className="ml-auto"
                aria-label={`Remove ${step.title} from the course`}
                onClick={() =>
                  // A page with questions asks first: its questions and their answers go with it.
                  questions.length ? setRemoving(step.id) : removeStep(step.id)
                }
              >
                <RemoveIcon />
              </Button>
            </div>
            {step.check === 'questions' ? (
              <>
                {questions.map((q, i) => (
                  <QuestionCard
                    key={q.id}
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
                          apiChangeQuestion(who, documentId, courseId, q.id, { status: 'live' }),
                        () => reload(),
                      )
                    }
                    onRemove={() =>
                      // A suggestion goes at once; a live question asks first, as its answers go too.
                      q.status === 'suggested' ? removeQuestion(q.id) : setDeleting(q)
                    }
                  />
                ))}
                {editing ? (
                  <QuestionEditor
                    key={editing.id ?? editing.draft.body.style}
                    initial={editing.draft}
                    people={people}
                    pageTitle={step.title}
                    quote={quote}
                    busy={busy}
                    onSave={save}
                    onCancel={() => setEditing(null)}
                  />
                ) : questions.length === 0 ? (
                  <NoQuestionsYet
                    pageTitle={step.title}
                    drafting={drafting}
                    canDraft={!busy}
                    onWrite={() => setGallery(true)}
                    onDraft={draftForMe}
                  />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={questions.length >= 10}
                      onClick={() => setGallery(true)}
                    >
                      <AddIcon />
                      <span>Add a Question</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      busy={drafting}
                      disabled={!drafting && (busy || questions.length >= 10)}
                      onClick={draftForMe}
                    >
                      {drafting ? <Spinner /> : <DraftIcon />}
                      <span>{drafting ? 'Drafting…' : 'Draft for Me'}</span>
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <p className="rounded-2xl bg-slate-50 px-5 py-4 text-[14px] text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                Learners read {step.title} and confirm they have. Switch to Questions to check what
                stuck.
              </p>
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
        <PagePickerDialog
          title="Add a Page"
          about="Pick a page from this knowledgebase. It joins the course at the end."
          confirmLabel="Add Page"
          pages={pickable}
          disabledReason={(p) => (inCourse.has(p.id) ? 'Already in this course' : undefined)}
          busy={busy}
          onPick={addPage}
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

function QuestionCard({
  q,
  number,
  busy,
  onEdit,
  onAdd,
  onRemove,
}: {
  q: BuilderQuestion;
  number: number;
  busy: boolean;
  onEdit: () => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const Icon = STYLE_ICONS[q.body.style];
  const suggested = q.status === 'suggested';
  const by =
    q.author.kind === 'ai'
      ? 'Drafted by AI'
      : q.author.kind === 'agent'
        ? `Suggested by ${q.author.name ?? 'an agent'}`
        : 'Suggested';
  return (
    <article
      aria-label={suggested ? `Suggested question: ${q.prompt}` : `Question ${number}: ${q.prompt}`}
      className={`rounded-2xl border bg-white p-4 dark:bg-slate-900 ${suggested ? 'border-dashed border-violet-300 dark:border-violet-400/50' : 'border-slate-200 dark:border-slate-700/70'}`}
    >
      <div className="flex items-center gap-2 text-[12px] text-slate-500 dark:text-slate-400">
        <span className="flex size-6 items-center justify-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Icon />
        </span>
        <span className="font-medium text-slate-600 dark:text-slate-300">
          {QUESTION_STYLE_NAMES[q.body.style]}
        </span>
        {suggested ? (
          <span className="ml-auto rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-200">
            {by}
          </span>
        ) : (
          <span className="ml-auto tabular-nums">{number}</span>
        )}
      </div>
      <p className="mt-2.5 text-[14px] leading-snug font-semibold text-pretty text-slate-900 dark:text-slate-50">
        {q.prompt}
      </p>
      <Answers q={q} />
      {q.explanation ? (
        <p className="mt-3 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Why: </span>
          {q.explanation}
        </p>
      ) : null}
      {q.passage ? (
        <blockquote className="mt-2 border-l border-slate-300 pl-3 text-[12.5px] leading-relaxed text-slate-500 italic dark:border-slate-600 dark:text-slate-400">
          {q.passage}
        </blockquote>
      ) : null}
      <div className="mt-3 flex justify-end gap-1.5">
        <Button variant="ghost" size="xs" disabled={busy} onClick={onRemove}>
          {suggested ? 'Dismiss' : 'Delete'}
        </Button>
        <Button variant="secondary" size="xs" disabled={busy} onClick={onEdit}>
          Edit
        </Button>
        {suggested ? (
          <Button variant="primary" size="xs" disabled={busy} onClick={onAdd}>
            Add to Course
          </Button>
        ) : null}
      </div>
    </article>
  );
}

const ANSWER = 'text-[13px] leading-snug text-slate-600 dark:text-slate-300';

/** The answers as a builder reads them: the right ones marked with a drawn tick, never a character. */
function Answers({ q }: { q: BuilderQuestion }) {
  const b = q.body;
  if (b.style === 'multiple_choice' || b.style === 'scenario' || b.style === 'spot_it') {
    const options = b.style === 'spot_it' ? b.passages : b.options;
    const right = new Set(b.style === 'spot_it' ? [b.correct] : b.correct);
    return (
      <ul className="mt-2.5 flex flex-col gap-1.5">
        {options.map((o) => (
          <li key={o.id} className="flex items-start gap-2">
            <RightMark right={right.has(o.id)} />
            <span
              className={
                right.has(o.id)
                  ? 'text-[13px] leading-snug font-medium text-emerald-800 dark:text-emerald-200'
                  : ANSWER
              }
            >
              {o.text}
              {right.has(o.id) ? <span className="sr-only"> (right)</span> : null}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (b.style === 'true_false')
    return (
      <div className="mt-2.5 flex gap-2">
        {[true, false].map((v) => (
          <span
            key={String(v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] ${b.correct === v ? 'border-emerald-500/60 bg-emerald-50 font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200' : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'}`}
          >
            {b.correct === v ? <RightMark right /> : null}
            {v ? 'True' : 'False'}
          </span>
        ))}
      </div>
    );
  if (b.style === 'put_in_order')
    return (
      <ol className="mt-2.5 flex flex-col gap-1.5">
        {b.items.map((item, i) => (
          <li key={item.id} className="flex items-start gap-2">
            <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
              {i + 1}
            </span>
            <span className={ANSWER}>{item.text}</span>
          </li>
        ))}
      </ol>
    );
  if (b.style === 'match_pairs')
    return (
      <dl className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5">
        {b.pairs.map((pair) => (
          <div key={pair.id} className="contents">
            <dt className="text-[13px] font-medium text-slate-800 dark:text-slate-100">
              {pair.left}
            </dt>
            <dd className={ANSWER}>{pair.right}</dd>
          </div>
        ))}
      </dl>
    );
  if (b.style === 'fill_the_gap')
    return (
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] text-slate-500 dark:text-slate-400">Accepts</span>
        {b.accepted.map((a) => (
          <span
            key={a}
            className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[12.5px] font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200"
          >
            {a}
          </span>
        ))}
      </div>
    );
  if (b.style === 'short_answer')
    return (
      <p className={`mt-2.5 ${ANSWER}`}>
        <span className="font-semibold text-slate-700 dark:text-slate-200">Model answer: </span>
        {b.model}
      </p>
    );
  if (b.style === 'sign_off')
    return (
      <p className={`mt-2.5 ${ANSWER}`}>
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          {b.signerName ?? 'Someone'} confirms:{' '}
        </span>
        {b.what}
      </p>
    );
  return null;
}

function RightMark({ right }: { right: boolean }) {
  return right ? (
    <span
      aria-hidden
      className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500"
    >
      <SmallTickIcon />
    </span>
  ) : (
    <span
      aria-hidden
      className="mt-px size-4 shrink-0 rounded-full border border-slate-300 dark:border-slate-600"
    />
  );
}

const AUDIENCE_CHOICES: { value: CourseAudience; label: string; line: string }[] = [
  {
    value: 'everyone',
    label: 'Everyone in the Team',
    line: 'Each person who can open this knowledgebase, now or later.',
  },
  { value: 'people', label: 'Chosen People', line: 'Only the people you pick below.' },
  {
    value: 'organisation',
    label: 'The Whole Organisation',
    line: 'Every team in your organisation, from their Inbox. Progress shows by team.',
  },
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
        <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-labelledby="learners-who">
          {AUDIENCE_CHOICES.map(({ value, label, line }) => {
            const on = audience === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={busy}
                onClick={() => {
                  setAudience(value);
                  // Chosen People waits for its people; the others save at once.
                  if (value !== 'people') change({ audience: value });
                }}
                className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left motion-safe:transition-colors motion-safe:duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${on ? 'border-brand-500 bg-brand-50/70 dark:border-brand-400 dark:bg-brand-500/10' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'}`}
              >
                <RadioDot on={on} />
                <span>
                  <span className="block text-[14px] font-semibold text-slate-900 dark:text-slate-50">
                    {label}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-slate-600 dark:text-slate-300">
                    {line}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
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
                        className={`flex size-4 shrink-0 items-center justify-center rounded border ${on ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-slate-900' : 'border-slate-300 dark:border-slate-600'}`}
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
      className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border ${on ? 'border-brand-600 dark:border-brand-400' : 'border-slate-300 dark:border-slate-600'}`}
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
      if (!res.ok) throw new Error(String(res.status));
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
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-[14px] text-slate-700 dark:text-slate-200">
          The results couldn’t be loaded.
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-4"
          onClick={() => {
            setResults(null);
            setTurn((t) => t + 1);
          }}
        >
          Try Again
        </Button>
      </div>
    );
  if (!ready)
    return (
      <div className="flex flex-col gap-3" aria-busy aria-label="Loading results">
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
        <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center dark:border-slate-700">
          <p className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">
            No one has started yet
          </p>
          <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">
            {data.course.state === 'open'
              ? 'Each person shows here as they start, with their answers.'
              : 'Open it to learners, and each person shows here as they start.'}
          </p>
        </div>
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
            {initialsOf(r.name)}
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
            <p className="text-[13px] text-slate-500 dark:text-slate-400">No answers yet.</p>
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
      {look[0]}
    </span>
  );
}

const PASS_MARKS = [60, 70, 80, 90, 100] as const;

function Settings({
  data,
  busy,
  change,
  onDelete,
}: {
  data: CourseResponse;
  busy: boolean;
  change: Change;
  onDelete: () => void;
}) {
  const { course } = data;
  const [title, setTitle] = useState(course.title);
  const [description, setDescription] = useState(course.description ?? '');
  const [confirming, setConfirming] = useState(false);
  // A pass mark set some other way (an agent, the CLI) still shows, as its own choice.
  const marks = PASS_MARKS.includes(course.passMark as (typeof PASS_MARKS)[number])
    ? [...PASS_MARKS]
    : [...PASS_MARKS, course.passMark].sort((a, b) => a - b);
  return (
    <div className="flex flex-col gap-4">
      <section className={`${CARD} flex flex-col gap-5`} aria-label="About the course">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">Name</span>
          <TextInput
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (!title.trim()) setTitle(course.title);
              else if (title.trim() !== course.title) change({ title: title.trim() });
            }}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
            Description{' '}
            <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
          </span>
          <TextArea
            rows={3}
            value={description}
            maxLength={500}
            placeholder="What learners will know by the end."
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => {
              if (description.trim() !== (course.description ?? ''))
                change({ description: description.trim() || null });
            }}
          />
        </label>
      </section>
      <section className={`${CARD} flex flex-col gap-5`} aria-label="Passing">
        <div className="flex flex-col gap-2">
          <span
            id="settings-pass"
            className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
          >
            Pass Mark
          </span>
          <div className="self-start">
            <SegmentedToggle<string>
              label="Pass Mark"
              value={String(course.passMark)}
              onChange={(v) => change({ passMark: Number(v) })}
              options={marks.map((m) => ({
                value: String(m),
                label: `${m}%`,
                description: `Learners pass with ${m}% of questions right.`,
              }))}
            />
          </div>
          <span className="text-[12.5px] text-slate-500 dark:text-slate-400">
            Unlimited tries; each question counts its latest answer.
          </span>
        </div>
        <div className="flex items-start gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-medium text-slate-900 dark:text-slate-50">
              AI Marks Short Answers
            </span>
            <span className="mt-0.5 block text-[13px] text-slate-600 dark:text-slate-300">
              With this knowledgebase’s AI. Off, they wait for you in Results.
            </span>
          </span>
          <Switch
            checked={course.aiMarking}
            disabled={busy}
            size="sm"
            label="AI Marks Short Answers"
            onChange={(aiMarking) => change({ aiMarking })}
          />
        </div>
      </section>
      <section className={CARD} aria-labelledby="settings-delete">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h3 id="settings-delete" className={CARD_TITLE}>
              Delete This Course
            </h3>
            <p className={CARD_LINE}>
              Its questions and everyone’s answers go too. The pages stay.
            </p>
          </div>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => setConfirming(true)}>
            Delete Course
          </Button>
        </div>
      </section>
      <ConfirmDialog
        open={confirming}
        title="Delete This Course?"
        message={`${course.title}, its questions and everyone’s answers are deleted. The pages stay in the knowledgebase. This cannot be undone.`}
        confirmLabel="Delete Course"
        onConfirm={() => {
          setConfirming(false);
          onDelete();
        }}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

/** What a page in the outline holds: its questions, or a read to confirm. None yet is said in amber. */
function StepCheckNote({ check, count }: { check: 'questions' | 'read'; count: number }) {
  if (check === 'read')
    return (
      <span className="text-slate-400 dark:text-slate-500">
        <ReadIcon />
        <span className="sr-only">Confirm I’ve Read</span>
      </span>
    );
  const words = count === 1 ? '1 question' : `${count} questions`;
  return (
    <span
      className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold tabular-nums ${count ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200'}`}
    >
      <span aria-hidden>{count}</span>
      <span className="sr-only">{count ? words : 'No questions yet'}</span>
    </span>
  );
}

function MoveButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className="grid size-6 place-items-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-30 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        {children}
      </button>
    </Tooltip>
  );
}
