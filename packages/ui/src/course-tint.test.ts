import { describe, expect, it } from 'vitest';
import { COURSE_TINTS, courseTintOf } from './course-tint';

describe('courseTintOf', () => {
  it('gives a course the same tint every time', () => {
    const id = '1afc2eb1-3db4-49b1-ad0c-f884d39e997b';
    expect(courseTintOf(id)).toBe(courseTintOf(id));
  });

  it('spreads courses across every tint', () => {
    const seen = new Set<unknown>();
    for (let i = 0; i < 200; i++) seen.add(courseTintOf(`course-${i}`));
    expect(seen.size).toBe(COURSE_TINTS.length);
  });

  it('takes an empty id', () => {
    expect(COURSE_TINTS).toContain(courseTintOf(''));
  });
});
