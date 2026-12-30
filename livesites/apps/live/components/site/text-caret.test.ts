// @vitest-environment jsdom
// A double press opens a node's words on the word under the pointer (site-editor.md "The frame").
import { afterEach, describe, expect, it, vi } from 'vitest';
import { typingRange, wordAt } from './text-caret';

describe('wordAt', () => {
  const text = "Our check-ups don't wait, 9am to 7pm.";
  const word = (offset: number) => text.slice(...wordAt(text, offset));
  it('answers the word round an offset, hyphens and apostrophes inside a word kept', () => {
    expect(word(1)).toBe('Our');
    expect(word(6)).toBe('check-ups');
    expect(word(16)).toBe("don't");
    expect(word(27)).toBe('9am');
  });
  it('takes the word just before when the pointer is at its end, and nothing between words', () => {
    expect(word(3)).toBe('Our');
    expect(wordAt(text, 24)).toEqual([20, 24]);
    expect(wordAt('a , b', 2)).toEqual([2, 2]);
    expect(wordAt('', 5)).toEqual([0, 0]);
  });
});

describe('typingRange', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    delete (document as { caretPositionFromPoint?: unknown }).caretPositionFromPoint;
  });

  function frame(words: string) {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const p = document.createElement('p');
    p.textContent = words;
    root.append(p);
    return { root, p };
  }

  it('selects the word under the pointer', () => {
    const { root, p } = frame('Gentle dental care');
    const caret = vi.fn(() => ({ offsetNode: p.firstChild!, offset: 9 }));
    Object.assign(document, { caretPositionFromPoint: caret });
    const range = typingRange(p, root, { x: 10, y: 20 });
    expect(caret).toHaveBeenCalledWith(10, 20, { shadowRoots: [root] });
    expect(range.toString()).toBe('dental');
  });

  it('selects all the words without a pointer, or when the pointer is not over them', () => {
    const { root, p } = frame('Gentle dental care');
    expect(typingRange(p, root, null).toString()).toBe('Gentle dental care');
    const other = document.createTextNode('elsewhere');
    Object.assign(document, { caretPositionFromPoint: () => ({ offsetNode: other, offset: 2 }) });
    expect(typingRange(p, root, { x: 1, y: 1 }).toString()).toBe('Gentle dental care');
  });
});
