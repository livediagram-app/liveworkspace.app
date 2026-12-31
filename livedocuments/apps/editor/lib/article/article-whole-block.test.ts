// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { EditorState, NodeSelection, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import type { ArticleBlock } from '@livedocuments/document';
import { blocksToDoc } from './article-convert';
import { insertBlocksAfterCaret } from './article-commands';
import { articleInputRules, articleKeymap } from './article-keys';
import { articleSchema as S } from './article-schema';

// docs/specs/007-editor/article-pages.md "A block selected whole" (Work Tracker 2156): real key presses through the
// writing's own keys and input rules.

const none = () => {};
const views: EditorView[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.destroy();
});

function writing(middle: ArticleBlock | null) {
  const doc = blocksToDoc([
    { id: 'a', type: 'paragraph', runs: [{ text: 'Before' }] },
    ...(middle ? [middle] : []),
    { id: 'c', type: 'paragraph', runs: [{ text: 'After' }] },
  ]);
  const view = new EditorView(document.createElement('div'), {
    state: EditorState.create({
      doc,
      plugins: [
        ...articleKeymap({ undo: none, redo: none, onLink: none, onComment: none, onEscape: none }),
        articleInputRules(),
      ],
    }),
  });
  views.push(view);
  return view;
}

// A key as the browser sends it: its press, then, for a character, the keypress.
function press(view: EditorView, key: string) {
  const init = { key, bubbles: true, cancelable: true };
  const down = new KeyboardEvent('keydown', init);
  view.dom.dispatchEvent(down);
  if (key.length > 1 || down.defaultPrevented) return;
  view.dom.dispatchEvent(new KeyboardEvent('keypress', { ...init, charCode: key.charCodeAt(0) }));
}

const kinds = (view: EditorView) => view.state.doc.content.content.map((n) => n.type.name);

const WHOLE: ArticleBlock[] = [
  {
    id: 'b',
    type: 'zone',
    zone: 'drawing',
    wrap: 'inline',
    align: 'center',
    width: 400,
    height: 240,
  },
  {
    id: 'b',
    type: 'zone',
    zone: 'object',
    wrap: 'inline',
    align: 'center',
    width: 400,
    height: 240,
  },
  { id: 'b', type: 'toc' },
  { id: 'b', type: 'divider' },
  { id: 'b', type: 'pageBreak' },
];

describe('a block selected whole', () => {
  it.each(WHOLE.map((b) => ['zone' in b ? `${b.zone} zone` : b.type, b] as const))(
    'keeps a %s when Space, a letter or a mark is pressed, still selected',
    (_, block) => {
      const view = writing(block);
      const at = view.state.doc.child(0).nodeSize;
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)));
      const { doc } = view.state;
      for (const key of [' ', 'a', '7', '/', '#']) press(view, key);
      expect(view.state.doc.eq(doc)).toBe(true);
      expect(view.state.selection).toBeInstanceOf(NodeSelection);
    },
  );

  it('still goes with Backspace, and Enter starts a paragraph under it', () => {
    const view = writing({ id: 'b', type: 'divider' });
    const at = view.state.doc.child(0).nodeSize;
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)));
    press(view, 'Enter');
    expect(kinds(view)).toEqual(['paragraph', 'divider', 'paragraph', 'paragraph']);
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)));
    press(view, 'Backspace');
    expect(kinds(view)).toEqual(['paragraph', 'paragraph', 'paragraph']);
  });

  it('leaves selected text typed over, by Space too', () => {
    for (const key of ['x', ' ']) {
      const view = writing(null);
      const { doc } = view.state;
      view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, 4, doc.content.size - 3)));
      press(view, key);
      expect(view.state.doc.textContent).toBe(`Bef${key}er`);
    }
  });

  it('leaves a selected footnote reference, part of the text, typed over', () => {
    const view = writing(null);
    view.dispatch(view.state.tr.insert(4, S.nodes.footnote.create({ text: 'note' })));
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 4)));
    press(view, 'x');
    expect(view.state.doc.child(0).textContent).toBe('Befxore');
  });
});

describe('a divider just put in', () => {
  // A divider put in with the caret in the block at `index`: the blocks then, and the text of the one the caret is in.
  function put(view: EditorView, index: number) {
    let pos = 1;
    for (let i = 0; i < index; i += 1) pos += view.state.doc.child(i).nodeSize;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos)));
    let changes = 0;
    insertBlocksAfterCaret([S.nodes.divider.create()])(view.state, (tr) => {
      changes += 1;
      view.dispatch(tr);
    });
    const { selection } = view.state;
    expect(selection).toBeInstanceOf(TextSelection);
    // One change, so one Undo.
    expect(changes).toBe(1);
    return {
      kinds: kinds(view),
      at: selection.$from.index(0),
      text: selection.$from.parent.textContent,
    };
  }

  it('leaves the caret at the start of the text after it', () => {
    expect(put(writing(null), 0)).toEqual({
      kinds: ['paragraph', 'divider', 'paragraph'],
      at: 2,
      text: 'After',
    });
  });

  it('starts a paragraph for the caret at the end of the writing', () => {
    expect(put(writing(null), 1)).toEqual({
      kinds: ['paragraph', 'paragraph', 'divider', 'paragraph'],
      at: 3,
      text: '',
    });
  });

  it('starts a paragraph for the caret before a block that holds no text', () => {
    expect(put(writing({ id: 'b', type: 'toc' }), 0)).toEqual({
      kinds: ['paragraph', 'divider', 'paragraph', 'toc', 'paragraph'],
      at: 2,
      text: '',
    });
  });
});
