// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { BuilderQuestion, CourseResponse } from '@liveknowledge/api-schema';
import type { AskSession } from '@/components/ask/useAskSession';
import { chromeValue, renderInEditor, settleRead } from '@/components/ask/test-chrome';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import * as api from '@/lib/api/courses';
import { CoursesView } from './CoursesView';
import { Content } from './CourseBuildContent';

// Build's changes when a request fails or someone else changed the course meanwhile (courses.md "Making a course").

vi.mock('@/lib/api/courses', async (original) => ({
  ...(await original<typeof api>()),
  apiCourses: vi.fn(),
  apiCourse: vi.fn(),
  apiCreateCourse: vi.fn(),
  apiChangeCourse: vi.fn(),
  apiAddStep: vi.fn(),
  apiRemoveStep: vi.fn(),
}));
const session = { who: { ownerId: 'me' }, documentId: 'd1', rights: {} } as unknown as AskSession;
vi.mock('@/components/ask/useAskSession', () => ({ useAskSession: () => session }));
vi.mock('./CourseBuild', () => ({
  CourseBuild: ({ courseId }: { courseId: string }) => <p>Build {courseId}</p>,
}));
vi.mock('./CoursePageView', () => ({ CoursePageThumb: () => null }));
vi.mock('./CourseLearn', () => ({ StepPage: () => null, CourseLearn: () => null }));
vi.mock('@/components/knowledge/usePageKnowledge', () => ({
  useKnowledgePeople: () => ({ people: [] }),
}));
vi.mock('./NewCourseDialog', () => ({
  NewCourseDialog: ({ onCreate }: { onCreate: (c: object) => void }) => (
    <button onClick={() => onCreate({ title: 'Onboarding', passMark: 80, pages: ['p1', 'p2'] })}>
      Create Course
    </button>
  ),
}));
vi.mock('./CoursePagesDialog', () => ({
  CoursePagesDialog: ({ onSave }: { onSave: (tabs: string[]) => void }) => (
    <button onClick={() => onSave(['p1', 'p3'])}>Save Pages</button>
  ),
}));

const step = (id: string, tab: string) => ({
  id,
  tab,
  title: `Page ${tab}`,
  check: 'questions' as const,
});
const question = (id: string, of: string): BuilderQuestion => ({
  id,
  step: of,
  prompt: `Question ${id}`,
  status: 'live',
  author: { kind: 'person' },
  body: { style: 'true_false', correct: true },
});
const course = (
  steps: CourseResponse['steps'],
  questions: BuilderQuestion[] = [],
): CourseResponse =>
  ({ course: { id: 'c1', title: 'Onboarding' }, steps, questions }) as unknown as CourseResponse;

const DATA = course([step('s1', 'p1'), step('s2', 'p2')], [question('q1', 's2')]);

function showContent(run = vi.fn()) {
  renderInEditor(
    <Content
      session={session}
      data={DATA}
      busy={false}
      run={run}
      reload={async () => {}}
      setData={() => {}}
    />,
    chromeValue('edit'),
  );
  return run;
}

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, '', '/?view=courses');
});

describe('a course being made', () => {
  it('opens as far as it got when a page could not be added, never leaving Create to make a second', async () => {
    vi.mocked(api.apiCourses).mockResolvedValue({ builds: true, courses: [] } as never);
    vi.mocked(api.apiCreateCourse).mockResolvedValue(course([]));
    vi.mocked(api.apiChangeCourse).mockResolvedValue(course([]));
    vi.mocked(api.apiAddStep).mockRejectedValue(new Error('offline'));
    renderInEditor(<CoursesView />, chromeValue('edit'));
    await settleRead();
    fireEvent.click(screen.getAllByRole('button', { name: 'New Course' })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Create Course' }));
    expect(await screen.findByText('Build c1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Create Course' })).toBeNull();
  });
});

describe('Course Pages', () => {
  it('keeps a page someone else added, and adds none that is already there', async () => {
    const run = showContent();
    fireEvent.click(screen.getByRole('button', { name: 'Add Page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Pages' }));
    // p3 is there from a save that failed part way, p4 from a colleague.
    const now = course([step('s1', 'p1'), step('s2', 'p2'), step('s4', 'p4'), step('s3', 'p3')]);
    vi.mocked(api.apiCourse).mockResolvedValue(now);
    vi.mocked(api.apiRemoveStep).mockResolvedValue(now);
    vi.mocked(api.apiChangeCourse).mockResolvedValue(now);
    await act(async () => {
      await (run.mock.calls[0]![0] as () => Promise<unknown>)();
    });
    expect(api.apiAddStep).not.toHaveBeenCalled();
    expect(vi.mocked(api.apiRemoveStep).mock.calls.map((c) => c[3])).toEqual(['s2']);
    expect(vi.mocked(api.apiChangeCourse).mock.calls[0]![3]).toEqual({ steps: ['s1', 's3', 's4'] });
  });
});

describe('removing a page', () => {
  it('counts the questions of the page going, not of the one open', async () => {
    showContent();
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Page p2' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Remove From Course' }));
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Remove This Page?' }).textContent).toContain(
        'Page p2 leaves the course with its question and',
      ),
    );
  });
});

// liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI": every AI way in is hidden, and back with AI.
describe('Draft for Me with No AI on', () => {
  it('is gone from a page with no questions and from one with some, and is back with AI', () => {
    showContent();
    const draft = () => screen.queryByRole('button', { name: /Draft for Me/ });
    expect(draft()).toBeTruthy();
    act(() => setAiOff(true));
    expect(draft()).toBeNull();
    expect(screen.getByRole('button', { name: /Write a Question/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Page p2' }));
    expect(screen.getByText('Add to This Page')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Draft \d More/ })).toBeNull();
    act(() => setAiOff(false));
    expect(screen.getByRole('button', { name: /Draft \d More/ })).toBeTruthy();
  });
});
