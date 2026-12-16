import { describe, expect, it } from 'vitest';
import type { CourseResultsResponse } from '@liveknowledge/api-schema';
import { resultFigures } from './CourseResults';

// Results' figures count the audience alone (courses.md "Progress and who sees it"; Work Tracker 1872): someone taken
// off Chosen People, or who took it unasked, is listed apart and never counted.

const row = (
  person: string,
  over: Partial<CourseResultsResponse['rows'][number]>,
): CourseResultsResponse['rows'][number] => ({
  person,
  name: person,
  assigned: true,
  done: 0,
  total: 2,
  answers: {},
  ...over,
});

describe('resultFigures', () => {
  it('counts the audience alone', () => {
    expect(
      resultFigures([
        row('p', { started: 1 }),
        row('q', {}),
        row('v', { assigned: false, started: 1, passed: 2 }),
      ]),
    ).toEqual({ passed: 0, of: 2, started: 1 });
    expect(resultFigures([row('p', { started: 1, passed: 2 })])).toEqual({
      passed: 1,
      of: 1,
      started: 1,
    });
  });
});
