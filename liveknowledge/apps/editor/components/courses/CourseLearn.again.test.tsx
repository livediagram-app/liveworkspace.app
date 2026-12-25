// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { CourseResponse } from '@liveknowledge/api-schema';

// docs/specs/030-knowledgebase/courses.md "When a page changes": a step asked to be read again whose questions are all
// still answered offers I've Read This, since nothing on it is left to answer.
const { apiCourse } = vi.hoisted(() => ({ apiCourse: vi.fn() }));
vi.mock('@/lib/api/courses', async (original) => ({
  ...(await original<typeof import('@/lib/api/courses')>()),
  apiCourse,
}));
vi.mock('./CoursePageView', () => ({ CoursePageReader: () => null }));
vi.mock('./CourseStepRail', () => ({ CourseStepRail: () => null }));
import { CourseLearn } from './CourseLearn';
import type { AskSession } from '@/components/ask/useAskSession';

afterEach(cleanup);

const courseWith = (mark: 'right' | 'wrong') =>
  ({
    course: {
      id: 'c',
      title: 'Policies',
      state: 'open',
      audience: 'everyone',
      passMark: 80,
      steps: 1,
      counts: { assigned: 1, started: 1, passed: 0 },
      mine: { assigned: true, done: 0, total: 1 },
      updatedAt: 1,
      aiMarking: true,
    },
    steps: [
      { id: 's', tab: 't', title: 'Leave', check: 'questions', mine: { done: false, again: true } },
    ],
    questions: [
      {
        id: 'q',
        step: 's',
        prompt: 'So?',
        status: 'live',
        author: { kind: 'person' },
        body: { style: 'true_false' },
        mine: { answer: { style: 'true_false', value: true }, mark, tries: 1, at: 1 },
      },
    ],
    builds: false,
  }) as CourseResponse;
const session = { who: {}, documentId: 'kb' } as unknown as AskSession;

it('offers I’ve Read This on a step to read again with every answer kept', async () => {
  apiCourse.mockResolvedValue(courseWith('right'));
  render(<CourseLearn session={session} courseId="c" />);
  expect(await screen.findByRole('button', { name: 'I’ve Read This' })).toBeTruthy();
  expect(screen.getByText('So?')).toBeTruthy();
});

it('leaves it to the questions while one is still wrong', async () => {
  apiCourse.mockResolvedValue(courseWith('wrong'));
  render(<CourseLearn session={session} courseId="c" />);
  expect(await screen.findByRole('button', { name: 'Try Again' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'I’ve Read This' })).toBeNull();
});
