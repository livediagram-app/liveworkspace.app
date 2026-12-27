'use client';

// Courses (docs/specs/030-knowledgebase/courses.md): the knowledgebase's fifth view. The overview is a shelf of course
// cards (CourseList); each card's Start or Continue opens the course to take it (Study), and an Editor's Edit opens it
// to change it (Build). The mode an open course was opened in is kept on this device, so Back and a reload land the same.
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@liveknowledge/ui';
import { ConfirmDialog } from '@liveworkspace/workbench/components/dialogs/ConfirmDialog';
import { KnowledgeViewHeader } from '@/components/ask/KnowledgeViewFrame';
import { useAskSession } from '@/components/ask/useAskSession';
import { useToast } from '@/hooks/ui/useToast';
import {
  apiAddStep,
  apiChangeCourse,
  apiCourses,
  apiCreateCourse,
  apiDeleteCourse,
  apiDuplicateCourse,
  courseFailureText,
} from '@/lib/api/courses';
import { publishCoursesToDo } from '@/lib/knowledge-ask/courses-to-do';
import { track } from '@/lib/telemetry';
import {
  courseOf,
  resultsAsked,
  showCourse,
  useAskedStep,
  useOpenCourse,
} from '@/lib/knowledge-ask/course-address';
import { type CourseProblemKind, problemOf } from './CourseProblem';
import { setCoursesMode, useCoursesMode, type CoursesMode } from '@/lib/knowledge-ask/courses-mode';
import {
  COURSE_DESCRIPTION_MAX,
  type CourseSummary,
  type CoursesResponse,
} from '@liveknowledge/api-schema';
import { AddIcon } from './course-icons';
import { CourseList, type CoursePanel } from './CourseList';
import { CourseLearn } from './CourseLearn';
import { CourseBuild } from './CourseBuild';
import { NewCourseDialog, type NewCourse } from './NewCourseDialog';

const COURSES_ABOUT =
  'Courses made from these pages: read each page, answer a few questions, and see who has finished.';

type ListState =
  | { status: 'loading' }
  | { status: 'ready'; data: CoursesResponse }
  | { status: 'failed'; kind: CourseProblemKind };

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

  // A card's Start or Edit: the course opens in that mode, remembered for Back and a reload.
  const [startPanel, setStartPanel] = useState<CoursePanel | undefined>();
  // A sign-off's Open Request (`&step=<id>`): the course in Study at that page, an Editor too. Read once, then
  // dropped from the address (courses.md "Where it shows").
  const askedStep = useAskedStep();
  const [startStep, setStartStep] = useState<string | null>(null);
  // Kept once the address drops it, so the course opens there whichever mode it mounts in.
  if (askedStep && askedStep !== startStep) setStartStep(askedStep);
  useEffect(() => {
    if (!askedStep) return;
    setCoursesMode('learn');
    const asked = courseOf(window.location.search);
    if (asked) showCourse(asked, { replace: true });
  }, [askedStep]);

  useEffect(() => {
    if (!who || !documentId || offline) return;
    const abort = new AbortController();
    apiCourses(who, documentId, abort.signal)
      .then((data) => {
        if (abort.signal.aborted) return;
        setList({ status: 'ready', data });
        publishCoursesToDo(documentId, data);
        // A link that asks for Results (`&panel=results`, from a team's Courses tab): an Editor lands in Build with
        // Results open; anyone else in Study. Read once, then dropped from the address.
        const asked = courseOf(window.location.search);
        if (asked && resultsAsked(window.location.search)) {
          if (data.builds) {
            setCoursesMode('build');
            setStartPanel('results');
          }
          showCourse(asked, { replace: true });
        }
      })
      .catch(
        (err: unknown) =>
          !abort.signal.aborted &&
          setList((held) =>
            held.status === 'ready' ? held : { status: 'failed', kind: problemOf(err) },
          ),
      );
    return () => abort.abort();
  }, [who, documentId, offline, turn]);

  const builds = list.status === 'ready' && list.data.builds;
  // The open course names the header; a moment's Course while the list is still on its way.
  const openCourse =
    list.status === 'ready' ? list.data.courses.find((c) => c.id === open) : undefined;
  const openTitle = openCourse?.title || 'Course';
  const shownMode: CoursesMode = builds ? mode : 'learn';

  // Preview as a Learner: Study with nothing kept, for this visit only.
  const [previewing, setPreviewing] = useState(false);
  const enter = (id: string, next: CoursesMode, panel?: CoursePanel, preview = false) => {
    setCoursesMode(next);
    setStartPanel(panel);
    setPreviewing(preview);
    setOpen(id);
    track(
      'UI',
      'Used',
      preview ? 'CoursePreviewed' : next === 'build' ? 'CourseEdited' : 'CourseStudied',
    );
  };
  const [deleting, setDeleting] = useState<CourseSummary | null>(null);

  const [naming, setNaming] = useState(false);
  const [making, setMaking] = useState(false);

  // Made, then its basics set, then opened in Build: one step for the person.
  const create = async (basics: NewCourse) => {
    if (!who || !documentId) return;
    setMaking(true);
    let made: string | null = null;
    // A new course opens in Build, where its questions are written.
    const openMade = (id: string) => {
      setNaming(false);
      refresh();
      setCoursesMode('build');
      setStartPanel(undefined);
      setOpen(id);
    };
    try {
      made = (await apiCreateCourse(who, documentId, basics.title, basics.description)).course.id;
      const { audience, people, dueAt, passMark } = basics;
      await apiChangeCourse(who, documentId, made, {
        ...(audience ? { audience } : {}),
        ...(audience === 'people' ? { people } : {}),
        passMark,
        ...(dueAt ? { dueAt } : {}),
      });
      // Its pages, in the order picked: one after another, so the order holds.
      for (const tab of basics.pages) await apiAddStep(who, documentId, made, tab);
      track('UI', 'Used', 'CourseCreated');
      openMade(made);
    } catch (err) {
      // Already made: it opens as far as it got, since Create again would make a second one.
      if (made) {
        toast.error(
          'The course was made, but not all of its pages and settings were saved. Check them here.',
        );
        openMade(made);
      } else toast.error(courseFailureText(err));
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
        // An open course's description stands under its name, changed there in Build as the name is.
        about={open ? (openCourse?.description ?? '') : COURSES_ABOUT}
        aboutMax={COURSE_DESCRIPTION_MAX}
        onAboutChange={
          open && builds && who && documentId
            ? (description: string) =>
                void apiChangeCourse(who, documentId, open, { description: description || null })
                  .then(() => refresh())
                  .catch((err: unknown) => toast.error(courseFailureText(err)))
            : undefined
        }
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
        {builds && !open ? (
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
              startPanel={startPanel}
              actionsSlot={actionsSlot}
              session={session}
              courseId={open}
              onChanged={refresh}
              onBack={() => setOpen(null)}
            />
          ) : (
            <CourseLearn
              key={`${open}:${previewing}`}
              session={session}
              courseId={open}
              startStep={askedStep ?? startStep ?? undefined}
              preview={previewing}
              onBackToEdit={builds ? () => enter(open, 'build') : undefined}
              onBack={() => setOpen(null)}
            />
          )
        ) : (
          <CourseList
            state={list}
            actions={{
              onStudy: (id) => enter(id, 'learn'),
              onEdit: (id, panel) => enter(id, 'build', panel),
              onCreate: () => setNaming(true),
              onRetry: refresh,
              onSetState: (course, state) => {
                if (!who || !documentId) return;
                void apiChangeCourse(who, documentId, course.id, { state })
                  .then(() => {
                    track(
                      'UI',
                      'Used',
                      state === 'open' ? 'CourseOpenedToLearners' : 'CourseMovedToDraft',
                    );
                    toast.success(
                      state === 'open'
                        ? `${course.title} is open to learners.`
                        : `${course.title} is a Draft again.`,
                    );
                    refresh();
                  })
                  .catch((err: unknown) => toast.error(courseFailureText(err)));
              },
              onDelete: setDeleting,
              onPreview: (id) => enter(id, 'learn', undefined, true),
              onDuplicate: (course) => {
                if (!who || !documentId) return;
                void apiDuplicateCourse(who, documentId, course.id)
                  .then((made) => {
                    track('UI', 'Used', 'CourseDuplicated');
                    toast.success(`${made.course.title} made as a Draft.`);
                    refresh();
                    enter(made.course.id, 'build');
                  })
                  .catch((err: unknown) => toast.error(courseFailureText(err)));
              },
              onCopyLink: (course) => {
                const url = new URL(window.location.href);
                url.search = '';
                url.hash = '';
                url.searchParams.set('view', 'courses');
                url.searchParams.set('course', course.id);
                void navigator.clipboard
                  .writeText(url.toString())
                  .then(() => {
                    track('UI', 'Copied', 'CourseLink');
                    toast.success('Link copied.');
                  })
                  .catch(() => toast.error('The link couldn’t be copied.'));
              },
            }}
          />
        )}
      </div>
      {/* Bottom right: an open course's parts (its own switch, put here by CourseBuild), then Learn or Build. */}
      <div className="pointer-events-none absolute right-4 bottom-4 z-[var(--z-panel)] flex items-center gap-2">
        <div ref={setPartsSlot} className="contents" />
      </div>
      {naming ? (
        <NewCourseDialog
          busy={making}
          choices={list.status === 'ready' ? list.data.audiences : undefined}
          onCreate={(basics) => void create(basics)}
          onClose={() => setNaming(false)}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.title || 'This Course'}?`}
        message={
          // An Open course can be hidden instead; a Draft already is.
          deleting?.state === 'open'
            ? 'Its questions and everyone’s answers are deleted. The pages stay in the knowledgebase. This cannot be undone. To hide it from learners and keep it, use Move to Draft instead.'
            : 'Its questions and everyone’s answers are deleted. The pages stay in the knowledgebase. This cannot be undone.'
        }
        confirmLabel="Delete Course"
        onConfirm={() => {
          const course = deleting;
          setDeleting(null);
          if (!course || !who || !documentId) return;
          void apiDeleteCourse(who, documentId, course.id)
            .then(() => {
              track('UI', 'Used', 'CourseDeleted');
              toast.success(`${course.title} deleted.`);
              refresh();
            })
            .catch((err: unknown) => toast.error(courseFailureText(err)));
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
