// @vitest-environment jsdom

// The poll sheet is non-modal (docs/specs/012-collaboration/live-poll.md), so its window-level Escape-to-skip
// shares the key with the work behind it. An Escape another handler claimed
// (a label edit, the format painter, a deselect) must not also skip the poll.

import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LivePoll } from '@livediagram/api-schema';
import { PollPromptSheet } from './PollPromptSheet';

afterEach(cleanup);

const POLL: LivePoll = {
  id: 'poll-1',
  question: 'Which one?',
  style: 'choice',
  options: ['A', 'B'],
  startedAt: 0,
};

const flush = () => new Promise((r) => setTimeout(r, 0));
const escape = () =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));

describe('PollPromptSheet Escape', () => {
  it('skips the poll on an unclaimed Escape', async () => {
    const onAnswer = vi.fn();
    render(<PollPromptSheet poll={POLL} onAnswer={onAnswer} />);
    escape();
    await flush();
    expect(onAnswer).toHaveBeenCalledWith(null);
  });

  it('leaves the poll alone when a listener that attached later claims the key', async () => {
    const onAnswer = vi.fn();
    render(<PollPromptSheet poll={POLL} onAnswer={onAnswer} />);
    // Attached after the sheet, like the format painter's mode listener.
    const claim = (e: KeyboardEvent) => e.preventDefault();
    window.addEventListener('keydown', claim);
    escape();
    await flush();
    window.removeEventListener('keydown', claim);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('leaves the poll alone while a contentEditable label has focus', async () => {
    const onAnswer = vi.fn();
    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    // jsdom doesn't derive isContentEditable from the attribute.
    Object.defineProperty(editor, 'isContentEditable', { value: true });
    editor.tabIndex = 0;
    document.body.appendChild(editor);
    editor.focus();
    render(<PollPromptSheet poll={POLL} onAnswer={onAnswer} />);
    escape();
    await flush();
    editor.remove();
    expect(onAnswer).not.toHaveBeenCalled();
  });
});

// A question or answer of one long word (pasted, or typed as a joke) wraps inside the sheet instead of running off it.
describe('PollPromptSheet long words', () => {
  it('breaks a long unbroken question and answer inside the sheet', () => {
    const word = 'x'.repeat(200);
    const answer = 'y'.repeat(60);
    const { getByRole } = render(
      <PollPromptSheet
        poll={{ ...POLL, question: word, options: [answer, 'B'] }}
        onAnswer={vi.fn()}
      />,
    );
    expect(getByRole('heading', { name: word }).className).toContain('[overflow-wrap:anywhere]');
    const button = getByRole('button', { name: answer });
    expect(button.className).toContain('[overflow-wrap:anywhere]');
    expect(button.className).toContain('min-w-0');
  });
});

// Work Tracker 2244: its bar was a picture; now it drags the sheet, and dragged away is Skip.
describe('PollPromptSheet drag', () => {
  const dragBar = (dy: number) => {
    const bar = document.querySelector('[data-sheet-handle]')!;
    fireEvent.pointerDown(bar, { clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(bar, { clientY: 300 + dy, pointerId: 1 });
    fireEvent.pointerUp(bar, { clientY: 300 + dy, pointerId: 1 });
  };

  it('skips once when dragged down, after it has slid away', async () => {
    const onAnswer = vi.fn();
    render(<PollPromptSheet poll={POLL} onAnswer={onAnswer} />);
    dragBar(200);
    expect(onAnswer).not.toHaveBeenCalled();
    await waitFor(() => expect(onAnswer).toHaveBeenCalledExactlyOnceWith(null));
  });

  it('stays, unanswered, after a short drag or a drag up', async () => {
    const onAnswer = vi.fn();
    const { getByRole } = render(<PollPromptSheet poll={POLL} onAnswer={onAnswer} />);
    dragBar(10);
    dragBar(-200);
    await new Promise((r) => setTimeout(r, 400));
    expect(onAnswer).not.toHaveBeenCalled();
    expect(getByRole('dialog').style.height).toBe('');
  });
});
