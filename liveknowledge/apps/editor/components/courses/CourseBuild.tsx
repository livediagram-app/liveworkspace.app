'use client';

// Building a course (docs/specs/030-knowledgebase/courses.md "Learn and Build"): four tabs. Content holds the pages in
// order and each page's questions, with Add a Question (the gallery) and Draft for Me; Learners who it is for and when
// it is due; Results each person's progress and answers, with Export; Settings its title, pass mark, AI marking,
// Open or Draft, and Delete. Questions an agent or the AI drafted wait as suggestions to Add or Dismiss.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  QUESTION_STYLE_NAMES,
  type BuilderQuestion,
  type CourseAudience,
  type CourseChange,
  type CourseResponse,
  type CourseResultsResponse,
  type QuestionStyle,
} from '@liveknowledge/api-schema';
import { Button, SegmentedToggle } from '@liveknowledge/ui';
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
import { AddIcon, DraftIcon, ExportIcon, RemoveIcon, STYLE_ICONS } from './course-icons';
import { ProgressBar, StatusPill, dayText } from './course-parts';
import { NoQuestionsYet } from './NoQuestionsYet';
import { QuestionEditor, emptyBody, type QuestionDraft } from './QuestionEditor';

type Tab = 'content' | 'learners' | 'results' | 'settings';

export function CourseBuild({
  session,
  courseId,
  onDeleted,
  onChanged,
}: {
  session: AskSession;
  courseId: string;
  onDeleted: () => void;
  // A change the list shows too (its title in the header, Draft or Open).
  onChanged: () => void;
}) {
  const { who, documentId } = session;
  const toast = useToast();
  const [data, setData] = useState<CourseResponse | null>(null);
  const [tab, setTab] = useState<Tab>('content');
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="px-4 py-5 sm:px-6">
      {/* The header names the course; here, its parts and whether it is open. */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 overflow-x-auto">
          <SegmentedToggle<Tab>
            label="Course"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'content', label: 'Content', description: 'The pages and their questions.' },
              {
                value: 'learners',
                label: 'Learners',
                description: 'Who the course is for, and when it is due.',
              },
              {
                value: 'results',
                label: 'Results',
                description: 'Who has started and passed, and their answers.',
              },
              {
                value: 'settings',
                label: 'Settings',
                description: 'Title, pass mark, AI marking and more.',
              },
            ]}
          />
        </div>
        <StatusPill status={course.state === 'draft' ? 'draft' : 'open'} />
        {course.state === 'draft' ? (
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() =>
              change({ state: 'open' }, () =>
                toast.success(`${course.title} is open. Its learners can take it now.`),
              )
            }
          >
            Open Course
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => change({ state: 'draft' })}
          >
            Back to Draft
          </Button>
        )}
      </div>
      <div className="mt-5">
        {tab === 'content' ? (
          <Content
            session={session}
            data={data}
            busy={busy}
            run={run}
            reload={load}
            setData={setData}
          />
        ) : tab === 'learners' ? (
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
                  toast.success('Asked again. Everyone not yet passed has it in their Inbox.');
                },
              )
            }
          />
        ) : tab === 'results' ? (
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

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <aside
        className="lg:sticky lg:top-5 lg:w-[17rem] lg:shrink-0"
        aria-label="Pages in this course"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700/70 dark:bg-slate-900">
          <p className="px-1.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
            Pages ({data.steps.length})
          </p>
          <ol className="flex flex-col gap-0.5">
            {data.steps.map((s, i) => {
              const count = (data.questions as BuilderQuestion[]).filter(
                (q) => q.step === s.id && q.status === 'live',
              ).length;
              const suggested = (data.questions as BuilderQuestion[]).filter(
                (q) => q.step === s.id && q.status === 'suggested',
              ).length;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-current={s.id === step?.id ? 'true' : undefined}
                    onClick={() => {
                      setSelected(s.id);
                      setEditing(null);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[13px] ${s.id === step?.id ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-500/15 dark:text-brand-100' : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60'}`}
                  >
                    <span className="w-4 text-center text-[11px] text-slate-400">{i + 1}</span>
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
                    <span className="text-[11px] text-slate-400">
                      {s.check === 'read' ? 'Read' : `${count} Q`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <Button
            variant="secondary"
            size="xs"
            className="mt-2 w-full"
            onClick={() => setPicking(true)}
          >
            <AddIcon />
            <span>Add Pages</span>
          </Button>
        </div>
      </aside>
      <div className="min-w-0 flex-1 xl:order-3 xl:w-[28rem] xl:flex-none 2xl:w-[32rem]">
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
              <h3 className="min-w-0 flex-1 truncate text-[17px] font-semibold text-slate-900 dark:text-slate-50">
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
                aria-label={`Remove ${step.title} from the course`}
                onClick={() =>
                  run(
                    () => apiRemoveStep(who, documentId, courseId, step.id),
                    (d) => {
                      setData(d);
                      setSelected(d.steps[0]?.id ?? null);
                    },
                  )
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
                      run(
                        () => apiRemoveQuestion(who, documentId, courseId, q.id),
                        () => reload(),
                      )
                    }
                  />
                ))}
                {editing ? (
                  <QuestionEditor
                    key={editing.id ?? editing.draft.body.style}
                    initial={editing.draft}
                    people={people}
                    pageTitle={step.title}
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
          className="hidden min-w-0 flex-1 xl:order-2 xl:sticky xl:top-5 xl:block xl:max-h-[calc(100dvh-10rem)] xl:overflow-y-auto"
        >
          <StepPage session={session} tab={step.tab} title={step.title} />
        </aside>
      ) : null}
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
        ? `From ${q.author.name ?? 'an agent'}`
        : null;
  return (
    <article
      className={`rounded-2xl border bg-white p-4 dark:bg-slate-900 ${suggested ? 'border-violet-300 border-dashed dark:border-violet-400/50' : 'border-slate-200 dark:border-slate-700/70'}`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Icon />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
            {suggested ? 'Suggestion' : `Question ${number}`} · {QUESTION_STYLE_NAMES[q.body.style]}
            {by ? (
              <span className="normal-case tracking-normal text-violet-700 dark:text-violet-300">
                {by}
              </span>
            ) : null}
          </p>
          <p className="mt-1 text-[14px] font-medium text-slate-900 dark:text-slate-50">
            {q.prompt}
          </p>
          <Answers q={q} />
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        {suggested ? (
          <Button variant="primary" size="xs" disabled={busy} onClick={onAdd}>
            Add
          </Button>
        ) : null}
        <Button variant="secondary" size="xs" disabled={busy} onClick={onEdit}>
          Edit
        </Button>
        <Button variant="ghost" size="xs" disabled={busy} onClick={onRemove}>
          {suggested ? 'Dismiss' : 'Delete'}
        </Button>
      </div>
    </article>
  );
}

/** The answers, the right ones ticked, as a builder reads them. */
function Answers({ q }: { q: BuilderQuestion }) {
  const b = q.body;
  const line = 'mt-1 text-[13px] text-slate-600 dark:text-slate-300';
  if (b.style === 'multiple_choice' || b.style === 'scenario' || b.style === 'spot_it') {
    const options = b.style === 'spot_it' ? b.passages : b.options;
    const right = new Set(b.style === 'spot_it' ? [b.correct] : b.correct);
    return (
      <ul className="mt-2 flex flex-col gap-1">
        {options.map((o) => (
          <li
            key={o.id}
            className={`text-[13px] ${right.has(o.id) ? 'font-medium text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'}`}
          >
            {right.has(o.id) ? '✓ ' : '• '}
            {o.text}
          </li>
        ))}
      </ul>
    );
  }
  if (b.style === 'true_false')
    return <p className={line}>Answer: {b.correct ? 'True' : 'False'}</p>;
  if (b.style === 'put_in_order')
    return <p className={line}>{b.items.map((i) => i.text).join(' → ')}</p>;
  if (b.style === 'match_pairs')
    return <p className={line}>{b.pairs.map((p) => `${p.left} = ${p.right}`).join(' · ')}</p>;
  if (b.style === 'fill_the_gap') return <p className={line}>Accepts: {b.accepted.join(', ')}</p>;
  if (b.style === 'short_answer') return <p className={line}>Model answer: {b.model}</p>;
  if (b.style === 'sign_off')
    return (
      <p className={line}>
        {b.signerName ?? 'Someone'} confirms: {b.what}
      </p>
    );
  return null;
}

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
  const [chosen, setChosen] = useState<string[]>(course.people ?? []);
  const due = course.dueAt ? new Date(course.dueAt).toISOString().slice(0, 10) : '';
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-900">
        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">
          Who should take it?
        </h3>
        <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Audience">
          {(
            [
              ['everyone', 'Everyone', 'Every member of the team.'],
              ['people', 'Chosen People', 'Only the people you pick.'],
              [
                'organisation',
                'The Organisation',
                'Every member of every team in your organisation.',
              ],
            ] as [CourseAudience, string, string][]
          ).map(([value, label, line]) => (
            <label
              key={value}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 ${course.audience === value ? 'border-brand-500 bg-brand-50/60 dark:border-brand-400 dark:bg-brand-500/10' : 'border-slate-200 dark:border-slate-700'}`}
            >
              <input
                type="radio"
                name="audience"
                className="mt-1"
                checked={course.audience === value}
                disabled={busy}
                onChange={() => {
                  if (value !== 'people') change({ audience: value });
                  else if (chosen.length) change({ audience: 'people', people: chosen });
                }}
              />
              <span>
                <span className="block text-[14px] font-medium text-slate-900 dark:text-slate-50">
                  {label}
                </span>
                <span className="block text-[13px] text-slate-600 dark:text-slate-300">{line}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-1.5">
          <p className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
            Chosen People
          </p>
          {people.map((p) => (
            <label
              key={p.id}
              className="flex items-center gap-2 text-[14px] text-slate-800 dark:text-slate-100"
            >
              <input
                type="checkbox"
                checked={chosen.includes(p.id)}
                onChange={(e) =>
                  setChosen((c) => (e.target.checked ? [...c, p.id] : c.filter((x) => x !== p.id)))
                }
              />
              {p.name}
            </label>
          ))}
          <Button
            variant="secondary"
            size="xs"
            className="mt-2 self-start"
            disabled={busy || chosen.length === 0}
            onClick={() => change({ audience: 'people', people: chosen })}
          >
            Assign to {chosen.length} {chosen.length === 1 ? 'Person' : 'People'}
          </Button>
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-900">
        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">Due date</h3>
        <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">
          After it, anyone not yet passed shows as Overdue.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <input
            type="date"
            defaultValue={due}
            aria-label="Due date"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[14px] dark:border-slate-700 dark:bg-slate-900"
            onChange={(e) =>
              change({ dueAt: e.target.value ? Date.parse(`${e.target.value}T17:00:00`) : null })
            }
          />
          {course.dueAt ? (
            <Button variant="ghost" size="xs" onClick={() => change({ dueAt: null })}>
              No Due Date
            </Button>
          ) : null}
        </div>
      </section>
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-700/70 dark:bg-slate-900">
        <div className="flex-1">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">
            In their Inbox
          </h3>
          <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">
            {course.state === 'open'
              ? 'Everyone it is for has it in their Inbox until they pass. Remind asks them again.'
              : 'Opening the course puts it in the Inbox of everyone it is for.'}
          </p>
          <p className="mt-2 text-[13px] text-slate-500 dark:text-slate-400">
            {course.counts.assigned} assigned · {course.counts.started} started ·{' '}
            {course.counts.passed} passed
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy || course.state !== 'open'}
          onClick={onRemind}
        >
          Remind
        </Button>
      </section>
    </div>
  );
}

function Results({ session, data }: { session: AskSession; data: CourseResponse }) {
  const { who, documentId } = session;
  const toast = useToast();
  const courseId = data.course.id;
  const [results, setResults] = useState<CourseResultsResponse | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    apiCourseResults(who, documentId, courseId)
      .then(setResults)
      .catch((err) => toast.error(courseFailureText(err)));
  }, [who, documentId, courseId, toast, turn]);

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

  const waiting = useMemo(() => {
    if (!results) return [];
    const shortAnswers = new Map(
      results.questions.filter((q) => q.body.style === 'short_answer').map((q) => [q.id, q]),
    );
    return results.rows.flatMap((r) =>
      Object.entries(r.answers)
        .filter(([qid, a]) => a.mark === 'waiting' && shortAnswers.has(qid))
        .map(([qid, a]) => ({
          person: r.person,
          name: r.name,
          question: shortAnswers.get(qid)!,
          text: a.text ?? '',
        })),
    );
  }, [results]);

  if (!results)
    return <div className="h-40 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/60" />;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-slate-600 dark:text-slate-300">
          {results.rows.filter((r) => r.passed).length} of {results.rows.length} passed · pass mark{' '}
          {data.course.passMark}%
        </p>
        <Button variant="secondary" size="xs" onClick={() => void exportCsv()}>
          <ExportIcon />
          <span>Export CSV</span>
        </Button>
      </div>
      {waiting.length ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-400/30 dark:bg-amber-500/10">
          <h3 className="text-[14px] font-semibold text-slate-900 dark:text-slate-50">
            To mark ({waiting.length})
          </h3>
          <ul className="mt-2 flex flex-col gap-3">
            {waiting.map((w) => (
              <li
                key={`${w.person}:${w.question.id}`}
                className="rounded-xl bg-white p-3 dark:bg-slate-900"
              >
                <p className="text-[12px] text-slate-500">
                  {w.name} · {w.question.prompt}
                </p>
                <p className="mt-1 text-[14px] text-slate-900 dark:text-slate-50">“{w.text}”</p>
                <div className="mt-2 flex gap-2">
                  {(['right', 'wrong'] as const).map((mark) => (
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
                      {mark === 'right' ? 'Right' : 'Wrong'}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700/70">
        <table className="w-full min-w-[560px] text-left text-[13px]">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.06em] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Person</th>
              <th className="px-4 py-2.5 font-semibold">Progress</th>
              <th className="px-4 py-2.5 font-semibold">Score</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
            {results.rows.map((r) => (
              <tr key={r.person}>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2">
                    <span
                      className="h-6 w-6 shrink-0 rounded-full"
                      style={{ background: r.color ?? '#94a3b8' }}
                      aria-hidden
                    />
                    <span className="font-medium text-slate-900 dark:text-slate-50">{r.name}</span>
                    {!r.assigned ? (
                      <span className="text-[11px] text-slate-400">not assigned</span>
                    ) : null}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2">
                    <ProgressBar done={r.done} total={r.total} passed={!!r.passed} />
                    <span className="whitespace-nowrap text-slate-500">
                      {r.done} of {r.total}
                    </span>
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                  {r.score !== undefined ? `${r.score}%` : '—'}
                </td>
                <td className="px-4 py-3">
                  {r.passed ? (
                    <span className="text-emerald-700 dark:text-emerald-300">
                      Passed {dayText(r.passed)}
                    </span>
                  ) : r.started ? (
                    <span className="text-slate-600 dark:text-slate-300">
                      Started {dayText(r.started)}
                    </span>
                  ) : (
                    <span className="text-slate-400">Not started</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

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
  const [passMark, setPassMark] = useState(String(course.passMark));
  const [confirming, setConfirming] = useState(false);
  const input =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[14px] text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-900">
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
            Title
          </span>
          <input
            className={input}
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== course.title) change({ title: title.trim() });
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
            Description
          </span>
          <textarea
            className={input}
            rows={3}
            value={description}
            maxLength={500}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => {
              if (description !== (course.description ?? ''))
                change({ description: description.trim() || null });
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
            Pass mark (%)
          </span>
          <input
            className={`${input} w-28`}
            type="number"
            min={0}
            max={100}
            value={passMark}
            onChange={(e) => setPassMark(e.target.value)}
            onBlur={() => {
              if (Number(passMark) !== course.passMark)
                change({ passMark: Math.max(0, Math.min(100, Math.round(Number(passMark) || 0))) });
            }}
          />
        </label>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1"
            checked={course.aiMarking}
            disabled={busy}
            onChange={(e) => change({ aiMarking: e.target.checked })}
          />
          <span>
            <span className="block text-[14px] font-medium text-slate-900 dark:text-slate-50">
              AI marks Short Answers
            </span>
            <span className="block text-[13px] text-slate-600 dark:text-slate-300">
              Using this knowledgebase’s AI. Off, you mark them in Results.
            </span>
          </span>
        </label>
      </section>
      <section className="rounded-2xl border border-red-200 bg-white p-5 dark:border-red-400/30 dark:bg-slate-900">
        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">
          Delete this course
        </h3>
        <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">
          Its questions and everyone’s answers go too. The pages stay.
        </p>
        {confirming ? (
          <div className="mt-3 flex gap-2">
            <Button
              variant="solid"
              size="xs"
              className="bg-red-600 hover:bg-red-700"
              disabled={busy}
              onClick={onDelete}
            >
              Delete Course
            </Button>
            <Button variant="ghost" size="xs" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            size="xs"
            className="mt-3"
            onClick={() => setConfirming(true)}
          >
            Delete…
          </Button>
        )}
      </section>
    </div>
  );
}
