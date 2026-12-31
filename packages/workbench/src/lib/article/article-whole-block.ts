// A block selected whole in the writing (docs/specs/007-editor/article-pages.md "A block selected whole"): a zone, a
// contents block, a divider or a page break. Typing is never a way to delete one: a printable key, Space included, does
// nothing there, where ProseMirror would put the character in the block's place. Backspace and Delete remove it, and
// Enter starts a paragraph beside it. Text selected, a footnote's reference included, is typed over as ever.
import { NodeSelection, Plugin, PluginKey, type EditorState } from 'prosemirror-state';

/** Whether a block that holds no text of its own is selected whole. */
export function wholeBlockSelected({ selection }: EditorState): boolean {
  return (
    selection instanceof NodeSelection && selection.node.isBlock && !selection.node.isTextblock
  );
}

// Text put in with no key press the editor hears: an emoji picker, dictation, a phone's keyboard. A paste and a drop are
// the editor's own, and still replace the block.
const TYPED = new Set(['insertText', 'insertReplacementText']);

export const wholeBlockKeysPlugin = new Plugin({
  key: new PluginKey('article-whole-block'),
  props: {
    handleTextInput: (view) => wholeBlockSelected(view.state),
    handleDOMEvents: {
      beforeinput(view, event) {
        if (!TYPED.has(event.inputType) || !wholeBlockSelected(view.state)) return false;
        event.preventDefault();
        return true;
      },
    },
  },
});
