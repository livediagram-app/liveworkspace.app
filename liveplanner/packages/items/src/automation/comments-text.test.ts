import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { COMMENTS_LEFT_OUT, commentsText } from './comments-text';
import { AUTOMATION_COMMENTS_VALUE_MAX } from './types';

// docs/specs/026-plan/automations.md "Values": `{{card.comments}}`.

const c = (authorName: string, text: string, createdAt: number) => ({
  authorName,
  text,
  createdAt,
});

describe('commentsText', () => {
  it('lists threads oldest first, each opener then its replies indented, with their authors', () => {
    const text = commentsText([
      { comments: [c('Cara', 'Also on phones', 30), c('Ana', 'Same', 31)] },
      { comments: [c('Ana', 'The board is slow', 10), c('Ben', 'Fixed in 1.2', 20)] },
    ]);
    expect(text).toBe(
      'Ana: The board is slow\n  Ben: Fixed in 1.2\n\nCara: Also on phones\n  Ana: Same',
    );
  });

  it('leaves out empty comments and threads, and a comment with no author reads its text', () => {
    expect(
      commentsText([
        { comments: [c('Ana', '   ', 1)] },
        { comments: [] },
        { comments: [{ text: ' hello ', createdAt: 2 }] },
      ]),
    ).toBe('hello');
    expect(commentsText([])).toBe('');
  });

  it('past the cap leaves the oldest threads out whole and says so', () => {
    const threads = Array.from({ length: 10 }, (_, i) => ({
      comments: [c('Ana', `${i} ${'x'.repeat(300)}`, i)],
    }));
    const text = commentsText(threads);
    expect(text.length).toBeLessThanOrEqual(AUTOMATION_COMMENTS_VALUE_MAX);
    expect(text.startsWith(`${COMMENTS_LEFT_OUT}\n\nAna: 6 `)).toBe(true);
    expect(text.endsWith('x')).toBe(true);
    expect(text).toContain('Ana: 9 ');
  });

  it('cuts a newest thread that alone runs past the cap', () => {
    const one = commentsText([{ comments: [c('Ana', 'y'.repeat(5000), 1)] }], 100);
    expect(one.length).toBeLessThanOrEqual(100);
    expect(one.startsWith('Ana: yyy')).toBe(true);
    const two = commentsText(
      [{ comments: [c('Ben', 'old', 0)] }, { comments: [c('Ana', 'y'.repeat(5000), 1)] }],
      100,
    );
    expect(two.startsWith(`${COMMENTS_LEFT_OUT}\n\nAna: `)).toBe(true);
    expect(two.length).toBeLessThanOrEqual(100);
  });

  it('stays linear on a card full of comments', () => {
    const threads = Array.from({ length: 500 }, (_, i) => ({
      comments: Array.from({ length: 20 }, (_, j) => c(`P${j}`, 'z'.repeat(2000), i * 20 + j)),
    }));
    const ms = cpuMsOf(() => commentsText(threads));
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});
