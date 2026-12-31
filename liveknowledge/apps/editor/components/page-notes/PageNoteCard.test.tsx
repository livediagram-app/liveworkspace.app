// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { PageNote } from '@/lib/page-notes/page-notes';
import { PageNoteCard } from './PageNoteCard';

// liveworkspace/docs/specs/004-index/one-explorer.md "Who and what a row says" (Work Tracker 2144).
it('signs an assistant’s newest comment with the assistant, never its person', () => {
  const latest = {
    id: 'c',
    text: 'Checked',
    createdAt: 1,
    authorName: 'Priya',
    authorColor: '#000',
    ai: true,
    agent: 'Claude Code',
  };
  const note = { kind: 'comment', open: true, quote: 'words', count: 1, latest, action: null };
  render(<PageNoteCard note={note as unknown as PageNote} now={2} onOpen={vi.fn()} />);
  expect(screen.getByText('Claude Code')).toBeTruthy();
  expect(screen.queryByText('Priya')).toBeNull();
});
