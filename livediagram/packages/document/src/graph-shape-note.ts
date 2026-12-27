// A node's shape that names none is drawn as a square (coerceShapeKind); the answer says which nodes and what was
// asked, as an edit operation's `shape_coerced` does (docs/specs/015-api/mcp-server.md §4.7 "What a graph leaves out").

import { BAR_SHAPES } from './graph-authoring';
import type { GraphInput } from './graph-input';
import { CREATABLE_SHAPE_KINDS } from './validate';

// The kind a datastore, a person and the like are drawn with here, for the names an agent most often guesses.
const MEANT: Readonly<Record<string, string>> = {
  database: 'cylinder',
  db: 'cylinder',
  datastore: 'cylinder',
  storage: 'cylinder',
  person: 'actor',
  user: 'actor',
  start: 'stadium',
  end: 'stadium',
  terminator: 'stadium',
  pill: 'stadium',
  oval: 'circle',
  ellipse: 'circle',
};

// These set every node's shape themselves, so what a node asked was never going to be drawn.
const OWN_SHAPES: ReadonlySet<string | undefined> = new Set(['mindmap', 'c4', 'storm', 'sequence']);
const NODES_NAMED = 5;
// Words for a plain box: the square is what they asked for.
const BOX_WORDS = new Set(['rectangle', 'rect', 'box', 'rounded', 'rounded-rectangle', 'square']);

/** The sentence for nodes whose shape names none, or null when every shape is one. */
export function unknownShapesNote(graph: GraphInput): string | null {
  if (OWN_SHAPES.has(graph.style)) return null;
  const off = graph.nodes.filter(
    (n) =>
      n.shape &&
      !CREATABLE_SHAPE_KINDS.has(n.shape) &&
      !BAR_SHAPES.has(n.shape) &&
      !BOX_WORDS.has(n.shape.toLowerCase()),
  );
  if (!off.length) return null;
  const named = off.slice(0, NODES_NAMED).map((n) => {
    const asked = n.shape!.toLowerCase();
    const meant = CREATABLE_SHAPE_KINDS.has(asked) ? asked : MEANT[asked];
    return `${n.id} asked ${JSON.stringify(n.shape)}${meant ? ` (use "${meant}")` : ''}`;
  });
  const rest = off.length - named.length;
  const count = off.length === 1 ? '1 node' : `${off.length} nodes`;
  return `${count} drawn as a square, the shape asked naming none: ${named.join(', ')}${rest > 0 ? ` and ${rest} more` : ''}`;
}
