// Markdown as you type (article-keys.ts): what a closing mark does to the text before it.
import { describe, expect, it } from 'vitest';
import { EditorState, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { articleSchema } from './article-schema';
import { articleInputRules } from './article-keys';

const S = articleSchema;

// `text` typed (as one input) over [from, to) of a paragraph holding `before`, the caret there.
function typed(before: string, text: string, at?: { from: number; to: number; code?: boolean }) {
  const content = before ? [S.text(before, at?.code ? [S.marks.code.create()] : [])] : [];
  const doc = S.nodes.doc.create(null, [S.nodes.paragraph.create({ style: 'body' }, content)]);
  const from = 1 + (at?.from ?? before.length);
  const to = 1 + (at?.to ?? before.length);
  const plugin = articleInputRules();
  let state = EditorState.create({
    doc,
    selection: TextSelection.create(doc, from, to),
    plugins: [plugin],
  });
  const view = {
    composing: false,
    get state() {
      return state;
    },
    dispatch: (tr: typeof state.tr) => {
      state = state.apply(tr);
    },
  } as unknown as EditorView;
  const taken = plugin.props.handleTextInput!.call(plugin, view, from, to, text, () => state.tr);
  const runs: [string, string[]][] = [];
  state.doc.firstChild!.forEach((n) => runs.push([n.text ?? '', n.marks.map((m) => m.type.name)]));
  return { taken: !!taken, runs, caret: state.selection.from };
}

describe('a closing mark', () => {
  it('marks the text it closes', () => {
    expect(typed('a **bold*', '*').runs).toEqual([
      ['a ', []],
      ['bold', ['bold']],
    ]);
    expect(typed('an *it', '*').runs.at(-1)).toEqual(['it', ['italic']]);
  });

  it('arriving with other characters keeps them: a correction made as it is typed, text put in whole', () => {
    // "*dont" with a correction to "*don't" in the same input as the closing mark.
    expect(typed('*dont', "'t*", { from: 4, to: 5 })).toMatchObject({
      taken: true,
      runs: [["don't", ['italic']]],
      caret: 6,
    });
    expect(typed('', '**bold**')).toMatchObject({ runs: [['bold', ['bold']]], caret: 5 });
  });

  it('is a character inside inline code', () => {
    expect(typed('*args', '*', { from: 5, to: 5, code: true }).taken).toBe(false);
  });
});
