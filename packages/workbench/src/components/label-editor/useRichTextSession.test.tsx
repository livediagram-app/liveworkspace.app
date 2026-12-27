// @vitest-environment jsdom

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape } from '@liveworkspace/element-model/testing/elements';
import type { LabelEditorProps } from './LabelEditor.types';
import { useRichTextSession } from './useRichTextSession';

// The label editor's session (docs/specs/008-canvas/canvas-and-palette.md): it paints and selects on
// mount, and commits on unmount only when the text changed, through the handler it has now.

const element = createShape('square', 0, 0);

function Harness({
  onCommit,
  label = 'Hello',
}: {
  onCommit: LabelEditorProps['onCommit'];
  label?: string;
}) {
  const { editorRef, syncFromDom, commitNow } = useRichTextSession({
    element,
    initialLabel: label,
    textSize: 'md',
    multiline: false,
    cursorAtEnd: false,
    onCommit,
    onCancel: vi.fn(),
    trackFormat: vi.fn(),
  });
  return (
    <div
      data-testid="editor"
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      onInput={syncFromDom}
      onBlur={commitNow}
    />
  );
}

function type(container: HTMLElement, text: string) {
  const el = container.querySelector<HTMLElement>('[data-testid="editor"]')!;
  act(() => {
    el.textContent = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

afterEach(cleanup);

describe('useRichTextSession', () => {
  it('paints the label on mount', () => {
    const { container } = render(<Harness onCommit={vi.fn()} />);
    expect(container.textContent).toBe('Hello');
  });

  it('commits nothing on unmount when nothing changed', () => {
    const onCommit = vi.fn();
    const { unmount } = render(<Harness onCommit={onCommit} />);
    unmount();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits the edited text on unmount, through the newest handler', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { container, rerender, unmount } = render(<Harness onCommit={first} />);
    type(container, 'Hello world');
    rerender(<Harness onCommit={second} />);
    unmount();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('Hello world', expect.any(Array));
  });

  // label-editor.md "Someone else's change under an open editor".
  it('left untouched, commits the label as it reads now, never the words it opened with', () => {
    const onCommit = vi.fn();
    const { container, rerender } = render(<Harness onCommit={onCommit} />);
    rerender(<Harness onCommit={onCommit} label="Theirs" />);
    act(() => container.querySelector<HTMLElement>('[data-testid="editor"]')!.blur());
    expect(onCommit).toHaveBeenCalledWith('Theirs', expect.any(Array));
  });

  it('typed in, commits what was typed', () => {
    const onCommit = vi.fn();
    const { container, rerender } = render(<Harness onCommit={onCommit} />);
    type(container, 'Mine');
    rerender(<Harness onCommit={onCommit} label="Theirs" />);
    act(() => container.querySelector<HTMLElement>('[data-testid="editor"]')!.blur());
    expect(onCommit).toHaveBeenCalledWith('Mine', expect.any(Array));
  });
});
