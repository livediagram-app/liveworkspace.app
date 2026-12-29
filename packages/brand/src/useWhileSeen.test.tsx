// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandMark } from './Brand';

// The hero orbit's centre: the hover turn on a loop, only while the mark is seen (site.md "The front door").
type Listener = () => void;
// Pending frames by id, so a cancelled frame never runs (as the browser's).
let frames = new Map<number, FrameRequestCallback>();
let nextFrame = 0;
let observers: { callback: IntersectionObserverCallback; disconnected: boolean }[] = [];
let reduce: { matches: boolean; listeners: Listener[] };

const step = (ms: number) =>
  act(() => {
    const due = [...frames.values()];
    frames.clear();
    due.forEach((cb) => cb(performance.now() + ms)); // wall-clock: a fake frame's timestamp, not a budget
  });
const lid = (container: HTMLElement) => container.querySelector('path')!.getAttribute('d');
const intersect = (isIntersecting: boolean) =>
  act(() =>
    observers
      .at(-1)!
      .callback([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver),
  );
const setHidden = (hidden: boolean) =>
  act(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: hidden ? 'hidden' : 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });

beforeEach(() => {
  frames = new Map();
  observers = [];
  reduce = { matches: false, listeners: [] };
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    frames.set(++nextFrame, cb);
    return nextFrame;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    frames.delete(id);
  });
  window.matchMedia = vi.fn(() => ({
    get matches() {
      return reduce.matches;
    },
    addEventListener: (_: string, fn: Listener) => reduce.listeners.push(fn),
    removeEventListener: (_: string, fn: Listener) => {
      reduce.listeners = reduce.listeners.filter((l) => l !== fn);
    },
  })) as never;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      entry: { callback: IntersectionObserverCallback; disconnected: boolean };
      constructor(callback: IntersectionObserverCallback) {
        this.entry = { callback, disconnected: false };
        observers.push(this.entry);
      }
      observe() {}
      disconnect() {
        this.entry.disconnected = true;
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
});

describe('a looping mark', () => {
  it('opens and turns while on screen, and keeps turning', () => {
    const { container } = render(<BrandMark app="livediagram" loop />);
    const rest = lid(container);
    expect(frames.size).toBe(0);
    intersect(true);
    step(1000);
    const first = lid(container);
    expect(first).not.toBe(rest);
    step(1500);
    expect(lid(container)).not.toBe(first);
    expect(frames.size).toBe(1);
  });

  it('settles home when scrolled off screen, and starts again on return', () => {
    const { container } = render(<BrandMark app="livediagram" loop />);
    const rest = lid(container);
    intersect(true);
    step(1000);
    intersect(false);
    step(0);
    step(5000);
    expect(lid(container)).toBe(rest);
    expect(frames.size).toBe(0);
    intersect(true);
    step(1000);
    expect(lid(container)).not.toBe(rest);
  });

  it('settles home while the tab is hidden', () => {
    const { container } = render(<BrandMark app="livediagram" loop />);
    const rest = lid(container);
    intersect(true);
    step(1000);
    setHidden(true);
    step(0);
    step(5000);
    expect(lid(container)).toBe(rest);
    expect(frames.size).toBe(0);
    setHidden(false);
    step(1000);
    expect(lid(container)).not.toBe(rest);
  });

  it('holds still under reduced motion, and goes to rest when it is turned on mid-turn', () => {
    reduce.matches = true;
    const still = render(<BrandMark app="livediagram" loop />);
    intersect(true);
    expect(frames.size).toBe(0);
    still.unmount();

    reduce.matches = false;
    const { container } = render(<BrandMark app="livediagram" loop />);
    const rest = lid(container);
    intersect(true);
    step(1000);
    expect(lid(container)).not.toBe(rest);
    reduce.matches = true;
    act(() => reduce.listeners.forEach((l) => l()));
    expect(lid(container)).toBe(rest);
    expect(frames.size).toBe(0);
  });

  it('stops watching once unmounted', () => {
    const { unmount } = render(<BrandMark app="livediagram" loop />);
    unmount();
    expect(observers.every((o) => o.disconnected)).toBe(true);
    expect(reduce.listeners).toHaveLength(0);
  });

  it('counts as on screen where IntersectionObserver is missing', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { container } = render(<BrandMark app="livediagram" loop />);
    const rest = lid(container);
    step(1000);
    expect(lid(container)).not.toBe(rest);
  });

  it('watches nothing without loop', () => {
    render(<BrandMark app="livediagram" />);
    expect(observers).toHaveLength(0);
    expect(frames.size).toBe(0);
  });
});
