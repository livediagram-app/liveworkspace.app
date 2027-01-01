// An In Line zone under a wrapped one (each product's docs/specs/007-editor/article-pages.md "Wrap"). Text runs down
// beside a wrapped zone, but a zone is a box of a set width: one too wide for the room left beside it was laid over it,
// one drawing's shapes on the other's. Such a zone starts under the wrapped one instead (`article-zone-clear-*` in each
// app's article-pages.css); one that fits beside it stands there as it did. Drawn as a decoration, never stored: it
// follows the width of the text in this window.
import { Plugin } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { Node as PMNode } from 'prosemirror-model';

type Side = 'left' | 'right';
/** A block of the writing as this reads it: a zone by its attributes, anything else by its type alone. */
type Block = { type: { name: string }; attrs: Record<string, unknown>; nodeSize: number };

// A hair over is rounding, not a box laid over another.
const TOUCHING = 0.5;

/**
 * The In Line zones that would lie over the wrapped zone before them in text `column` wide, each with the side it
 * starts under. Measured against the last zone wrapped to each side. Where that one has already ended the browser
 * moves nothing, so how tall the text between them is needs no answer here.
 */
export function zonesToClear(
  blocks: Iterable<{ node: Block; pos: number }>,
  column: number,
): { pos: number; side: Side | 'both' }[] {
  const wrapped: Record<Side, number> = { left: 0, right: 0 };
  const out: { pos: number; side: Side | 'both' }[] = [];
  for (const { node, pos } of blocks) {
    if (node.type.name !== 'zone') continue;
    const width = Number(node.attrs.width);
    const { wrap, align } = node.attrs;
    if (wrap === 'left' || wrap === 'right') {
      wrapped[wrap] = width;
      continue;
    }
    const spare = Math.max(0, column - width);
    const before = align === 'left' ? 0 : align === 'right' ? spare : spare / 2;
    const left = wrapped.left - before > TOUCHING;
    const right = wrapped.right - Math.max(0, column - before - width) > TOUCHING;
    if (left || right) out.push({ pos, side: left && right ? 'both' : left ? 'left' : 'right' });
  }
  return out;
}

/** Draws `zonesToClear` on the writing. `column`: the width of its text now, canvas px. */
export function zoneClearPlugin(column: () => number): Plugin {
  let last: { doc: PMNode; column: number; set: DecorationSet } | null = null;
  return new Plugin({
    props: {
      decorations(state) {
        const { doc } = state;
        const width = column();
        if (last?.doc === doc && last.column === width) return last.set;
        const blocks: { node: PMNode; pos: number }[] = [];
        doc.forEach((node, pos) => {
          if (node.type.name === 'zone') blocks.push({ node, pos });
        });
        const marks = zonesToClear(blocks, width).map(({ pos, side }) =>
          Decoration.node(pos, pos + doc.nodeAt(pos)!.nodeSize, {
            class: `article-zone-clear-${side}`,
          }),
        );
        last = { doc, column: width, set: DecorationSet.create(doc, marks) };
        return last.set;
      },
    },
  });
}
