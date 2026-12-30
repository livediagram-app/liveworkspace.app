// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { commitOpenEdit } from '@liveworkspace/workbench/lib/open-edit';
import { NotePopover } from './NotePopover';

// docs/specs/009-elements/rich-text-notes.md "Saving".

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

function open(initial = 'old') {
  const box = document.createElement('div');
  box.setAttribute('data-element-id', 'e1');
  document.body.appendChild(box);
  const onCommit = vi.fn();
  render(
    <NotePopover
      elementId="e1"
      initial={initial}
      onCommit={onCommit}
      onClose={() => {}}
      readOnly={false}
    />,
  );
  return { onCommit, editor: screen.getByRole('textbox') };
}

it('saves a note still open when the page goes', () => {
  const { onCommit, editor } = open();
  editor.textContent = 'typed';
  fireEvent.input(editor);
  act(() => commitOpenEdit());
  expect(onCommit).toHaveBeenCalledWith('typed', expect.any(Array));
});

it('writes nothing for a note opened and left as it was', () => {
  const { onCommit } = open();
  act(() => commitOpenEdit());
  fireEvent.mouseDown(document.body);
  expect(onCommit).not.toHaveBeenCalled();
});
