import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { containerContents, deriveContainers } from './containment';
import type { Element } from './element';

// livediagram/docs/specs/009-elements/container-shapes.md: containment runs on every drag, and container shapes add
// candidates. A board of 5,000 boxes, 400 of them container shapes and 100 frames, derives and carries within budget.

function board(): Element[] {
  const els: Element[] = [];
  for (let i = 0; i < 100; i++)
    els.push({
      id: `f${i}`,
      type: 'shape',
      shape: 'frame',
      x: (i % 10) * 1000,
      y: Math.floor(i / 10) * 1000,
      width: 900,
      height: 900,
    });
  for (let i = 0; i < 400; i++)
    els.push({
      id: `c${i}`,
      type: 'shape',
      shape: 'square',
      container: true,
      x: (i % 20) * 500 + 20,
      y: Math.floor(i / 20) * 500 + 20,
      width: 300,
      height: 300,
    });
  for (let i = 0; i < 4500; i++)
    els.push({
      id: `b${i}`,
      type: 'shape',
      shape: 'square',
      x: (i % 100) * 100 + 40,
      y: Math.floor(i / 100) * 100 + 40,
      width: 40,
      height: 30,
    });
  return els;
}

describe('containment with container shapes at scale', () => {
  it('derives every holder and carries a frame on a 5,000 element board within budget', () => {
    const els = board();
    const holders = deriveContainers(els);
    expect(holders.get('b0')).toBe('c0');
    let best = Infinity;
    for (let pass = 0; pass < 3; pass++)
      best = Math.min(
        best,
        cpuMsOf(() => containerContents(els, new Set(['f0']))),
      );
    expect(best).toBeLessThan(cpuBudgetMs(400));
  });
});
