import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { Element } from '@liveworkspace/element-model/element';
import { containerDropTargetOf, paletteDropTargetOf } from './container-drop-preview';

// Each canvas editor's docs/specs/008-canvas/drag-preview.md "Dropping into a container": the drop target is asked once a drag frame, so it
// stays off the per-frame hot path. A 2,000 element board with 300 containers of every kind: 1,000 drag frames and
// 1,000 palette dragovers each within budget (the drop field is worked out once a drag, then O(containers) a frame).

const KINDS = ['frame', 'lane', 'boundary', 'stack'] as const;

function board(): Element[] {
  const els: Element[] = [];
  for (let i = 0; i < 300; i++) {
    const kind = i % 5 === 4 ? 'square' : KINDS[i % 4]!;
    els.push({
      id: `c${i}`,
      type: 'shape',
      shape: kind,
      ...(kind === 'square' ? { container: true } : {}),
      x: (i % 20) * 500,
      y: Math.floor(i / 20) * 500,
      width: 400,
      height: 400,
    });
  }
  for (let i = 0; i < 1700; i++)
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

describe('the container drop target at scale', () => {
  const els = board();
  const start = new Map([['b0', { x: 40, y: 40, width: 40, height: 30 }]]);

  it('answers 1,000 drag frames within budget', () => {
    expect(containerDropTargetOf(els, start, 'b0', 0, 0)).toBe('c0');
    let best = Infinity;
    for (let pass = 0; pass < 3; pass++)
      best = Math.min(
        best,
        cpuMsOf(() => {
          for (let f = 0; f < 1000; f++) containerDropTargetOf(els, start, 'b0', f * 9, f * 7);
        }),
      );
    expect(best).toBeLessThan(cpuBudgetMs(40));
  });

  it('answers 1,000 palette dragovers within budget', () => {
    let best = Infinity;
    for (let pass = 0; pass < 3; pass++)
      best = Math.min(
        best,
        cpuMsOf(() => {
          for (let f = 0; f < 1000; f++)
            paletteDropTargetOf(els, {
              kind: 'square',
              x: f * 9,
              y: f * 7,
              width: 100,
              height: 100,
            });
        }),
      );
    expect(best).toBeLessThan(cpuBudgetMs(40));
  });
});
