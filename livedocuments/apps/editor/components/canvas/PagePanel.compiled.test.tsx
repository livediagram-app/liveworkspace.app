// @vitest-environment jsdom
// A too-long card's panel (docs/specs/007-editor/flashcards.md "Never flows") as the editor's build runs it, through the
// React Compiler: whether the card can be split is read again as the first line past its foot changes.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { layOutPages, type Page } from '@livedocuments/document';
import type { PageEdits } from '@/hooks/editor/usePagesMode';
import { publishCardOverflow } from '@/lib/flashcard-overflow-store';
import type { CardSplitState } from '@/hooks/editor/page-edits';
import { cardSplitLabel, type CardSplitState } from '@/lib/flashcard-split';

const { PagePanel } = await vi.importActual<typeof import('./PagePanel')>('./PagePanel?compiled');

afterEach(() => {
  cleanup();
  act(() => publishCardOverflow('f1', null));
});

const card = layOutPages([
  { id: 'c1', orientation: 'landscape', kind: 'flashcard', flow: 'f1' } as Page,
])[0]!;

it('offers the split once a later line runs past the foot, and takes it away again', () => {
  let state: CardSplitState = 'fits';
  const splitCard = vi.fn();
  const edit = new Proxy(
    { cardSplitState: () => state, splitCard, contentCount: () => 0, applyToAllReach: () => 0 },
    { get: (target, key) => (key in target ? target[key as keyof typeof target] : vi.fn()) },
  ) as unknown as PageEdits;
  publishCardOverflow('f1', 'b1');
  render(
    <PagePanel page={card} count={1} getAnchor={() => undefined} edit={edit} onClose={vi.fn()} />,
  );
  const split = () => screen.queryByRole('button', { name: cardSplitLabel('ready') });
  expect(split()).toBeNull();
  act(() => {
    state = 'ready';
    publishCardOverflow('f1', 'b2');
  });
  fireEvent.click(split()!);
  expect(splitCard).toHaveBeenCalledWith('c1');
  act(() => {
    state = 'fits';
    publishCardOverflow('f1', 'b3');
  });
  expect(split()).toBeNull();
});
