// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import type { AvatarPoint } from '../walk';
import type { AvatarSceneElement } from '../scene';
import type { AvatarSnapshot } from './avatarWalkTypes';
import { useAvatarWalk } from './useAvatarWalk';
import { avatarPadCore } from '../pad-art';
import { PAD_SPOT_GAP } from '../pad';
import { PAD_WAVE_DELAY_MS } from './useAvatarWalkEntry';

// Pressing a low Walk In button (docs/specs/008-canvas/avatar-mode.md "Entering from a button", Work Tracker #484): a
// character put down within the walk's follow margin of an edge, behind the bottom-right cluster, brings the view just
// far enough to show it, as the camera follow does while walking.

// A 1000 x 800 canvas whose content starts at its top-left corner, so a canvas point at zoom 1 is its screen point.
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
const node = (box: DOMRect) => ({ getBoundingClientRect: () => box }) as HTMLDivElement;

function pressAt(point: AvatarPoint, offset = { x: 40, y: -20 }) {
  const setViewportOffset = vi.fn();
  const hook = renderHook(() =>
    useAvatarWalk({
      active: true,
      config: DEFAULT_AVATAR_CONFIG,
      onToggleGender: vi.fn(),
      elements: [],
      mainRef: { current: node(rect(0, 0, 1000, 800)) },
      wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
      viewportOffset: offset,
      viewportZoom: 1,
      setViewportOffset,
      spawnAtRef: { current: point },
    }),
  );
  return { ...hook, setViewportOffset };
}

describe('useAvatarWalk entering from a button', () => {
  it('brings a low spot out from behind the bottom chrome, adding to the view', () => {
    // 760 px down an 800 px view: 80 px inside the 120 px follow margin.
    const { result, setViewportOffset } = pressAt({ x: 500, y: 760 });
    expect(result.current.readPos()).toEqual({ x: 500, y: 760 });
    expect(setViewportOffset).toHaveBeenCalledTimes(1);
    expect(setViewportOffset).toHaveBeenCalledWith({ x: 40, y: -100 });
  });

  it('brings a spot near a side in sideways too', () => {
    const { setViewportOffset } = pressAt({ x: 950, y: 400 });
    expect(setViewportOffset).toHaveBeenCalledWith({ x: -30, y: -20 });
  });

  it('leaves the view alone for a spot well inside it', () => {
    const { setViewportOffset } = pressAt({ x: 500, y: 400 });
    expect(setViewportOffset).not.toHaveBeenCalled();
  });

  it('brings in a spot the press put just past the bottom edge, under the chrome', () => {
    const { result, setViewportOffset } = pressAt({ x: 500, y: 830 });
    expect(result.current.readPos()).toEqual({ x: 500, y: 830 });
    expect(setViewportOffset).toHaveBeenCalledWith({ x: 40, y: -170 });
  });
});

// Back from a detour to Edit on the same tab (avatar-pad.md "Starting on the pad" step 0): the character carries on
// where it was left while that spot is on screen, not back on the tab's Avatar Pad; another tab lands on the pad.
const PAD = {
  id: 'pad',
  type: 'shape',
  shape: 'avatar-pad',
  x: 600,
  y: 500,
  width: 128,
  height: 80,
} as const;
describe('useAvatarWalk coming back from a detour', () => {
  type Props = { active: boolean; resumeKey: string; withPad: boolean };
  // Walking at 200, 300 on a tab; the pad is added while in Edit, then Walk comes back on `resumeKey`.
  function detour(resumeKey: string) {
    const hook = renderHook(
      ({ active, resumeKey: key, withPad }: Props) =>
        useAvatarWalk({
          active,
          config: DEFAULT_AVATAR_CONFIG,
          onToggleGender: vi.fn(),
          elements: withPad ? [PAD] : [],
          mainRef: { current: node(rect(0, 0, 1000, 800)) },
          wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
          viewportOffset: { x: 0, y: 0 },
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          spawnAtRef: { current: active && !withPad ? { x: 200, y: 300 } : null },
          resumeKey: key,
        }),
      { initialProps: { active: true, resumeKey: 'tab-a', withPad: false } },
    );
    expect(hook.result.current.readPos()).toEqual({ x: 200, y: 300 });
    hook.rerender({ active: false, resumeKey: 'tab-a', withPad: true });
    hook.rerender({ active: true, resumeKey, withPad: true });
    return hook.result.current.readPos();
  }

  it('resumes where it was left on the same tab', () => {
    expect(detour('tab-a')).toEqual({ x: 200, y: 300 });
  });

  it('lands on the pad on another tab', () => {
    expect(detour('tab-b')).not.toEqual({ x: 200, y: 300 });
  });
});

// Walking on to another tab (avatar-mode.md "Changing tab"): the mode stays on, and the character arrives as a fresh
// entry there (the new tab's pad), never at the spot it held on the tab it left; a lift's landing still wins.
describe('useAvatarWalk walking on to another tab', () => {
  type Props = { resumeKey: string; withPad: boolean };
  function onTabs() {
    return renderHook(
      ({ resumeKey, withPad }: Props) =>
        useAvatarWalk({
          active: true,
          config: DEFAULT_AVATAR_CONFIG,
          onToggleGender: vi.fn(),
          elements: withPad ? [PAD] : [],
          mainRef: { current: node(rect(0, 0, 1000, 800)) },
          wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
          viewportOffset: { x: 0, y: 0 },
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          spawnAtRef: { current: withPad ? null : { x: 200, y: 300 } },
          resumeKey,
        }),
      { initialProps: { resumeKey: 'tab-a', withPad: false } },
    );
  }

  it("arrives on the new tab's pad, not where it stood on the last one", () => {
    const hook = onTabs();
    expect(hook.result.current.readPos()).toEqual({ x: 200, y: 300 });
    hook.rerender({ resumeKey: 'tab-b', withPad: true });
    const at = hook.result.current.readPos()!;
    expect(at).not.toEqual({ x: 200, y: 300 });
    expect(at.x).toBeGreaterThan(PAD.x);
    expect(at.x).toBeLessThan(PAD.x + PAD.width);
  });

  it('tells everyone where it stands on the new tab at once, and again as its pieces come', () => {
    const onPresence = vi.fn<(at: AvatarSnapshot | null) => void>();
    const main = { current: node(rect(0, 0, 1000, 800)) };
    const box = { id: 'c', type: 'shape', shape: 'square', x: 0, y: 0, width: 9, height: 9 };
    const hook = renderHook(
      ({ resumeKey, elements }: { resumeKey: string; elements: readonly AvatarSceneElement[] }) =>
        useAvatarWalk({
          active: true,
          config: DEFAULT_AVATAR_CONFIG,
          onToggleGender: vi.fn(),
          elements,
          mainRef: main,
          wrapperRef: main,
          viewportOffset: { x: 0, y: 0 },
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          onPresence,
          resumeKey,
        }),
      { initialProps: { resumeKey: 'tab-a', elements: [box] as readonly AvatarSceneElement[] } },
    );
    const told = () => {
      const last = onPresence.mock.calls.at(-1)?.[0];
      onPresence.mockClear();
      return last && { x: last.x, y: last.y };
    };
    told();
    // Still loading, then its pieces: each arrival leaves (null) and must say where it landed.
    hook.rerender({ resumeKey: 'tab-b', elements: [] });
    expect(told()).toEqual(hook.result.current.readPos());
    hook.rerender({ resumeKey: 'tab-b', elements: [PAD] });
    expect(told()).toEqual(hook.result.current.readPos());
  });

  it('stands up when it changes tab seated', () => {
    const chair = {
      id: 'chair',
      type: 'shape',
      shape: 'chair',
      x: 100,
      y: 100,
      width: 40,
      height: 40,
    };
    const hook = renderHook(
      ({ resumeKey, elements }: { resumeKey: string; elements: readonly { id: string }[] }) =>
        useAvatarWalk({
          active: true,
          config: DEFAULT_AVATAR_CONFIG,
          onToggleGender: vi.fn(),
          elements: elements as never,
          mainRef: { current: node(rect(0, 0, 1000, 800)) },
          wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
          viewportOffset: { x: 0, y: 0 },
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          resumeKey,
        }),
      { initialProps: { resumeKey: 'tab-a', elements: [chair] as readonly { id: string }[] } },
    );
    act(() => hook.result.current.sitOn('chair', { x: 120, y: 120 }, 'down', 0));
    expect(hook.result.current.seatedOn).toBe('chair');
    hook.rerender({ resumeKey: 'tab-b', elements: [PAD] });
    expect(hook.result.current.seatedOn).toBeNull();
    expect(hook.result.current.seatClaim).toBeNull();
  });

  it("keeps a lift's landing", () => {
    const hook = onTabs();
    act(() => hook.result.current.teleportTo({ x: 420, y: 260 }, undefined, true));
    hook.rerender({ resumeKey: 'tab-b', withPad: true });
    expect(hook.result.current.readPos()).toEqual({ x: 420, y: 260 });
  });
});

describe('useAvatarWalk walking on to a tab still loading', () => {
  it('lands on its pad once its pieces arrive', () => {
    const hook = renderHook(
      ({ resumeKey, elements }: { resumeKey: string; elements: (typeof PAD)[] }) =>
        useAvatarWalk({
          active: true,
          config: DEFAULT_AVATAR_CONFIG,
          onToggleGender: vi.fn(),
          elements,
          mainRef: { current: node(rect(0, 0, 1000, 800)) },
          wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
          viewportOffset: { x: 0, y: 0 },
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          resumeKey,
        }),
      { initialProps: { resumeKey: 'tab-a', elements: [] as (typeof PAD)[] } },
    );
    hook.rerender({ resumeKey: 'tab-b', elements: [] });
    hook.rerender({ resumeKey: 'tab-b', elements: [PAD] });
    const at = hook.result.current.readPos()!;
    expect(at.x).toBeGreaterThan(PAD.x);
    expect(at.x).toBeLessThan(PAD.x + PAD.width);
  });

  // QA 2026-11-30: a guest's share link opened walking before Level 2's pieces came, and stood where the view's middle
  // was (a meeting room) instead of on the pad.
  it('lands on the pad when the mode opened before the first pieces came', () => {
    const hook = renderHook(
      ({ elements }: { elements: (typeof PAD)[] }) =>
        useAvatarWalk({
          active: true,
          config: DEFAULT_AVATAR_CONFIG,
          onToggleGender: vi.fn(),
          elements,
          mainRef: { current: node(rect(0, 0, 1000, 800)) },
          wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
          viewportOffset: { x: 0, y: 0 },
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          resumeKey: 'tab-a',
        }),
      { initialProps: { elements: [] as (typeof PAD)[] } },
    );
    hook.rerender({ elements: [PAD] });
    const at = hook.result.current.readPos()!;
    expect(at.x).toBeGreaterThan(PAD.x);
    expect(at.x).toBeLessThan(PAD.x + PAD.width);
  });

  // avatar-pad.md "Somebody on the pad already": arriving where someone stands puts you beside them.
  it('lands beside someone already standing on the pad', () => {
    const core = avatarPadCore(PAD);
    const hook = renderHook(() =>
      useAvatarWalk({
        active: true,
        config: DEFAULT_AVATAR_CONFIG,
        onToggleGender: vi.fn(),
        elements: [PAD],
        mainRef: { current: node(rect(0, 0, 1000, 800)) },
        wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
        viewportOffset: { x: 0, y: 0 },
        viewportZoom: 1,
        setViewportOffset: vi.fn(),
        resumeKey: 'tab-a',
        readOthers: () => [core],
      }),
    );
    const at = hook.result.current.readPos()!;
    expect(Math.hypot(at.x - core.x, at.y - core.y)).toBeGreaterThanOrEqual(PAD_SPOT_GAP);
    expect(at.x).toBeLessThan(PAD.x + PAD.width);
  });

  // A guest's list of who is on the tab arrives a moment after the pad: someone found standing there by the time of
  // the hello wave is stepped off beside, then waved at.
  it('steps off beside someone it learns stands on the pad, before waving', () => {
    vi.useFakeTimers();
    try {
      const core = avatarPadCore(PAD);
      let others: AvatarPoint[] = [];
      const hook = renderHook(() =>
        useAvatarWalk({
          active: true,
          config: DEFAULT_AVATAR_CONFIG,
          onToggleGender: vi.fn(),
          elements: [PAD],
          mainRef: { current: node(rect(0, 0, 1000, 800)) },
          wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
          viewportOffset: { x: 0, y: 0 },
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          resumeKey: 'tab-a',
          readOthers: () => others,
        }),
      );
      expect(hook.result.current.readPos()).toEqual(core);
      others = [core];
      act(() => {
        vi.advanceTimersByTime(PAD_WAVE_DELAY_MS + 2_000);
      });
      const at = hook.result.current.readPos()!;
      expect(Math.hypot(at.x - core.x, at.y - core.y)).toBeGreaterThanOrEqual(PAD_SPOT_GAP - 1);
    } finally {
      vi.useRealTimers();
    }
  });
});
