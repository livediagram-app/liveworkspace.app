import { describe, expect, it } from 'vitest';
import { collabRowsOf } from './document-automations';

// docs/specs/030-knowledgebase/editing.md "Who hears of a comment or an action, and when": a rule hears of a comment
// when readers can see what it is on.

const words = (note?: string) => ({
  blocks: [{ id: 'a', type: 'paragraph', runs: [{ text: 'Hi', ...(note ? { note } : {}) }] }],
});
const note = (waits?: true) => ({
  id: 'n1',
  type: 'article-note',
  x: 0,
  y: 0,
  width: 32,
  height: 32,
  commentThread: {
    resolved: false,
    comments: [{ id: 'c1', text: 't', createdAt: 1, authorName: 'N', authorColor: '#000', waits }],
  },
});
const threads = (body: object) => collabRowsOf(JSON.stringify(body)).threads.length;

describe('what the comment and action rules hear of a page', () => {
  it('is nothing of a comment its draft holds, and the comment once it is saved', () => {
    const draft = { by: 'P', at: 1, base: {} };
    const articles = { 'art-1': words(), draft: words('n1') };
    expect(threads({ elements: [note(true)], articles, draft })).toBe(0);
    expect(threads({ elements: [note()], articles: { 'art-1': words('n1') } })).toBe(1);
  });
});
