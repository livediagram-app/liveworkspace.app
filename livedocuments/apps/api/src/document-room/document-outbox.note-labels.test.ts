import { describe, expect, it } from 'vitest';
import { tabCollabRows } from './document-outbox';

// An article comment's Inbox row (and its notice) named the words it is on, not "Untitled"
// (docs/specs/007-editor/article-pages.md "Its name").

const thread = {
  resolved: false,
  comments: [
    {
      id: 'c1',
      text: 'Confirmed?',
      authorName: 'Olive',
      authorColor: '#f59e0b',
      createdAt: 1,
      authorId: 'u1',
    },
  ],
};

const tabData = (articles: unknown) =>
  JSON.stringify({
    elements: [
      {
        id: 'n1',
        type: 'article-note',
        articleNote: 'comment',
        x: 0,
        y: 0,
        width: 32,
        height: 32,
        commentThread: thread,
      },
    ],
    articles,
  });

describe('tabCollabRows', () => {
  it('titles a margin note’s thread by its words', () => {
    const data = tabData({
      'art-1': {
        blocks: [
          {
            id: 'b1',
            type: 'paragraph',
            runs: [{ text: 'This ' }, { text: 'quarter', note: 'n1' }],
          },
        ],
      },
    });
    expect(tabCollabRows(data).threads.map((t) => t.elementLabel)).toEqual(['“quarter”']);
  });

  it('keeps the fallback for a note whose words are gone, and reads nothing for a gone tab', () => {
    expect(tabCollabRows(tabData({})).threads.map((t) => t.elementLabel)).toEqual(['Untitled']);
    expect(tabCollabRows(undefined)).toEqual({ threads: [], actions: [] });
  });
});
