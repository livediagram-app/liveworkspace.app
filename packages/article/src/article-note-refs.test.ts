import { describe, expect, it } from 'vitest';
import { withNoteRefsRemapped } from './article-note-refs';

const ids = new Map([
  ['m1', 'M1'],
  ['m2', 'M2'],
]);

describe('withNoteRefsRemapped', () => {
  it('re-points every note mark, in paragraphs, lists and table cells, in every flow', () => {
    const articles = {
      f1: {
        blocks: [
          { id: 'b1', type: 'paragraph', runs: [{ text: 'Plain' }, { text: 'Noted', note: 'm1' }] },
          {
            id: 'b2',
            type: 'list',
            items: [{ runs: [{ text: 'Task', note: 'm2', nk: 'action' }] }],
          },
          { id: 'b3', type: 'table', rows: [[{ runs: [{ text: 'Cell', note: 'm1' }] }]] },
        ],
      },
      draft: { blocks: [{ id: 'b1', type: 'paragraph', runs: [{ text: 'Draft', note: 'm2' }] }] },
    };
    const out = JSON.stringify(withNoteRefsRemapped(articles, ids));
    expect(out).not.toMatch(/"note":"m[12]"/);
    expect(out).toContain('{"text":"Noted","note":"M1"}');
    expect(out).toContain('{"text":"Task","note":"M2","nk":"action"}');
    expect(out).toContain('{"text":"Cell","note":"M1"}');
    expect(out).toContain('{"text":"Draft","note":"M2"}');
    // The input is never changed.
    expect(JSON.stringify(articles)).toContain('{"text":"Noted","note":"m1"}');
  });

  it('leaves a mark whose marker it was not given, and hands back the same object when nothing moves', () => {
    const articles = {
      f1: { blocks: [{ id: 'b', type: 'paragraph', runs: [{ text: 'x', note: 'other' }] }] },
    };
    expect(withNoteRefsRemapped(articles, ids)).toBe(articles);
    expect(withNoteRefsRemapped(undefined, ids)).toBeUndefined();
  });
});
