// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const trackMock = vi.fn<typeof import('@/lib/telemetry').track>();
vi.mock('@/lib/telemetry', () => ({
  track: (...a: Parameters<typeof trackMock>) => trackMock(...a),
}));

const { useDockPopovers, trackDockPanelOpened } = await import('./useDockPopovers');

const button = () => document.createElement('button');

// docs/specs/017-telemetry/telemetry.md: the popover layouts open Layers and Activity here rather
// than through the desktop un-minimise toggle, so they count here.
describe('useDockPopovers panel-open telemetry', () => {
  beforeEach(() => trackMock.mockReset());

  it('counts a Collaborate open through the popover path', () => {
    const { result } = renderHook(() => useDockPopovers({ current: null }));
    act(() => result.current.handleDockButtonClick('collaborate', button()));
    expect(trackMock.mock.calls).toEqual([['UI', 'Opened', 'Collaborate']]);
  });

  it('counts the tools drawn inside Tools as they open (docs/specs/008-canvas/layout-cleanup.md "Telemetry")', () => {
    trackDockPanelOpened('layers');
    trackDockPanelOpened('tidy-up');
    expect(trackMock.mock.calls).toEqual([
      ['Layer', 'Opened', 'Panel'],
      ['UI', 'Opened', 'TidyUp'],
    ]);
  });

  it('does not count a close', () => {
    const { result } = renderHook(() => useDockPopovers({ current: null }));
    act(() => result.current.handleDockButtonClick('collaborate', button()));
    act(() => result.current.handleDockButtonClick('collaborate', button()));
    expect(trackMock).toHaveBeenCalledOnce();
    expect(result.current.activeDockPanel).toBeNull();
  });

  it('counts nothing for the Explorer', () => {
    const { result } = renderHook(() => useDockPopovers({ current: null }));
    act(() => result.current.handleDockButtonClick('explorer', button()));
    expect(trackMock).not.toHaveBeenCalled();
    expect(result.current.activeDockPanel).toBe('explorer');
  });
});
