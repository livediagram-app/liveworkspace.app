import { describe, expect, it } from 'vitest';
import { Schema } from 'prosemirror-model';
import { EditorState } from 'prosemirror-state';
import {
  articlePeerChangesKey,
  articlePeerChangesPlugin,
  onlyPeerChanges,
  setArticlePeerChanges,
} from './article-peer-changes';

const schema = new Schema({
  nodes: {
    doc: { content: 'paragraph+' },
    paragraph: { content: 'text*', attrs: { id: { default: null } } },
    text: {},
  },
});

const doc = schema.node('doc', null, [
  schema.node('paragraph', { id: 'a' }, [schema.text('one')]),
  schema.node('paragraph', { id: 'b' }, [schema.text('two')]),
]);

describe('articlePeerChangesPlugin', () => {
  it('marks each named block, keeps the marks through an edit, and changes no text', () => {
    let state = EditorState.create({ doc, plugins: [articlePeerChangesPlugin] });
    const tr = setArticlePeerChanges(state, [{ blockId: 'b', color: '#f00', at: 7 }]);
    expect(onlyPeerChanges(tr)).toBe(true);
    expect(tr.getMeta('addToHistory')).toBe(false);
    state = state.apply(tr);
    const found = () => articlePeerChangesKey.getState(state)!.decorations.find();
    expect(found()).toHaveLength(1);
    expect(found()[0]!.from).toBe(doc.child(0).nodeSize);
    state = state.apply(state.tr.insertText('x', 1));
    expect(found()[0]!.from).toBe(doc.child(0).nodeSize + 1);
    state = state.apply(setArticlePeerChanges(state, []));
    expect(found()).toHaveLength(0);
  });
});
