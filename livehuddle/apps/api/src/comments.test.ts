import { describe, expect, it } from 'vitest';
import type { Comment, ShapeElement } from '@livehuddle/document';
import { rewriteCommentAuthors, threadsOfTab } from './comments';

// What this app binds of its comments; the shared rules (who wrote a comment, whose ids a reader sees) are tested once in
// packages/api-core/src/comments.test.ts.

function mkShape(id: string, comments: Comment[]): ShapeElement {
  return {
    id,
    type: 'shape',
    shape: 'signpost',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    commentThread: { comments, resolved: false },
  };
}

function mkComment(
  id: string,
  authorName: string,
  authorColor: string,
  text = 't',
  authorId?: string,
): Comment {
  return { id, text, createdAt: 1, authorName, authorColor, authorId };
}

describe('what this app binds', () => {
  const guest = (name: string | null) => ({ id: 'w', name, color: name });
  const authorOf = (writer: ReturnType<typeof guest>) => {
    const posted = [mkShape('a', [mkComment('c1', 'Priya', '#123456')])];
    return (rewriteCommentAuthors(posted, [], writer)[0] as ShapeElement).commentThread!
      .comments[0];
  };

  it('keeps an empty profile name as it is, and a missing one falls back to what was posted', () => {
    expect(authorOf(guest(''))).toMatchObject({ authorName: '', authorColor: '', authorId: 'w' });
    expect(authorOf(guest(null))).toMatchObject({ authorName: 'Priya', authorColor: '#123456' });
  });

  it('leaves an agent’s marks as sent: no comment here carries them, every comment route answering 410', () => {
    const marked = { ...mkComment('c1', 'P', '#000'), ai: true } as Comment;
    const [el] = rewriteCommentAuthors([mkShape('a', [marked])], [], guest(null)) as ShapeElement[];
    expect(el!.commentThread!.comments[0]).toMatchObject({ ai: true });
  });
});

// livediagram/docs/specs/012-collaboration/comment-reactions.md: reactions are public and listed.
describe('comment reactions', () => {
  const ana = { emoji: 'thumbs-up' as const, by: 'k-ana', name: 'Ana' };
  const withReactions = (reactions: unknown) =>
    mkShape('a', [{ ...mkComment('c1', 'Bea', '#f00', 't', 'bea'), reactions } as Comment]);

  it('lists them per emoji with who, for an agent', () => {
    const tab = { id: 't1', name: 'Main', elements: [withReactions([ana])] };
    const [thread] = threadsOfTab(tab, 'all', null);
    expect(thread!.comments[0]!.reactions).toEqual([
      { emoji: '👍', name: 'Thumbs Up', count: 1, by: ['Ana'] },
    ]);
    const bare = threadsOfTab({ ...tab, elements: [withReactions(undefined)] }, 'all', null);
    expect('reactions' in bare[0]!.comments[0]!).toBe(false);
  });
});
