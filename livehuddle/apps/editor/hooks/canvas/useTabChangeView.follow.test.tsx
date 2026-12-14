// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import {
  useFollowMe,
  type RemoteViewport,
} from '@liveworkspace/workbench/hooks/collab/useFollowMe';
import { useAimedTabSwitch, useTabChangeView } from './useTabChangeView';

vi.mock('@/lib/space-3d/space-3d-turn', () => ({ resetSpace3DTurn: vi.fn() }));

afterEach(() => vi.useRealTimers());

// Following someone onto another floor keeps following (follow-me-viewport.md "Following also follows their tab"):
// the editor's tab-change framing once moved the follower's view a frame after the jump, which the follow read as a
// gesture of the follower's own, and the follow ended in silence.
describe('following someone onto another floor', () => {
  it('keeps following, on their view', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    const viewport = createViewportStore(1);
    const remoteViewports = createStateStore(
      new Map<string, RemoteViewport>([['p1', { tabId: 'b', pan: { x: 40, y: 50 }, zoom: 2 }]]),
    );
    const skipFitForTabRef = { current: null as string | null };
    // The editor's tab fit: frames the tab at zoom 1.
    const fitTab = () => viewport.setView({ zoom: 1, offset: { x: 0, y: 0 } });
    const { result } = renderHook(() => {
      const [activeId, setActiveId] = useState('a');
      useTabChangeView({ activeId, walking: false, fitTab, skipFitForTabRef });
      const switchAimed = useAimedTabSwitch(skipFitForTabRef, setActiveId);
      const follow = useFollowMe({
        remoteViewports,
        livePresenceIds: ['p1'],
        activeId,
        viewport,
        onFollowTab: switchAimed,
        onNotice: vi.fn(),
      });
      return { activeId, follow };
    });
    act(() => result.current.follow.startFollowing('p1'));
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(result.current.activeId).toBe('b');
    expect(result.current.follow.followingId).toBe('p1');
    expect(viewport.get()).toEqual({ zoom: 2, offset: { x: 40, y: 50 } });
  });
});
