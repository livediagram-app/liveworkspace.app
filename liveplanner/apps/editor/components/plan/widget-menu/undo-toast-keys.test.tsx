// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastProvider, useToast, type ToastApi } from '@liveworkspace/ui/toast';
import { slotRemovedKey, useCloseRemovedToasts, widgetRemovedKey } from './undo-toast-keys';

// docs/specs/026-plan/board-widgets.md "The widget menu": a Remove toast closes once what it took off is back, however
// it came back.
afterEach(cleanup);

function Host({ here, apiRef }: { here: string[]; apiRef: { current: ToastApi | null } }) {
  const toast = useToast();
  useEffect(() => {
    apiRef.current = toast;
  }, [apiRef, toast]);
  useCloseRemovedToasts(here);
  return null;
}

function mount(here: string[]) {
  const apiRef: { current: ToastApi | null } = { current: null };
  const view = render(
    <ToastProvider>
      <Host here={here} apiRef={apiRef} />
    </ToastProvider>,
  );
  const raise = (key: string, message: string) =>
    act(() =>
      apiRef.current?.action({
        key,
        message,
        important: true,
        actions: [{ label: 'Undo', onSelect: () => {} }],
      }),
    );
  const rerender = (next: string[]) =>
    view.rerender(
      <ToastProvider>
        <Host here={next} apiRef={apiRef} />
      </ToastProvider>,
    );
  return { raise, rerender };
}

describe('useCloseRemovedToasts', () => {
  it('names a widget by its board and a slot by its id', () => {
    expect(widgetRemovedKey('b1', 'mine')).toBe('widget-removed:b1:mine');
    expect(slotRemovedKey('s1')).toBe('slot-removed:s1');
  });

  it('closes the toast of what is back, and only that one', async () => {
    const a = widgetRemovedKey('b', 'mine');
    const b = widgetRemovedKey('b', 'count');
    const { raise, rerender } = mount(['types']);
    raise(a, 'Removed Only Mine.');
    raise(b, 'Removed Item Count.');
    expect(await screen.findByText('Removed Only Mine.')).toBeTruthy();
    rerender(['types', a]);
    await waitFor(() => expect(screen.queryByText('Removed Only Mine.')).toBeNull(), {
      timeout: 3000,
    });
    expect(screen.getByText('Removed Item Count.')).toBeTruthy();
  });

  it('does nothing while nothing is here', async () => {
    const { raise, rerender } = mount([]);
    raise(slotRemovedKey('s'), 'Removed Plan.');
    rerender([]);
    expect(await screen.findByText('Removed Plan.')).toBeTruthy();
  });
});
