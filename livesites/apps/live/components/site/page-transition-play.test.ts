// @vitest-environment jsdom
// The Page Transition from the editor's side (site-editor.md "Page transitions on the canvas"): the old page's way out,
// held hidden while the change is made, then the new page's way in; at once with None or under reduced motion.
import { afterEach, describe, expect, it, vi } from 'vitest';

const reduced = { on: false };
vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => reduced.on,
}));

const { OUT_MAX_MS, playPageChange, transitionDirection } = await import('./page-transition-play');

type Played = { keyframes: Keyframe[]; options: KeyframeAnimationOptions; cancelled: boolean };

/** A box whose animations finish at once, each one noted. */
function box() {
  const played: Played[] = [];
  const el = document.createElement('div');
  el.animate = (keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    const p: Played = { keyframes, options, cancelled: false };
    played.push(p);
    return {
      finished: Promise.resolve(),
      cancel: () => {
        p.cancelled = true;
      },
    } as unknown as Animation;
  };
  return { el, played };
}

afterEach(() => {
  reduced.on = false;
});

describe('playPageChange', () => {
  it('changes at once with no transition', async () => {
    const { el, played } = box();
    const change = vi.fn();
    await playPageChange({ theme: {}, direction: 'forward', box: () => el, change });
    expect(change).toHaveBeenCalledOnce();
    expect(played).toHaveLength(0);
  });

  it('changes at once under reduced motion', async () => {
    reduced.on = true;
    const { el, played } = box();
    const change = vi.fn();
    await playPageChange({
      theme: { transition: 'fade' },
      direction: 'forward',
      box: () => el,
      change,
    });
    expect(change).toHaveBeenCalledOnce();
    expect(played).toHaveLength(0);
  });

  it('plays the way out short, holds the box hidden through the change, then plays the way in', async () => {
    const { el, played } = box();
    const seen: number[] = [];
    await playPageChange({
      theme: { transition: 'rise', transitionSpeed: 'slow' },
      direction: 'forward',
      box: () => el,
      change: () => {
        seen.push(played.length);
      },
    });
    // Out, hold, then in.
    expect(seen).toEqual([2]);
    expect(played).toHaveLength(3);
    expect(played[0]!.options.duration).toBeLessThanOrEqual(OUT_MAX_MS);
    expect(played[1]!.keyframes).toEqual([{ opacity: 0 }, { opacity: 0 }]);
    expect(played[2]!.keyframes[0]).toMatchObject({ opacity: 0, transform: 'translateY(24px)' });
    expect(played[2]!.options.delay).toBe(0);
    // Nothing is left on the box at rest.
    expect(played.every((p) => p.cancelled)).toBe(true);
  });

  it('plays no way out for Wipe, whose old page only waits', async () => {
    const { el, played } = box();
    await playPageChange({
      theme: { transition: 'wipe' },
      direction: 'back',
      box: () => el,
      change: () => {},
    });
    expect(played).toHaveLength(2);
    expect(played[1]!.keyframes[0]).toMatchObject({ clipPath: 'inset(0 100% 0 0)' });
  });
});

describe('transitionDirection', () => {
  it('goes back to an earlier page, forward otherwise', () => {
    const order = ['a', 'b', 'c'];
    expect(transitionDirection(order, 'c', 'a')).toBe('back');
    expect(transitionDirection(order, 'a', 'c')).toBe('forward');
    expect(transitionDirection(order, null, 'a')).toBe('forward');
    expect(transitionDirection(order, 'x', 'a')).toBe('forward');
  });
});
