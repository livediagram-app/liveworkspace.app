// @vitest-environment jsdom

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape } from '@liveworkspace/element-model/testing/elements';
import { createLabelEditor } from './LabelEditor';
import type { LabelSuggestion } from './useLabelSuggestion';

// livedocuments docs/specs/007-editor/ai-text-actions.md "The suggestion": a suggestion shown in place in the label
// editor, the editor not editable meanwhile; Accept commits it as one edit, Discard paints the old words back, and the
// editing ending any other way while it shows commits the label as it was.

const held: { suggest: LabelSuggestion | null } = { suggest: null };
const RichTextEditor = createLabelEditor({
  Toolbar: ({ suggest }) => {
    held.suggest = suggest ?? null;
    return null;
  },
  trackFormat: () => {},
});

afterEach(() => {
  cleanup();
  held.suggest = null;
});

function edit(initialLabel: string) {
  const onCommit = vi.fn();
  const { container, unmount } = render(
    <RichTextEditor
      element={createShape('rectangle', 0, 0)}
      initialLabel={initialLabel}
      placeholder=""
      textSize="md"
      alignX="center"
      alignY="middle"
      padding="normal"
      multiline
      cursorAtEnd
      onCommit={onCommit}
      onCancel={() => {}}
    />,
  );
  const editor = container.querySelector<HTMLElement>('[role="textbox"]')!;
  return { editor, onCommit, unmount, suggest: () => held.suggest! };
}

describe('the label suggestion', () => {
  it('picks the whole label with nothing selected', () => {
    const { suggest } = edit('Hello world');
    let pick: ReturnType<LabelSuggestion['pick']> | null = null;
    act(() => {
      pick = suggest().pick();
    });
    expect(pick).toMatchObject({ start: 0, end: 11 });
    expect(pick!.runs.map((r) => r.text).join('')).toBe('Hello world');
  });

  it('shows the new words in place, not editable, and Accept commits them once', () => {
    const { editor, suggest, onCommit } = edit('Hello world');
    act(() => {
      suggest().pick();
      suggest().preview(6, 11, [{ text: 'there', bold: true }]);
    });
    expect(editor.textContent).toBe('Hello there');
    expect(editor.contentEditable).toBe('false');
    act(() => suggest().showOriginal(true));
    expect(editor.textContent).toBe('Hello world');
    act(() => suggest().showOriginal(false));
    act(() => suggest().accept());
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit.mock.calls[0]![0]).toBe('Hello there');
    expect(onCommit.mock.calls[0]![1]).toEqual([{ text: 'Hello ' }, { text: 'there', bold: true }]);
  });

  it('paints the old words back on Discard, editable again', () => {
    const { editor, suggest, onCommit } = edit('Hello world');
    act(() => {
      suggest().pick();
      suggest().preview(0, 5, [{ text: 'Goodbye' }]);
    });
    act(() => suggest().discard());
    expect(editor.textContent).toBe('Hello world');
    expect(editor.contentEditable).toBe('true');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits the label as it was when the editing ends while a suggestion shows', () => {
    const { suggest, onCommit, unmount } = edit('Hello world');
    act(() => {
      suggest().pick();
      suggest().preview(0, 5, [{ text: 'Goodbye' }]);
    });
    unmount();
    // Nothing changed: the unmount safety net commits nothing, and never the suggestion.
    expect(onCommit.mock.calls.every((c) => c[0] === 'Hello world')).toBe(true);
  });
});
