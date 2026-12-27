import { describe, expect, it } from 'vitest';
import { drawnCount } from './drawn-count';

const dashboard = (...contents: unknown[]) => ({
  rows: [{ id: 'r', height: 200, slots: contents.map((content, i) => ({ id: `s${i}`, content })) }],
});

describe('drawnCount', () => {
  it("counts what a Dashboard's slots hold beside its elements, once each", () => {
    const tab = {
      elements: [{}],
      dashboard: dashboard(
        { type: 'element', elementId: 'e' },
        { type: 'note', title: '', text: 'Read me' },
        { type: 'tab', tabId: 't2' },
        undefined,
      ),
    };
    expect(drawnCount(tab)).toBe(3);
    expect(drawnCount({ elements: [], dashboard: dashboard(undefined) })).toBe(0);
  });

  it('reads anything malformed as nothing', () => {
    for (const bad of [null, 'x', { rows: 'x' }, { rows: [null, { slots: [null, 4] }] }])
      expect(drawnCount({ elements: [], dashboard: bad })).toBe(0);
  });
});
