// A collaborator's change to a paragraph, marked (liveworkspace/docs/specs/011-workbench/peer-activity.md "Off the
// canvas"): a thin bar in their colour in the margin beside each block they changed, for one pulse. Drawn as node
// decorations (`data-peer-changed`, the colour in `--peer-changed`; the bar is peer-activity.css's), never stored:
// the marks arrive by a meta transaction (setArticlePeerChanges) that changes no text, so it never reaches the
// history or a commit. Placed afresh from block id on every change, so a mark stays with its block.
import { Plugin, PluginKey, type EditorState, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { Node as PMNode } from 'prosemirror-model';

export type ArticlePeerChange = { blockId: string; color: string; at: number };

type ChangesState = { changes: readonly ArticlePeerChange[]; decorations: DecorationSet };

export const articlePeerChangesKey = new PluginKey<ChangesState>('article-peer-changes');

/** The decorations for `changes` in `doc`: one per top-level block whose id is named. */
export function peerChangeDecorations(
  doc: PMNode,
  changes: readonly ArticlePeerChange[],
): DecorationSet {
  if (changes.length === 0) return DecorationSet.empty;
  const byId = new Map(changes.map((c) => [c.blockId, c] as const));
  const decos: Decoration[] = [];
  doc.forEach((node, offset) => {
    const id: unknown = node.attrs.id;
    const change = typeof id === 'string' ? byId.get(id) : undefined;
    if (!change) return;
    decos.push(
      Decoration.node(offset, offset + node.nodeSize, {
        'data-peer-changed': String(change.at),
        style: `--peer-changed: ${change.color}`,
      }),
    );
  });
  return DecorationSet.create(doc, decos);
}

export const articlePeerChangesPlugin = new Plugin<ChangesState>({
  key: articlePeerChangesKey,
  state: {
    init: () => ({ changes: [], decorations: DecorationSet.empty }),
    apply(tr, value, _old, state) {
      const changes = tr.getMeta(articlePeerChangesKey) as readonly ArticlePeerChange[] | undefined;
      if (changes) return { changes, decorations: peerChangeDecorations(state.doc, changes) };
      if (!tr.docChanged || value.changes.length === 0) return value;
      return {
        changes: value.changes,
        decorations: peerChangeDecorations(state.doc, value.changes),
      };
    },
  },
  props: {
    decorations: (state) => articlePeerChangesKey.getState(state)?.decorations,
  },
});

/** The transaction that puts `changes` in the writing: no text changes, nothing to undo or commit. */
export function setArticlePeerChanges(
  state: EditorState,
  changes: readonly ArticlePeerChange[],
): Transaction {
  return state.tr.setMeta(articlePeerChangesKey, changes).setMeta('addToHistory', false);
}

/** Whether a transaction only brought collaborators' changed marks. */
export function onlyPeerChanges(tr: Transaction): boolean {
  return !!tr.getMeta(articlePeerChangesKey) && !tr.docChanged && !tr.selectionSet;
}
