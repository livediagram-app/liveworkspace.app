// @vitest-environment jsdom

import { act, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import { AVATAR_HEARTBEAT_MS } from '../walk';
import type { AvatarSnapshot } from './avatarWalkTypes';
import { useAvatarWalk } from './useAvatarWalk';

// The end of a walk, a hop or a move (docs/specs/008-canvas/avatar-mode.md "Realtime"): the room is told the stop as
// it happens, and that the character stands when its tab goes out of sight mid-move, never left to the heartbeat.

let visibility: DocumentVisibilityState = 'visible';
beforeEach(() => {
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup() {
  const onPresence = vi.fn<(snapshot: AvatarSnapshot | null) => void>();
  const hook = renderHook(() =>
    useAvatarWalk({
      active: true,
      config: DEFAULT_AVATAR_CONFIG,
      onToggleGender: vi.fn(),
      elements: [],
      mainRef: { current: null },
      wrapperRef: { current: null },
      viewportOffset: { x: 0, y: 0 },
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      onPresence,
      peers: 1,
    }),
  );
  act(() => hook.result.current.teleportTo({ x: 40, y: 60 }));
  // Just past a heartbeat, so the next is a whole interval away.
  wait(AVATAR_HEARTBEAT_MS + 10);
  onPresence.mockClear();
  return { ...hook, onPresence };
}
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const last = (fn: { mock: { calls: [AvatarSnapshot | null][] } }) => fn.mock.calls.at(-1)?.[0];
const hide = () =>
  act(() => {
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
  });

describe('the end of a move, told to the room', () => {
  it('says the walk stopped, once, as it stops', () => {
    const { result, onPresence } = setup();
    act(() => result.current.walkTo({ x: 80, y: 60 }));
    wait(1500);
    expect(last(onPresence)).toMatchObject({ x: 80, y: 60, walking: false });
    const sent = onPresence.mock.calls.length;
    wait(500);
    expect(onPresence).toHaveBeenCalledTimes(sent);
  });

  it('says a Behaviour is over as it ends', () => {
    const { result, onPresence } = setup();
    act(() => result.current.playReaction('thumbs-up'));
    wait(100);
    expect(last(onPresence)?.reaction?.kind).toBe('thumbs-up');
    wait(2800);
    expect(last(onPresence)).toMatchObject({ walking: false, lift: 0 });
    expect(last(onPresence)?.reaction).toBeUndefined();
  });

  it('stands the character for everyone when the tab goes out of sight mid-move', () => {
    const { result, onPresence } = setup();
    act(() => result.current.playReaction('jumping-jacks'));
    wait(300);
    expect(last(onPresence)?.reaction).toBeDefined();
    hide();
    expect(last(onPresence)).toMatchObject({ x: 40, y: 60, walking: false, lift: 0 });
    expect(last(onPresence)?.reaction).toBeUndefined();
  });

  it('says nothing more on hiding while it stands still', () => {
    const { onPresence } = setup();
    hide();
    expect(onPresence).not.toHaveBeenCalled();
  });

  it('says nothing on the tab being left when a walk ends in travel', () => {
    const { result, onPresence } = setup();
    act(() => result.current.walkTo({ x: 900, y: 60 }));
    wait(200);
    onPresence.mockClear();
    act(() => result.current.teleportTo({ x: 5, y: 5 }, 'far-portal', true));
    wait(200);
    expect(onPresence).not.toHaveBeenCalled();
  });

  // avatar-mode.md "Actions": a Behaviour plays on the spot, so setting off ends it rather than sliding through it.
  it.each<[string, (walk: ReturnType<typeof useAvatarWalk>) => void]>([
    ['a click', (walk) => walk.walkTo({ x: 400, y: 60 })],
    ['an arrow', () => void fireEvent.keyDown(window, { key: 'ArrowRight' })],
    ['a push from a peer', (walk) => walk.shove(1, 0)],
  ])('ends a Behaviour when %s sets the character off', (_how, setOff) => {
    const { result, onPresence } = setup();
    act(() => result.current.playReaction('cheer'));
    wait(200);
    expect(result.current.poseStore.get().pose).not.toBeNull();
    act(() => setOff(result.current));
    wait(100);
    expect(result.current.poseStore.get()).toMatchObject({ pose: null, lift: 0, walking: true });
    expect(last(onPresence)?.walking).toBe(true);
    expect(last(onPresence)?.reaction).toBeUndefined();
  });
});
