// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, TOAST_TIMEOUT_MS } from '@liveworkspace/ui/toast';
import { askTokenUntilKnown } from '@liveworkspace/auth-client/token-answer';
import {
  ACCOUNT_UNREACHABLE_COPY,
  AccountUnreachableNotice,
  retryAccount,
} from './AccountUnreachableNotice';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function mount(onRetry?: () => void) {
  return render(
    <ToastProvider>
      <AccountUnreachableNotice onRetry={onRetry} />
    </ToastProvider>,
  );
}

// liveworkspace/docs/specs/003-accounts/accounts.md "The editors": a standing warning toast.
describe('AccountUnreachableNotice', () => {
  it('says what happened as a polite warning toast, and Try Again asks again', () => {
    const onRetry = vi.fn();
    mount(onRetry);
    const status = screen.getByRole('status');
    expect(status.getAttribute('data-toast-tone')).toBe('warning');
    expect(status.textContent).toContain(ACCOUNT_UNREACHABLE_COPY.message);
    fireEvent.click(screen.getByRole('button', { name: ACCOUNT_UNREACHABLE_COPY.retry }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  // Work Tracker 1750: Try Again asks again at once and keeps the page; it reloads only when nothing is asking.
  it('reloads the page by default when no ask is waiting', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    try {
      mount();
      fireEvent.click(screen.getByRole('button', { name: ACCOUNT_UNREACHABLE_COPY.retry }));
      expect(reload).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("by default ends the bridge's wait between asks and asks again, without a reload", async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    let n = 0;
    const ask = vi.fn(async () =>
      n++ === 0
        ? ({ kind: 'unknown', reason: 'timeout' } as const)
        : ({ kind: 'signed-in', session: 's' } as const),
    );
    // A wait that never ends by itself: only Try Again can move the loop on.
    const answer = askTokenUntilKnown(ask, { wait: () => new Promise<void>(() => {}) });
    try {
      await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
      mount();
      fireEvent.click(screen.getByRole('button', { name: ACCOUNT_UNREACHABLE_COPY.retry }));
      expect(await answer).toEqual({ kind: 'signed-in', session: 's' });
      expect(ask).toHaveBeenCalledTimes(2);
      expect(reload).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('retryAccount reloads only when the ask-now finds no loop', () => {
    const reload = vi.fn();
    retryAccount(() => true, reload);
    expect(reload).not.toHaveBeenCalled();
    retryAccount(() => false, reload);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('stands until the account answers, then leaves by itself; it can be closed', () => {
    vi.useFakeTimers();
    const { rerender } = mount(() => {});
    act(() => {
      vi.advanceTimersByTime(TOAST_TIMEOUT_MS.warning * 3);
    });
    expect(screen.getByRole('status').textContent).toContain(ACCOUNT_UNREACHABLE_COPY.message);
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy();
    rerender(<ToastProvider>{null}</ToastProvider>);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });
});
