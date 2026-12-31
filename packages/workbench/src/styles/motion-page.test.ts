import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAGE_MOTIONS } from '@liveworkspace/page-background';
import { ANIM_ORIGIN } from '@liveworkspace/page-background/motion-frame';
import { motionParts, type MotionNode } from '@liveworkspace/page-background/motion-parts';
import { motionPaint } from '../lib/page-motion';

// The stylesheet an animated background runs on, against the parts and poses it is drawn from
// (@liveworkspace/page-background, whose own tests cover them).
const css = readFileSync(join(__dirname, 'motion-page.css'), 'utf8');

// The opening poses restate the stylesheet as numbers: the origins a loop turns and scales its part from must match.
describe('animOrigin', () => {
  it.each(Object.entries(ANIM_ORIGIN))('matches the stylesheet for %s', (name, origin) => {
    const rule = css.match(new RegExp(`\\.pm-${name} \\{([^}]*)\\}`))?.[1] ?? '';
    const pct = (f: number) => (f === 0 ? '0' : `${f * 100}%`);
    expect(rule).toContain(`transform-origin: ${pct(origin[0])} ${pct(origin[1])};`);
  });
});

const paint = motionPaint({ from: '#1e3a8a', to: '#4c1d95' });
const flat = (nodes: readonly MotionNode[]): MotionNode[] =>
  nodes.flatMap((n) => (n.type === 'group' ? [n, ...flat(n.children)] : [n]));

describe('motionParts', () => {
  it.each(PAGE_MOTIONS)('%s moves only by loops the stylesheet defines', (motion) => {
    for (const part of flat(motionParts(motion, { w: 1920, h: 1080 }, paint))) {
      const anim = 'anim' in part ? part.anim : undefined;
      if (anim) expect(css).toContain(`.pm-${anim.name}`);
    }
  });
});
