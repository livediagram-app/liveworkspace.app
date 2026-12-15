'use client';

// Courses (docs/specs/030-knowledgebase/courses.md): the knowledgebase's fifth view. Learn is everyone's default,
// Editors included (every team member is an Editor, so most people who can build mostly take courses); an Editor
// switches to Build in the header, remembered on this device. Learn lists my courses and opens one to take it page by
// page; Build lists every course, Drafts too, and opens one to change it.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { Button, Tooltip } from '@liveknowledge/ui';
import { KnowledgeViewHeader } from '@/components/ask/KnowledgeViewFrame';
import { useAskSession } from '@/components/ask/useAskSession';
import { useToast } from '@/hooks/ui/useToast';
import { apiChangeCourse, apiCourses, apiCreateCourse, courseFailureText } from '@/lib/api/courses';
import { track } from '@/lib/telemetry';
import { showCourse, useOpenCourse } from '@/lib/knowledge-ask/course-address';
import { setCoursesMode, useCoursesMode, type CoursesMode } from '@/lib/knowledge-ask/courses-mode';
import type { CoursesResponse } from '@liveknowledge/api-schema';
import { AddIcon, BuildIcon, LearnIcon } from './course-icons';
import { CourseList } from './CourseList';
import { CourseLearn } from './CourseLearn';
import { CourseBuild } from './CourseBuild';
import { NewCourseDialog, type NewCourse } from './NewCourseDialog';

const COURSES_ABOUT =
  'Courses made from these pages: read each page, answer a few questions, and see who has finished.';

type ListState =
  { status: 'loading' } | { status: 'ready'; data: CoursesResponse } | { status: 'failed' };

export function CoursesView() {
  const session = useAskSession();
  const toast = useToast();
  const mode = useCoursesMode();
  // Where an open course puts its own controls: its parts beside Learn or Build, Open to Learners in the header.
  const [partsSlot, setPartsSlot] = useState<HTMLDivElement | null>(null);
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);
  const open = useOpenCourse();
  const setOpen = (id: string | null) => showCourse(id);
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const [turn, setTurn] = useState(0);
  const refresh = useCallback(() => setTurn((t) => t + 1), []);

  const who = session?.who;
  const documentId = session?.documentId;
  const offline = session?.rights.askOff === 'offline';

  useEffect(() => {
    if (!who || !documentId || offline) return;
    const abort = new AbortController();
    apiCourses(who, documentId, abort.signal)
      .then((data) => !abort.signal.aborted && setList({ status: 'ready', data }))
      .catch(
        () =>
          !abort.signal.aborted &&
          setList((held) => (held.status === 'ready' ? held : { status: 'failed' })),
      );
    return () => abort.abort();
  }, [who, documentId, offline, turn]);

  const builds = list.status === 'ready' && list.data.builds;
  // The open course names the header; a moment's Course while the list is still on its way.
  const openTitle =
    (list.status === 'ready' && list.data.courses.find((c) => c.id === open)?.title) || 'Course';
  const shownMode: CoursesMode = builds ? mode : 'learn';

  const setMode = (next: CoursesMode) => {
    setCoursesMode(next);
    refresh();
    track('UI', 'Used', next === 'build' ? 'CoursesBuildMode' : 'CoursesLearnMode');
  };

  const [naming, setNaming] = useState(false);
  const [making, setMaking] = useState(false);

  // Made, then its basics set, then opened in Build: one step for the person.
  const create = async (basics: NewCourse) => {
    if (!who || !documentId) return;
    setMaking(true);
    try {
      const made = await apiCreateCourse(who, documentId, basics.title, basics.description);
      const { audience, dueAt, passMark } = basics;
      const settled = await apiChangeCourse(who, documentId, made.course.id, {
        audience,
        passMark,
        ...(dueAt ? { dueAt } : {}),
      });
      track('UI', 'Used', 'CourseCreated');
      setNaming(false);
      refresh();
      setOpen(settled.course.id);
    } catch (err) {
      toast.error(courseFailureText(err));
    } finally {
      setMaking(false);
    }
  };

  if (!session) return null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <KnowledgeViewHeader
        title={open ? openTitle : 'Courses'}
        onRename={
          open && builds && who && documentId
            ? (title: string) =>
                void apiChangeCourse(who, documentId, open, { title })
                  .then(() => refresh())
                  .catch((err: unknown) => toast.error(courseFailureText(err)))
            : undefined
        }
        about={COURSES_ABOUT}
        back={
          open
            ? {
                to: 'Courses',
                description: 'Returns to every course.',
                onBack: () => {
                  setOpen(null);
                  refresh();
                },
              }
            : undefined
        }
      >
        {shownMode === 'build' && !open ? (
          <Button variant="primary" size="xs" onClick={() => setNaming(true)}>
            <AddIcon />
            <span>New Course</span>
          </Button>
        ) : null}
        <div ref={setActionsSlot} className="contents" />
      </KnowledgeViewHeader>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {offline ? (
          <p className="mx-auto max-w-xl px-6 py-16 text-center text-sm text-slate-600 dark:text-slate-300">
            Courses need the knowledgebase online. This one is kept in this browser only.
          </p>
        ) : open ? (
          shownMode === 'build' ? (
            <CourseBuild
              key={open}
              partsSlot={partsSlot}
              actionsSlot={actionsSlot}
              session={session}
              courseId={open}
              onDeleted={() => {
                setOpen(null);
                refresh();
              }}
              onChanged={refresh}
            />
          ) : (
            <CourseLearn key={open} session={session} courseId={open} />
          )
        ) : (
          <CourseList
            state={list}
            mode={shownMode}
            onOpen={setOpen}
            onCreate={() => setNaming(true)}
            onRetry={refresh}
          />
        )}
      </div>
      {/* Bottom right: an open course's parts (its own switch, put here by CourseBuild), then Learn or Build. */}
      <div className="pointer-events-none absolute right-4 bottom-4 z-[var(--z-panel)] flex items-center gap-2">
        <div ref={setPartsSlot} className="contents" />
        {builds ? (
          <FloatingSwitch<CoursesMode>
            label="Mode"
            value={shownMode}
            onChange={setMode}
            options={MODES}
          />
        ) : null}
      </div>
      {naming ? (
        <NewCourseDialog
          busy={making}
          onCreate={(basics) => void create(basics)}
          onClose={() => setNaming(false)}
        />
      ) : null}
    </div>
  );
}

/** A floating switch in the view's bottom right, as livediagram's zoom controls float on its canvas: the same
 *  surface, height and press states, so it reads as part of the family (courses.md "Learn and Build"). */
export function FloatingSwitch<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; tip: string; Icon?: () => ReactElement }[];
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="pointer-events-auto flex animate-fade-in items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
    >
      {options.map(({ value: v, label: name, tip, Icon }) => {
        const on = value === v;
        return (
          <Tooltip key={v} label={tip}>
            <button
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(v)}
              className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-brand-600 ${on ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-100' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'}`}
            >
              {Icon ? <Icon /> : null}
              <span>{name}</span>
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}

const MODES: { value: CoursesMode; label: string; tip: string; Icon: () => ReactElement }[] = [
  { value: 'learn', label: 'Learn', tip: 'Take the courses assigned to you.', Icon: LearnIcon },
  {
    value: 'build',
    label: 'Build',
    tip: 'Make and change courses, and see who has finished.',
    Icon: BuildIcon,
  },
];
