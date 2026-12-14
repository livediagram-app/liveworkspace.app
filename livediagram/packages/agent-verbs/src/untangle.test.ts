import { describe, expect, it, vi } from 'vitest';
import type { LintReport } from '@livediagram/api-schema';
import type { GraphInput } from '@livediagram/document';
import type { Untangled } from '@livediagram/diagram-lint';

// The untangle and the tangle measure are scripted here, so each choice is seen; the layout itself is diagram-lint's.
const lint = vi.hoisted(() => ({
  untangleGraph: vi.fn<(graph: unknown, options: unknown) => unknown>(),
  tangleOf: vi.fn<(report: unknown) => number>(),
}));
vi.mock('@livediagram/diagram-lint', async (actual) => ({
  ...(await actual<object>()),
  untangleGraph: lint.untangleGraph,
  tangleOf: lint.tangleOf,
}));

import { tidiedLayout, tidiedNote, untangled, untangledNote, untangleStep } from './untangle';

// docs/specs/015-api/mcp-server.md §4.3 "Crossings fixed, or the next call named"; the CLI's --tidy.
const graph: GraphInput = {
  nodes: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ],
  edges: [{ from: 'a', to: 'b' }],
};
const better = (more: Partial<Untangled> = {}): Untangled => ({
  input: { ...graph, lines: 'curved' },
  lines: 'curved',
  before: { crossings: 25, tangle: 30 },
  after: { crossings: 9, tangle: 12 },
  ...more,
});
const boxes = [
  { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 120, height: 60, label: 'A' },
  { id: 'b', type: 'shape', shape: 'square', x: 400, y: 0, width: 120, height: 60, label: 'B' },
];

describe('untangled', () => {
  it('redraws only on tidy, and only a flow or a tree', () => {
    lint.untangleGraph.mockReturnValue(better());
    expect(untangled(graph, undefined, () => null)).toBeNull();
    expect(untangled({ ...graph, style: 'c4' }, true, () => null)).toBeNull();
    expect(untangled(graph, true, () => null)).toEqual(better());
    expect(lint.untangleGraph).toHaveBeenLastCalledWith(graph, {});
    const report = { findings: [] } as unknown as LintReport;
    untangled(graph, true, () => report);
    expect(lint.untangleGraph).toHaveBeenLastCalledWith(graph, { base: report });
  });
});

describe('untangledNote and tidiedNote', () => {
  it('names the crossings, or the tangle when crossings did not fall, and a direction turned', () => {
    expect(untangledNote('Flow', better())).toBe(
      'Tab "Flow": untangled, drawn with curved lines: 25 crossings to 9.',
    );
    expect(
      untangledNote('Flow', better({ direction: 'right', after: { crossings: 25, tangle: 12 } })),
    ).toBe(
      'Tab "Flow": untangled, laid out right with curved lines: 30 crossed, hidden or doubled lines to 12.',
    );
    expect(tidiedNote('Flow', 12, 3)).toBe(
      'Tab "Flow": tidied, laid out by the server: 12 crossed, hidden or doubled lines to 3.',
    );
  });
});

describe('tidiedLayout', () => {
  it("keeps auto, keeps an untangled layout, and takes the server's only when it tangles less", () => {
    expect(tidiedLayout([], 'auto')).toEqual({ layout: 'auto', before: 0, after: 0 });
    lint.tangleOf.mockReturnValueOnce(0);
    expect(tidiedLayout([], 'preserve')).toEqual({ layout: 'preserve', before: 0, after: 0 });
    lint.tangleOf.mockReturnValueOnce(5).mockReturnValueOnce(2);
    expect(tidiedLayout([], undefined)).toEqual({ layout: 'auto', before: 5, after: 2 });
    lint.tangleOf.mockReturnValueOnce(5).mockReturnValueOnce(7);
    expect(tidiedLayout([], 'preserve')).toEqual({ layout: 'preserve', before: 5, after: 5 });
  });
});

describe('untangleStep', () => {
  it('sends the better graph with its note, or the graph as given', () => {
    lint.untangleGraph.mockReturnValueOnce(better());
    expect(untangleStep(graph, null, { tidy: true }, 'Flow')).toEqual({
      graph: better().input,
      tidied: true,
      notes: ['Tab "Flow": untangled, drawn with curved lines: 25 crossings to 9.'],
    });
    lint.untangleGraph.mockReturnValueOnce(null);
    expect(untangleStep(graph, null, { tidy: true }, 'Flow')).toEqual({
      graph,
      tidied: true,
      notes: [],
    });
    expect(untangleStep(graph, null, {}, 'Flow')).toEqual({ graph, tidied: false, notes: [] });
  });

  it("tidies elements to the server's layout when it tangles less, saying so", () => {
    lint.tangleOf.mockReturnValueOnce(6).mockReturnValueOnce(1);
    expect(untangleStep(null, boxes, { tidy: true }, 'Flow')).toEqual({
      layout: 'auto',
      tidied: true,
      notes: [
        'Tab "Flow": tidied, laid out by the server: 6 crossed, hidden or doubled lines to 1.',
      ],
    });
    lint.tangleOf.mockReturnValueOnce(0);
    expect(untangleStep(null, boxes, { tidy: true, layout: 'preserve' }, 'Flow')).toEqual({
      layout: 'preserve',
      tidied: true,
      notes: [],
    });
    lint.tangleOf.mockReturnValueOnce(0);
    expect(untangleStep(null, boxes, { tidy: true }, 'Flow')).toEqual({ tidied: true, notes: [] });
  });

  it('sends elements as given when they cannot be laid out here, and the layout alone untidied', () => {
    lint.tangleOf.mockImplementationOnce(() => {
      throw new Error('no anchor');
    });
    expect(untangleStep(null, boxes, { tidy: true, layout: 'preserve' }, 'Flow')).toEqual({
      layout: 'preserve',
      tidied: false,
      notes: [],
    });
    lint.tangleOf.mockImplementationOnce(() => {
      throw new Error('no anchor');
    });
    expect(untangleStep(null, boxes, { tidy: true }, 'Flow')).toEqual({ tidied: false, notes: [] });
    expect(untangleStep(null, boxes, { layout: 'auto' }, 'Flow')).toEqual({
      layout: 'auto',
      tidied: false,
      notes: [],
    });
    expect(untangleStep(undefined, null, {}, 'Flow')).toEqual({ tidied: false, notes: [] });
  });
});
