// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape } from '@liveworkspace/element-model/testing/elements';
import { createLabelEditor } from './LabelEditor';

// A binding with no toolbar or telemetry of its own.
const RichTextEditor = createLabelEditor({ Toolbar: () => null, trackFormat: () => {} });

// docs/specs/008-canvas/canvas-and-palette.md "Labels": Escape keeps what you typed. It commits and leaves, as a
// click away does, and never cancels: it is how people finish typing on a canvas.

afterEach(cleanup);

describe('LabelEditor Escape', () => {
  it('commits the typed label instead of cancelling it', () => {
    const onCommit = vi.fn();
    const onCancel = vi.fn();
    const { container } = render(
      <RichTextEditor
        element={createShape('square', 0, 0)}
        initialLabel=""
        placeholder="Label"
        textSize="md"
        alignX="center"
        alignY="middle"
        padding="normal"
        multiline
        cursorAtEnd
        onCommit={onCommit}
        onCancel={onCancel}
      />,
    );
    const editor = container.querySelector<HTMLElement>('[contenteditable]')!;
    act(() => {
      editor.textContent = 'Start';
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    });
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(onCommit).toHaveBeenCalledWith('Start', expect.any(Array));
    expect(onCancel).not.toHaveBeenCalled();
  });
});

// docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's".
describe('LabelEditor and an input method', () => {
  it('leaves Enter and Escape to an input method that is composing a word', () => {
    const onCommit = vi.fn();
    const onCancel = vi.fn();
    const { container } = render(
      <RichTextEditor
        element={createShape('square', 0, 0)}
        initialLabel=""
        placeholder="Label"
        textSize="md"
        alignX="center"
        alignY="middle"
        padding="normal"
        multiline
        cursorAtEnd
        onCommit={onCommit}
        onCancel={onCancel}
      />,
    );
    const editor = container.querySelector<HTMLElement>('[contenteditable]')!;
    act(() => {
      editor.textContent = 'かいし';
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    });
    fireEvent.keyDown(editor, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(editor, { key: 'Escape', keyCode: 229 });
    fireEvent.keyDown(editor, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(editor, { key: 'Enter', keyCode: 229 });
    expect(onCommit).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    // No line break typed into the label either.
    expect(editor.textContent).toBe('かいし');
  });
});

// liveworkspace/docs/specs/011-workbench/label-editor.md "The toolbar": the keyboard leaves the edit from the bar too.
describe('LabelEditor toolbar by keyboard', () => {
  const Bar = createLabelEditor({
    Toolbar: () => (
      <>
        <button type="button">Bold</button>
        <button type="button" aria-expanded={false}>
          Colour
        </button>
      </>
    ),
    trackFormat: () => {},
  });
  const open = () => {
    const onCommit = vi.fn();
    render(
      <>
        <Bar
          element={createShape('square', 0, 0)}
          initialLabel="Start"
          placeholder="Label"
          textSize="md"
          alignX="center"
          alignY="middle"
          padding="normal"
          multiline
          cursorAtEnd
          onCommit={onCommit}
          onCancel={vi.fn()}
        />
        <button type="button">Outside</button>
      </>,
    );
    const button = (name: string) => screen.getByRole('button', { name });
    // Focus moved by Tab, as the browser walks it.
    const tab = (from: string, to: string) => {
      act(() => button(from).focus());
      fireEvent.keyDown(button(from), { key: 'Tab' });
      act(() => button(to).focus());
    };
    return { onCommit, button, tab };
  };

  it('leaves on Escape, unless a panel of the bar is open to close first', () => {
    const { onCommit, button } = open();
    button('Colour').setAttribute('aria-expanded', 'true');
    fireEvent.keyDown(button('Colour'), { key: 'Escape' });
    expect(onCommit).not.toHaveBeenCalled();
    button('Colour').setAttribute('aria-expanded', 'false');
    fireEvent.keyDown(button('Bold'), { key: 'Escape' });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('leaves on Tab past its end, never between its own controls or for focus a dialog took', () => {
    const { onCommit, button, tab } = open();
    tab('Bold', 'Colour');
    expect(onCommit).not.toHaveBeenCalled();
    // Focus taken without Tab: a dialog the bar opened.
    act(() => button('Outside').focus());
    expect(onCommit).not.toHaveBeenCalled();
    tab('Colour', 'Outside');
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
});
