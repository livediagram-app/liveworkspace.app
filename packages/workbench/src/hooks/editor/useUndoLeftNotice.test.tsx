// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { UNDO_LEFT_NOTICE, useUndoLeftNotice, useUndoLeftSignal } from './useUndoLeftNotice';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Saying why".

describe('useUndoLeftNotice', () => {
  it('says why once for each step that left something, and not for a render between', () => {
    const say = vi.fn<(message: string) => void>();
    const { rerender, unmount } = renderHook(
      ({ left }: { left?: object }) => {
        useUndoLeftSignal(left);
        // A new function each render, as an editor hands it.
        useUndoLeftNotice((message) => say(message));
      },
      { initialProps: {} },
    );
    expect(say).not.toHaveBeenCalled();
    const left = {};
    rerender({ left });
    rerender({ left });
    expect(say).toHaveBeenCalledExactlyOnceWith(UNDO_LEFT_NOTICE);
    rerender({ left: {} });
    expect(say).toHaveBeenCalledTimes(2);
    rerender({});
    expect(say).toHaveBeenCalledTimes(2);
    unmount();
  });
});
