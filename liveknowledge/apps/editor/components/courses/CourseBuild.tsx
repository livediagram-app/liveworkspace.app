'use client';

// Building a course (docs/specs/030-knowledgebase/courses.md "Study and Build"): four tabs. Content holds the pages in
// order and each page's questions, with Add a Question (the gallery) and Draft for Me; Learners who it is for and when
// it is due; Results each person's progress and answers, with Export; Configure its pass mark, AI marking,
// Open or Draft, and Delete. Questions an agent or the AI drafted wait as suggestions to Add or Dismiss.
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useCallback, useEffect, useRef, useState, useId, type ReactElement } from 'react';
import { type BuilderQuestion, type CourseResponse } from '@liveknowledge/api-schema';
import { Button } from '@liveknowledge/ui';
import type { AskSession } from '@/components/ask/useAskSession';
import { useToast } from '@/hooks/ui/useToast';
import { apiChangeCourse, apiCourse, apiRemindCourse, courseFailureText } from '@/lib/api/courses';
import { track } from '@/lib/telemetry';
import type { HelpArticleKey } from '@/lib/help-articles';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { LearnersClusterIcon, ResultsClusterIcon, SettingsClusterIcon } from './course-icons';
import { createPortal } from 'react-dom';
import { PopoverOrSheet } from '@liveworkspace/workbench/components/primitives/PopoverOrSheet';
import { HeaderCloseWell } from '@liveworkspace/ui';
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
import { CourseProblem, type CourseProblemKind, problemOf } from './CourseProblem';
import type { Change, Run } from './course-build-parts';
import { Content } from './CourseBuildContent';
import { Learners } from './CourseLearners';
import { Results } from './CourseResults';
import { Settings } from './CourseSettings';

type Panel = 'learners' | 'results' | 'settings';

// Each opens as a popover wearing the hero band with art of its own (dialog-hero-header.md "the popovers").
const PANELS: {
  value: Panel;
  label: string;
  tip: string;
  width: number;
  art: HeroArt;
  /** Its Help, the article that explains it. */
  help: HelpArticleKey;
  Icon: () => ReactElement;
}[] = [
  {
    value: 'learners',
    label: 'Learners',
    tip: 'Who the course is for, and when it is due.',
    width: 440,
    art: courseLearnersHeroArt,
    help: 'assigningACourse',
    Icon: LearnersClusterIcon,
  },
  {
    value: 'results',
    label: 'Results',
    tip: 'Who has started and passed, and their answers.',
    width: 560,
    art: courseResultsHeroArt,
    help: 'assigningACourse',
    Icon: ResultsClusterIcon,
  },
  {
    value: 'settings',
    label: 'Configure',
    tip: 'Pass mark and AI marking.',
    width: 440,
    art: courseSettingsHeroArt,
    help: 'buildingACourse',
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
  const run: Run = (action, after, failed) => {
    setBusy(true);
    action()
      .then(async (result) => {
        await after?.(result);
      })
      .catch((err: unknown) => {
        toast.error(courseFailureText(err));
        failed?.();
        // What someone else changed meanwhile is the likeliest reason: show the course as it is now, so trying again
        // works on that. Quiet, as the failure is already said.
        void apiCourse(who, documentId, courseId, true)
          .then(setData)
          .catch(() => undefined);
      })
      .finally(() => setBusy(false));
  };

  const change: Change = (c, after, failed) =>
    run(
      () => apiChangeCourse(who, documentId, courseId, c),
      (d) => {
        setData(d);
        onChanged();
        after?.();
      },
      failed,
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
                // The title and its line stop short of the art in the bottom right and the Help and close above it.
                className="max-sm:pr-[7rem] sm:pr-[7.5rem]"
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
              {/* The Help and close pill, centred on the band's row with a hero header's inset, as Learn's close; last
                  in the DOM, so opening focuses the panel's first control. */}
              <div className="absolute right-4 top-7 sm:right-6">
                <HeaderCloseWell
                  help={<HelpArticleLink article={openPanel!.help} variant="header" />}
                  onClose={() => setPanel(null)}
                />
              </div>
            </div>
          )}
        </PopoverOrSheet>
      ) : null}
    </div>
  );
}
