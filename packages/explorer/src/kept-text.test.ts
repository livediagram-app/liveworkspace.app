import { COLLAB_TEXT_MAX } from '@liveworkspace/index-client';
import { linkedTextParts } from '@liveworkspace/model-core/web-links';
import { expect, it } from 'vitest';
import { asKept } from './kept-text';

it('marks words the index cut, so an address the cut went through is no link', () => {
  expect(asKept('See https://example.com/a')).toBe('See https://example.com/a');
  const cut = `https://example.com/${'a'.repeat(COLLAB_TEXT_MAX)}`.slice(0, COLLAB_TEXT_MAX);
  expect(asKept(cut)).toBe(`${cut}…`);
  expect(linkedTextParts(asKept(cut))).toEqual([{ text: `${cut}…` }]);
  // One short: cut before an emoji rather than through it.
  expect(asKept(cut.slice(0, -1)).endsWith('…')).toBe(true);
});
