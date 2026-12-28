// @vitest-environment jsdom
// Too long for this card (docs/specs/007-editor/flashcards.md "Never flows") as the editor's build runs it, through the
// React Compiler: whether the card can be split is read again as the first line past its foot changes.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { publishCardOverflow } from '@/lib/flashcard-overflow-store';
import type { CardSplit } from '@/lib/flashcard-split';
import type { LaidOutPage } from '@livedocuments/document';

const { FlashcardTooLong } = await vi.importActual<typeof import('./FlashcardTooLong')>(
  './FlashcardTooLong?compiled',
);

afterEach(() => {
  cleanup();
  publishCardOverflow('f1', null);
});

it('offers the split once a later line runs past the foot', () => {
  let state = 'fits';
  const split = { state: () => state, run: vi.fn() } as unknown as CardSplit;
  const page = {
    id: 'p1',
    flow: 'f1',
    rect: { x: 0, y: 0, width: 300, height: 200 },
  } as unknown as LaidOutPage;
  publishCardOverflow('f1', 'b1');
  render(<FlashcardTooLong page={page} zoom={1} split={split} />);
  expect(screen.queryByRole('button', { name: /Split Onto a New Card/ })).toBeNull();
  act(() => {
    state = 'ready';
    publishCardOverflow('f1', 'b2');
  });
  expect(screen.getByRole('button', { name: /Split Onto a New Card/ })).toBeTruthy();
});
