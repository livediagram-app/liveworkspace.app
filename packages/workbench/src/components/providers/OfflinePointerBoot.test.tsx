// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const stop = vi.fn();
const start = vi.fn((_app: string) => stop);
vi.mock('../../lib/offline-pointers', () => ({
  startOfflinePointers: (app: string) => start(app),
}));

const { OfflinePointerBoot } = await import('./OfflinePointerBoot');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app": each editor's root layout mounts
// the writer once, for its own app, and stops it as it goes.
it('starts the app’s pointers once, renders nothing, and stops them on unmount', () => {
  const { container, rerender, unmount } = render(<OfflinePointerBoot app="livediagram" />);
  expect(container.innerHTML).toBe('');
  expect(start).toHaveBeenCalledWith('livediagram');
  rerender(<OfflinePointerBoot app="livediagram" />);
  expect(start).toHaveBeenCalledTimes(1);
  unmount();
  expect(stop).toHaveBeenCalledTimes(1);
});

// The action page sends the list itself once its action is done: one write per action.
it('starts nothing on the Offline action page', () => {
  for (const path of ['/offline-action', '/offline-action/']) {
    window.history.replaceState(null, '', `${path}?do=delete&id=d1`);
    const { unmount } = render(<OfflinePointerBoot app="livediagram" />);
    unmount();
  }
  window.history.replaceState(null, '', '/');
  expect(start).not.toHaveBeenCalled();
});
