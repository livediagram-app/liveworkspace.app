'use client';

// Courses (docs/specs/030-knowledgebase/courses.md): the knowledgebase's fifth view. Learn is everyone's default,
// Editors included (every team member is an Editor, so most people who can build mostly take courses); an Editor
// switches to Build in the header, remembered on this device. Learn lists my courses and opens one to take it page by
// page; Build lists every course, Drafts too, and opens one to change it.
import { useCallback, useEffect, useState } from 'react';
import { Button, SegmentedToggle } from '@liveknowledge/ui';
import { KnowledgeViewHeader } from '@/components/ask/KnowledgeViewFrame';
import { useAskSession } from '@/components/ask/useAskSession';
import { useToast } from '@/hooks/ui/useToast';
import { apiCourses, apiCreateCourse, courseFailureText } from '@/lib/api/courses';
import { track } from '@/lib/telemetry';
import { setCoursesMode, useCoursesMode, type CoursesMode } from '@/lib/knowledge-ask/courses-mode';
import type { CoursesResponse } from '@liveknowledge/api-schema';
import { AddIcon, BuildIcon, LearnIcon } from './course-icons';
import { CourseList } from './CourseList';
import { CourseLearn } from './CourseLearn';
import { CourseBuild } from './CourseBuild';

const COURSES_ABOUT =
  'Courses made from these pages: read each page, answer a few questions, and see who has finished.';

type ListState =
  { status: 'loading' } | { status: 'ready'; data: CoursesResponse } | { status: 'failed' };

export function CoursesView() {
  const session = useAskSession();
  const toast = useToast();
  const mode = useCoursesMode();
  const [open, setOpen] = useState<string | null>(null);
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
  const shownMode: CoursesMode = builds ? mode : 'learn';

  const setMode = (next: CoursesMode) => {
    setCoursesMode(next);
    setOpen(null);
    refresh();
    track('UI', 'Used', next === 'build' ? 'CoursesBuildMode' : 'CoursesLearnMode');
  };

  const create = async () => {
    if (!who || !documentId) return;
    try {
      const made = await apiCreateCourse(who, documentId, 'Untitled Course');
      track('UI', 'Used', 'CourseCreated');
      refresh();
      setOpen(made.course.id);
    } catch (err) {
      toast.error(courseFailureText(err));
    }
  };

  if (!session) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <KnowledgeViewHeader
        title={open ? 'Course' : 'Courses'}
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
        {builds ? (
          <SegmentedToggle<CoursesMode>
            label="Mode"
            value={shownMode}
            onChange={setMode}
            options={[
              {
                value: 'learn',
                label: 'Learn',
                logo: <LearnIcon />,
                description: 'Take the courses assigned to you.',
              },
              {
                value: 'build',
                label: 'Build',
                logo: <BuildIcon />,
                description: 'Make and change courses, and see who has finished.',
              },
            ]}
          />
        ) : null}
        {shownMode === 'build' && !open ? (
          <Button variant="primary" size="xs" onClick={() => void create()}>
            <AddIcon />
            <span>New Course</span>
          </Button>
        ) : null}
      </KnowledgeViewHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {offline ? (
          <p className="mx-auto max-w-xl px-6 py-16 text-center text-sm text-slate-600 dark:text-slate-300">
            Courses need the knowledgebase online. This one is kept in this browser only.
          </p>
        ) : open ? (
          shownMode === 'build' ? (
            <CourseBuild
              key={open}
              session={session}
              courseId={open}
              onDeleted={() => {
                setOpen(null);
                refresh();
              }}
            />
          ) : (
            <CourseLearn key={open} session={session} courseId={open} />
          )
        ) : (
          <CourseList
            state={list}
            mode={shownMode}
            onOpen={setOpen}
            onCreate={() => void create()}
            onRetry={refresh}
          />
        )}
      </div>
    </div>
  );
}
