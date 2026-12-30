import { describe, expect, it } from 'vitest';
import type { CommentThread } from './index';
import { activeCommentCount } from './index';

const thread = (...texts: string[]): CommentThread => ({
  comments: texts.map((text, i) => ({
    id: `c${i}-${text}`,
    text,
    createdAt: i,
    authorName: 'Sam',
    authorColor: '#f00',
  })),
  resolved: false,
});

describe('activeCommentCount', () => {
  it('counts unresolved comments and hides resolved threads', () => {
    expect(activeCommentCount(undefined)).toBe(0);
    expect(activeCommentCount(thread('a', 'b'))).toBe(2);
    expect(activeCommentCount({ ...thread('a'), resolved: true })).toBe(0);
  });
});
