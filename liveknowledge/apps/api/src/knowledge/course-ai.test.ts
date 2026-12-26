import { describe, expect, it } from 'vitest';
import { parseDrafts } from './course-ai';

// docs/specs/030-knowledgebase/courses.md "Draft for Me": a drafted question's texts, cut at their caps.
describe('a drafted question', () => {
  it('is cut at its caps, never through an emoji', () => {
    const over = (max: number) => `${'x'.repeat(max - 1)}😀`;
    const body = { style: 'true_false', correct: true };
    const [q] = parseDrafts(
      JSON.stringify({
        questions: [{ prompt: over(300), explanation: over(500), passage: over(500), body }],
      }),
      ['true_false'],
    );
    expect(q).toMatchObject({
      prompt: 'x'.repeat(299),
      explanation: 'x'.repeat(499),
      passage: 'x'.repeat(499),
    });
  });
});
