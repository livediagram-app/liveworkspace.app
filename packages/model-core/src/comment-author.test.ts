import { describe, expect, it } from 'vitest';
import { commentAuthor } from './comment-author';

describe('commentAuthor', () => {
  const unknown = { authorName: 'Anonymous', authorColor: '#94a3b8' };

  it("signs with the writer's own name and colour, as they are", () => {
    expect(
      commentAuthor({ name: 'Ada', color: '#123456' }, { name: 'Sam', color: '#fff' }),
    ).toEqual({ authorName: 'Ada', authorColor: '#123456' });
  });

  it.each([null, undefined, '', '   ', '\t\n'])('takes a name of %j as none', (blank) => {
    const writer = { name: blank, color: blank };
    expect(commentAuthor(writer)).toEqual(unknown);
    expect(commentAuthor(writer, { name: 'Sam', color: '#fff' })).toEqual({
      authorName: 'Sam',
      authorColor: '#fff',
    });
    expect(commentAuthor(writer, writer)).toEqual(unknown);
  });

  it('takes no writer at all as the unknown author', () => {
    expect(commentAuthor(null)).toEqual(unknown);
    expect(commentAuthor(undefined, { name: 'Sam' })).toEqual({ ...unknown, authorName: 'Sam' });
  });
});
