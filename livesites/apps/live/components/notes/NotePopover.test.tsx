// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NotePopover } from './NotePopover';

// docs/specs/009-elements/rich-text-notes.md "The popover": on a phone it draws at the capped width, wholly on screen
// (Work Tracker 1178). The placement itself is note-popover-box.test.ts's.

const PHONE = { width: 390, height: 844 };

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('NotePopover on a phone', () => {
  it('draws at the capped width, inside the screen', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(PHONE.width);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(PHONE.height);
    const node = document.createElement('div');
    node.setAttribute('data-element-id', 'title');
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 100, 80, 40));
    document.body.append(node);
    render(
      <NotePopover
        elementId="title"
        initial="Hello"
        readOnly
        onCommit={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const popover = screen.getByText('Note').parentElement as HTMLElement;
    expect(popover.style.width).toBe('374px');
    expect(parseFloat(popover.style.left)).toBe(195);
  });
});
