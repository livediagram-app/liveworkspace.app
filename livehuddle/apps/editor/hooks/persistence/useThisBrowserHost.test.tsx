// @vitest-environment jsdom
// New in Offline (liveworkspace/docs/specs/004-index/one-explorer.md "New in Offline"): the editor panel's Offline host
// makes livehuddle's kind kept in this browser, in the local folder New was pressed in, through `/new?offline=`.
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('@liveworkspace/workbench/hooks/navigation/useAppNavigation', () => ({
  useAppNavigation: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));
// A full page load (an editor /new opened in place would stay open under a client move to /new).
const assign = vi.fn();
vi.mock('@liveworkspace/workbench/lib/app-location', () => ({ assignAppLocation: assign }));
vi.mock('./useOfflineConversion', () => ({ useOfflineConversions: () => ({}) }));

const { useThisBrowserHost } = await import('./useThisBrowserHost');

beforeEach(() => {
  push.mockClear();
  assign.mockClear();
});

describe('the panel’s Offline host: New in Offline', () => {
  it('opens /new asking for one kept Offline in the folder, or at Offline’s root', () => {
    const { result } = renderHook(() => useThisBrowserHost(null, false));
    result.current.create?.('f 1');
    expect(assign).toHaveBeenLastCalledWith('/new?offline=f+1');
    result.current.create?.(null);
    expect(assign).toHaveBeenLastCalledWith('/new?offline=root');
    expect(push).not.toHaveBeenCalled();
  });

  it('asks for one of its other ways to make its kind with `as`', () => {
    const { result } = renderHook(() => useThisBrowserHost(null, false));
    result.current.create?.('f1', 'meeting');
    expect(assign).toHaveBeenCalledWith('/new?offline=f1&as=meeting');
  });
});
