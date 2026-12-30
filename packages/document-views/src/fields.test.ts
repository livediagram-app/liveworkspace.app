import { describe, expect, it } from 'vitest';
import {
  arrayField,
  boxOf,
  flagField,
  numberField,
  sameThread,
  objectField,
  stringField,
  textField,
  threadOf,
} from './fields';

describe('field readers', () => {
  const source = {
    s: 'x',
    blank: '  ',
    n: 3,
    nan: Number.NaN,
    a: [1],
    t: true,
    o: { k: 1 },
    list: [],
  };

  it('read each field only when it has its type', () => {
    expect(stringField(source, 's')).toBe('x');
    expect(stringField(source, 'n')).toBeNull();
    expect(textField(source, 's')).toBe('x');
    expect(textField(source, 'blank')).toBeNull();
    expect(textField(source, 'missing')).toBeNull();
    expect(numberField(source, 'n')).toBe(3);
    expect(numberField(source, 'nan')).toBeNull();
    expect(arrayField(source, 'a')).toEqual([1]);
    expect(arrayField(source, 's')).toEqual([]);
    expect(flagField(source, 't')).toBe(true);
    expect(flagField(source, 's')).toBe(false);
    expect(objectField(source, 'o')).toEqual({ k: 1 });
    expect(objectField(source, 'list')).toBeNull();
    expect(objectField(source, 's')).toBeNull();
  });

  it('read a box only when all four numbers are there', () => {
    expect(boxOf({ x: 1, y: 2, width: 3, height: 4 })).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    expect(boxOf({ x: 1, y: 2, width: 3 })).toBeNull();
    expect(boxOf({ x: 1, y: 2, height: 4 })).toBeNull();
    expect(boxOf({ x: 1, width: 3, height: 4 })).toBeNull();
    expect(boxOf({ y: 1, width: 3, height: 4 })).toBeNull();
  });

  it('read a thread only when it has a comment (E21)', () => {
    const comment = { text: 'hi' };
    expect(threadOf({ commentThread: { comments: [comment], resolved: true } })).toEqual({
      comments: [comment],
      resolved: true,
    });
    expect(threadOf({ commentThread: { comments: [], resolved: false } })).toBeNull();
    expect(threadOf({ commentThread: { comments: [null], resolved: false } })).toBeNull();
    expect(threadOf({})).toBeNull();
  });

  it('tell two threads apart by what people said and did, never by the ids on them', () => {
    const comment = {
      id: 'c1',
      text: 'Hi',
      authorName: 'Ada',
      authorId: 'user_ada',
      tokenId: 'tok_1',
      reactions: [
        { emoji: 'heart', by: 'k1', name: 'Ada' },
        { emoji: 'eyes', by: 'k2', name: 'Bo' },
      ],
    };
    const el = (comments: object[], resolved = false) => ({
      commentThread: { comments, resolved },
    });
    // Read by someone else: no ids, stamped by the server, its keys and reactions in another order.
    const { authorId: _a, tokenId: _t, text, ...rest } = comment;
    const reread = {
      ...rest,
      text,
      roomCredited: true,
      reactions: [...comment.reactions].reverse(),
    };
    expect(sameThread(el([comment]), el([reread]))).toBe(true);
    expect(sameThread({}, el([]))).toBe(true);
    for (const changed of [
      el([{ ...comment, text: 'Hello' }]),
      el([{ ...comment, reactions: [] }]),
      el([{ ...comment, needsResponse: true }]),
      el([{ ...comment, id: 'c2' }]),
      el([comment], true),
      {},
    ])
      expect(sameThread(el([comment]), changed)).toBe(false);
  });
});
