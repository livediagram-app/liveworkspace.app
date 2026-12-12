// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  labelOpacity,
  ORBIT_MAX_STEP_S,
  orbitClock,
  OrbitField,
  Orbiter,
  ReduceMotionCtx,
  ringPoint,
  subscribeOrbit,
  type Ring,
} from './orbit';

// The orbits (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour", Orbits): slow laps, labels hidden behind
// the prism, one frame loop that resumes rather than jumps, and still under reduced motion.

const ring: Ring = { cx: 500, cy: 220, rx: 330, ry: 110, tilt: 0, lap: 60, dir: 1 };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  orbitClock.set(0);
});

describe('the ring', () => {
  it('places an item by its start and the time, a lap every `lap` seconds, either way', () => {
    const start = ringPoint(ring, 0, 0);
    expect(start).toMatchObject({ x: 830, y: 220 });
    const quarter = ringPoint(ring, 0, 15);
    expect(quarter.x).toBeCloseTo(500);
    expect(quarter.y).toBeCloseTo(330);
    expect(quarter.depth).toBeCloseTo(1);
    const lap = ringPoint(ring, 0, 60);
    expect(lap.x).toBeCloseTo(830);
    const back = ringPoint({ ...ring, dir: -1 }, 0, 15);
    expect(back.depth).toBeCloseTo(-1);
    const tilted = ringPoint({ ...ring, tilt: 90 }, 0, 0);
    expect(tilted.x).toBeCloseTo(500);
    expect(tilted.y).toBeCloseTo(550);
  });

  it('hides a label behind the prism and fades it in as its item comes out', () => {
    const hub = { x: 500, y: 200, half: 80 };
    expect(labelOpacity({ x: 500, y: 100, depth: -1 }, hub)).toBe(0);
    expect(labelOpacity({ x: 625, y: 120, depth: -0.5 }, hub)).toBeCloseTo(0.5);
    expect(labelOpacity({ x: 800, y: 150, depth: -0.2 }, hub)).toBe(1);
    expect(labelOpacity({ x: 500, y: 330, depth: 1 }, hub)).toBe(1);
  });
});

describe('the clock', () => {
  it('advances on each frame, never more than the most one frame may, and stops with no one listening', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const seen: number[] = [];
    const stop = subscribeOrbit((t) => seen.push(t));
    frames.shift()!(1000);
    frames.shift()!(1016);
    // A hidden tab: frames stopped for a minute.
    frames.shift()!(61_016);
    expect(seen[0]).toBe(0);
    expect(seen[1]).toBeCloseTo(0.016);
    expect(seen[2]).toBeCloseTo(0.016 + ORBIT_MAX_STEP_S);
    stop();
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });
});

describe('an orbiting item', () => {
  it('moves each frame while shown, behind the prism at the ring’s top, and stands still under reduced motion', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const hub = { x: 500, y: 200, half: 80 };
    const { container } = render(
      <OrbitField phone={false}>
        <Orbiter ring={ring} angle={0} hub={hub} label={<span>Drive</span>}>
          <span>badge</span>
        </Orbiter>
      </OrbitField>,
    );
    const item = container.querySelector<HTMLElement>('[data-orbiter]')!;
    const first = item.style.transform;
    act(() => {
      frames.shift()!(0);
      frames.shift()!(100);
    });
    expect(item.style.transform).not.toBe(first);
    orbitClock.set(45);
    act(() => frames.shift()!(100));
    expect(item.style.zIndex).toBe('1');
    cleanup();
    const still = render(
      <ReduceMotionCtx.Provider value>
        <OrbitField phone={false}>
          <Orbiter ring={ring} angle={0} hub={hub}>
            <span>badge</span>
          </Orbiter>
        </OrbitField>
      </ReduceMotionCtx.Provider>,
    );
    expect(still.container.querySelector<HTMLElement>('[data-orbiter]')!.style.transform).toBe(
      first,
    );
  });

  it('runs only the picture shown: the phone’s is still on a desktop', () => {
    const request = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', request);
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    render(
      <OrbitField phone>
        <Orbiter ring={ring} angle={0} hub={{ x: 0, y: 0, half: 1 }}>
          <span />
        </Orbiter>
      </OrbitField>,
    );
    expect(request).not.toHaveBeenCalled();
  });
});
