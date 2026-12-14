// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTabChangeView } from './useTabChangeView';

vi.mock('@/lib/space-3d/space-3d-turn', () => ({ resetSpace3DTurn: vi.fn() }));

// A tab change frames the new tab, unless the tab was entered already aimed (following someone there, a nudge).
function setup() {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  const fitTab = vi.fn();
  const skipFitForTabRef = { current: null as string | null };
  const view = renderHook(
    ({ activeId, walking }: { activeId: string; walking: boolean }) =>
      useTabChangeView({ activeId, walking, fitTab, skipFitForTabRef }),
    { initialProps: { activeId: 'a', walking: false } },
  );
  return { ...view, fitTab, skipFitForTabRef };
}

afterEach(() => vi.useRealTimers());

describe('changing tab', () => {
  it('frames the tab a frame after a change', () => {
    const s = setup();
    s.rerender({ activeId: 'b', walking: false });
    vi.advanceTimersToNextFrame();
    expect(s.fitTab).toHaveBeenCalledTimes(1);
  });

  it('leaves a tab entered already aimed (a follow, a nudge) as it was aimed', () => {
    const s = setup();
    s.skipFitForTabRef.current = 'b';
    s.rerender({ activeId: 'b', walking: false });
    vi.advanceTimersToNextFrame();
    expect(s.fitTab).not.toHaveBeenCalled();
  });

  it('never frames while walking', () => {
    const s = setup();
    s.rerender({ activeId: 'b', walking: true });
    vi.advanceTimersToNextFrame();
    expect(s.fitTab).not.toHaveBeenCalled();
  });
});
