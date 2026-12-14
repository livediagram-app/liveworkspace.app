import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The staggered entrance (theme.css), shared by every app and the site since Work Tracker 1830 moved it out of each
// app's globals.css. It carries a per-item animation-delay; the reduced-motion rules collapse animation-duration but
// say nothing about delay, so without its own overrides a delayed item would sit invisible (backwards fill) for a beat
// nobody sees. Read the stylesheet: the rule is statable in words and there is no runtime that would notice it missing.
const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8');

function block(selector: string): string {
  const at = css.indexOf(selector);
  expect(at, `${selector} is defined`).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
}

describe('.stagger-enter and .stagger-children', () => {
  it('delays by the item index, capped, and holds the keyframe start until then', () => {
    const rule = block('.stagger-enter,\n.stagger-children > * {').replace(/\s+/g, ' ');
    // The beat and its cap are the shared cascade tokens, so a cascade of any length settles within the 250ms motion
    // budget (docs/specs/004-interface-design/motion.md).
    expect(rule).toContain(
      'animation-delay: min( calc(var(--stagger-i, 0) * var(--motion-cascade-step)), var(--motion-cascade-cap) );',
    );
    expect(rule).toContain('animation-fill-mode: backwards');
  });

  it('numbers a list by place, the first at 0 and the eleventh on at 10', () => {
    for (let n = 2; n <= 10; n++)
      expect(block(`.stagger-children > :nth-child(${n}) {`)).toContain(`--stagger-i: ${n - 1};`);
    expect(block('.stagger-children > :nth-child(n + 11) {')).toContain('--stagger-i: 10;');
    expect(css).not.toContain('.stagger-children > :nth-child(1) {');
  });

  it('zeroes the delay for both reduced-motion routes', () => {
    // The OS setting...
    const media = css.indexOf(
      '@media (prefers-reduced-motion: reduce) {\n  .stagger-enter,\n  .stagger-children > * {',
    );
    expect(media).toBeGreaterThan(-1);
    expect(css.slice(media, css.indexOf('}', media))).toContain('animation-delay: 0s !important');
    // ...and the per-user preference (docs/specs/007-editor/user-preferences.md).
    expect(
      block(':root.reduce-motion .stagger-enter,\n:root.reduce-motion .stagger-children > * {'),
    ).toContain('animation-delay: 0s !important');
  });
});
