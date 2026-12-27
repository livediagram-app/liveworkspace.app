// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSaveOnLeave } from '../hooks/ui/useSaveOnLeave';
import { isPageLeaving, onLeaveKeep, onLeaveSave, saveHeldTyping } from './page-leave';

// Each product's docs/specs/006-*/per-tab-storage.md "Saving": what a field still holds is saved as the page goes.
let undo: (() => void)[] = [];
afterEach(() => {
  undo.forEach((u) => u());
  undo = [];
  window.dispatchEvent(new Event('pageshow'));
  cleanup();
  vi.restoreAllMocks();
});

const hide = () => {
  const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  return state;
};

describe('as the page goes', () => {
  it.each(['beforeunload', 'pagehide'])('saves every field, then keeps, on %s', (event) => {
    const order: string[] = [];
    undo.push(
      onLeaveKeep(() => order.push('keep')),
      onLeaveSave(() => order.push('save')),
    );
    expect(isPageLeaving()).toBe(false);
    act(() => void window.dispatchEvent(new Event(event)));
    expect(order).toEqual(['save', 'keep']);
    expect(isPageLeaving()).toBe(true);
  });

  it('does so when it is hidden, and goes on once it is seen again', () => {
    const save = vi.fn();
    undo.push(onLeaveSave(save));
    const state = hide();
    expect(save).toHaveBeenCalledTimes(1);
    expect(isPageLeaving()).toBe(true);
    state.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(isPageLeaving()).toBe(false);
  });

  it('goes on past one that fails', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const save = vi.fn();
    undo.push(
      onLeaveSave(() => {
        throw new Error('no');
      }),
      onLeaveSave(save),
    );
    window.dispatchEvent(new Event('pagehide'));
    expect(save).toHaveBeenCalled();
  });

  it('leaves the field being typed in, so one that saves when left saves, and comes back to it', () => {
    vi.useFakeTimers();
    const saved = vi.fn();
    render(
      <input aria-label="Name" defaultValue="Old" onBlur={(e) => void saved(e.target.value)} />,
    );
    const box = screen.getByLabelText<HTMLInputElement>('Name');
    box.focus();
    box.value = 'Typed';
    act(() => void window.dispatchEvent(new Event('beforeunload')));
    expect(saved).toHaveBeenCalledExactlyOnceWith('Typed');
    // "Leave site?" answered with Stay.
    act(() => void vi.runAllTimers());
    expect(document.activeElement).toBe(box);
    expect(isPageLeaving()).toBe(false);
    vi.useRealTimers();
  });

  it('leaves a tick box or a button where it is', () => {
    render(<input type="checkbox" aria-label="Done" />);
    const box = screen.getByLabelText('Done');
    box.focus();
    saveHeldTyping();
    expect(document.activeElement).toBe(box);
  });

  it('has a hook’s newest save land before what is read next', () => {
    function Field() {
      const [held, setHeld] = useState('typed');
      const [saved, setSaved] = useState('none');
      useSaveOnLeave(() => {
        if (!held) return;
        setSaved(held);
        setHeld('');
      });
      return <p>{saved}</p>;
    }
    const { unmount } = render(<Field />);
    act(() => saveHeldTyping());
    expect(screen.getByText('typed')).toBeTruthy();
    unmount();
    expect(() => saveHeldTyping()).not.toThrow();
  });
});
