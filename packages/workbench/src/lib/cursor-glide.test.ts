import { describe, expect, it } from 'vitest';
import { GLIDE_MS, glideStep } from './cursor-glide';

// liveworkspace/docs/specs/011-workbench/peer-activity.md "Cursors glide and rest".
describe('glideStep', () => {
  it('eases towards the target, most of the way within GLIDE_MS, and snaps on arrival', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 100, y: -40 };
    const early = glideStep(from, to, 16);
    expect(early.done).toBe(false);
    expect(early.x).toBeGreaterThan(0);
    expect(early.x).toBeLessThan(100);
    expect(early.y).toBeLessThan(0);
    // Frame by frame at 60 Hz: 95% of the way by GLIDE_MS, and on the target soon after.
    let p = { ...from };
    let t = 0;
    let done = false;
    while (!done && t < 1000) {
      const step = glideStep(p, to, 16);
      p = { x: step.x, y: step.y };
      done = step.done;
      t += 16;
      if (t >= GLIDE_MS && t < GLIDE_MS + 16) expect(p.x).toBeGreaterThan(90);
    }
    expect(done).toBe(true);
    expect(p).toEqual(to);
    expect(t).toBeLessThan(GLIDE_MS * 4);
  });

  it('never overshoots, and stays put with no time passed', () => {
    const step = glideStep({ x: 0, y: 0 }, { x: 10, y: 10 }, 10_000);
    expect(step).toEqual({ x: 10, y: 10, done: true });
    expect(glideStep({ x: 3, y: 4 }, { x: 10, y: 10 }, 0)).toEqual({ x: 3, y: 4, done: false });
  });

  it('snaps at once under reduced motion (no time to glide over)', () => {
    expect(glideStep({ x: 0, y: 0 }, { x: 50, y: 50 }, 1, 0)).toEqual({ x: 50, y: 50, done: true });
  });
});
