import { describe, expect, it } from 'vitest';
import { coursePushOf } from './course-push';
import type { Course, Step } from './courses-store';

const course = (over: Partial<Course> = {}): Course => ({
  id: 'c1',
  title: 'Team Policies Check',
  passMark: 80,
  audience: 'everyone',
  people: [],
  state: 'open',
  aiMarking: true,
  byAgent: false,
  askedBy: 'user_bo',
  askedAt: 1_000,
  createdBy: 'user_bo',
  createdAt: 500,
  updatedAt: 900,
  ...over,
});
const step = (id: string, tab: string): Step => ({
  id,
  course: 'c1',
  tab,
  position: 0,
  check: 'questions',
});

describe('coursePushOf', () => {
  const steps = [step('s1', 't1'), step('s2', 't2'), step('s3', 'gone')];
  const tabs = new Set(['t1', 't2']);

  it('counts only pages still here, and each learner done of them', () => {
    const push = coursePushOf(
      course({ dueAt: 5_000 }),
      steps,
      tabs,
      [
        { person: 'user_a', startedAt: 10, passedAt: 20 },
        { person: 'user_b', startedAt: 30 },
      ],
      [
        { step: 's1', person: 'user_a' },
        { step: 's2', person: 'user_a' },
        { step: 's3', person: 'user_b' },
        { step: 's1', person: 'user_b' },
      ],
      'Bo',
    );
    expect(push).toEqual({
      id: 'c1',
      title: 'Team Policies Check',
      steps: 2,
      dueAt: 5_000,
      audience: 'everyone',
      askedBy: { id: 'user_bo', name: 'Bo' },
      askedAt: 1_000,
      learners: [
        { personId: 'user_b', done: 1, total: 2, startedAt: 30 },
        { personId: 'user_a', done: 2, total: 2, startedAt: 10, passedAt: 20 },
      ],
    });
  });

  it('names chosen people, accounts only, and leaves guests out of learners', () => {
    const push = coursePushOf(
      course({ audience: 'people', people: ['user_a', 'guest:x', 'user_a'] }),
      steps,
      tabs,
      [{ person: 'guest:x', startedAt: 1 }],
      [],
      'Bo',
    );
    expect(push?.people).toEqual(['user_a']);
    expect(push?.learners).toEqual([]);
  });

  it('pushes nothing for a course with no page left', () => {
    expect(coursePushOf(course(), [step('s3', 'gone')], tabs, [], [], undefined)).toBeNull();
  });

  it('takes the last change as the ask when nobody asked yet', () => {
    const { askedBy: _by, askedAt: _at, ...rest } = course();
    const push = coursePushOf(rest, steps, tabs, [], [], undefined);
    expect(push?.askedAt).toBe(900);
    expect(push?.askedBy).toBeUndefined();
  });
});
