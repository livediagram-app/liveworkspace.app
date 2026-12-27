// docs/specs/015-api/mcp-server.md §4.7 "What a graph leaves out": a shape that names none is drawn a square and said.
import { describe, expect, it } from 'vitest';
import { graphInputNotes, type GraphInput } from './graph-input';
import { unknownShapesNote } from './graph-shape-note';
import { CREATABLE_SHAPE_KINDS } from './validate';

const graph = (shapes: (string | undefined)[], style?: GraphInput['style']): GraphInput => ({
  nodes: shapes.map((shape, i) => ({ id: `n${i}`, label: 'A', shape })),
  edges: [],
  ...(style ? { style } : {}),
});

describe('unknownShapesNote', () => {
  it('names the node, what it asked, and the kind that draws it', () => {
    expect(graphInputNotes(graph(['database', 'Cylinder', 'gizmo']))).toEqual([
      '3 nodes drawn as a square, the shape asked naming none: n0 asked "database" (use "cylinder"), ' +
        'n1 asked "Cylinder" (use "cylinder"), n2 asked "gizmo"',
    ]);
    expect(unknownShapesNote(graph(['person']))).toBe(
      '1 node drawn as a square, the shape asked naming none: n0 asked "person" (use "actor")',
    );
  });

  it('only ever points at a kind that exists', () => {
    for (const word of ['db', 'storage', 'user', 'start', 'pill', 'oval', 'ellipse']) {
      const kind = /use "([^"]+)"/.exec(unknownShapesNote(graph([word]))!)![1]!;
      expect(CREATABLE_SHAPE_KINDS.has(kind)).toBe(true);
    }
  });

  it('counts the rest past five', () => {
    expect(unknownShapesNote(graph(Array.from({ length: 8 }, () => 'gizmo')))).toMatch(
      /^8 nodes .* and 3 more$/,
    );
  });

  it('says nothing of a kind, a word for a plain box, or a style with shapes of its own', () => {
    expect(unknownShapesNote(graph(['cylinder', 'bar', 'rectangle', 'Box', undefined]))).toBeNull();
    for (const style of ['mindmap', 'c4', 'storm', 'sequence'] as const)
      expect(unknownShapesNote(graph(['database'], style))).toBeNull();
  });
});
