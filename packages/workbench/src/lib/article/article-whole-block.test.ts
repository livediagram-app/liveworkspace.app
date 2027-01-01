// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { Schema } from 'prosemirror-model';
import { EditorState, NodeSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { wholeBlockKeysPlugin, wholeBlockSelected } from './article-whole-block';

// A block selected whole (docs/specs/007-editor/article-pages.md "A block selected whole"): text put in with no key
// press. The keys themselves are tested over each editor's own writing (its article-whole-block.test.ts).

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*', toDOM: () => ['p', 0] },
    zone: { group: 'block', atom: true, toDOM: () => ['div'] },
    text: {},
  },
});

let view: EditorView;
afterEach(() => view.destroy());

// The writing with its zone selected whole, or its paragraph.
function selecting(what: 'zone' | 'paragraph') {
  const text = schema.nodes.paragraph.create(null, schema.text('Text'));
  const doc = schema.nodes.doc.create(null, [text, schema.nodes.zone.create()]);
  const selection = NodeSelection.create(doc, what === 'zone' ? text.nodeSize : 0);
  view = new EditorView(document.createElement('div'), {
    state: EditorState.create({ doc, selection, plugins: [wholeBlockKeysPlugin] }),
  });
}

function put(inputType: string): boolean {
  const event = new InputEvent('beforeinput', { inputType, data: 'x', cancelable: true });
  view.dom.dispatchEvent(event);
  return !event.defaultPrevented;
}

describe('wholeBlockKeysPlugin', () => {
  it('takes a key over a selected zone and does nothing with it', () => {
    selecting('zone');
    const { doc } = view.state;
    view.dom.dispatchEvent(new KeyboardEvent('keypress', { charCode: 32, cancelable: true }));
    expect(view.state.doc.eq(doc)).toBe(true);
  });

  it('refuses an emoji or a dictated word over a selected zone, and leaves every other input', () => {
    selecting('zone');
    expect(wholeBlockSelected(view.state)).toBe(true);
    expect(put('insertText')).toBe(false);
    expect(put('insertReplacementText')).toBe(false);
    expect(put('deleteContentBackward')).toBe(true);
  });

  it('leaves a paragraph selected whole, which is text', () => {
    selecting('paragraph');
    expect(wholeBlockSelected(view.state)).toBe(false);
    expect(put('insertText')).toBe(true);
  });
});
