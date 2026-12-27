// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  anyModalOpen,
  modalClosed,
  modalOpened,
  modalOwnsKey,
  openModalCount,
  pageDimmed,
  useOpenModalCount,
} from './modal-guard';

// The one "a modal dialog is open" signal: the window listeners read it, the tours subscribe to it
// (docs/specs/007-editor/editor-tour.md "Dialogs come first").

afterEach(() => {
  while (anyModalOpen()) modalClosed();
});

describe('modal-guard', () => {
  it('counts stacked dialogs, and never below none', () => {
    expect(openModalCount()).toBe(0);
    modalOpened();
    modalOpened();
    expect(openModalCount()).toBe(2);
    modalClosed();
    expect(anyModalOpen()).toBe(true);
    modalClosed();
    modalClosed();
    expect(openModalCount()).toBe(0);
    expect(anyModalOpen()).toBe(false);
  });

  it('counts a panel over the dimmed page, which is no dialog and lets the search chords through', () => {
    const key = (k: string, ctrlKey = false) => modalOwnsKey({ key: k, ctrlKey, metaKey: false });
    expect(key('Delete')).toBe(false);
    const clear = pageDimmed();
    expect([anyModalOpen(), openModalCount()]).toEqual([true, 0]);
    expect([key('Delete'), key('z', true), key('k')]).toEqual([true, true, true]);
    expect([key('k', true), key('.', true)]).toEqual([false, false]);
    modalOpened();
    expect(key('k', true)).toBe(true);
    modalClosed();
    clear();
    clear();
    expect(anyModalOpen()).toBe(false);
  });

  it('re-renders its subscribers as dialogs open and close', () => {
    const count = renderHook(() => useOpenModalCount());
    act(() => modalOpened());
    expect(count.result.current).toBe(1);
    act(() => modalOpened());
    expect(count.result.current).toBe(2);
    act(() => {
      modalClosed();
      modalClosed();
    });
    expect(count.result.current).toBe(0);
  });
});
