import { describe, expect, it } from 'vitest';
import { EditorState, TextSelection, type Transaction } from 'prosemirror-state';
import { articleFromMarkdown } from '@livedocuments/document';
import { blocksToDoc } from './article-convert';
import {
  ARTICLE_AI_WORDS,
  articleAiPick,
  articleAiReplace,
  type ArticleAiPick,
} from './article-ai-text';
import { articleSchema } from './article-schema';

// docs/specs/007-editor/ai-text-actions.md "Formatting survives"; blueprint "Article".
const stateOf = (markdown: string) => {
  const read = articleFromMarkdown(markdown);
  if (!('blocks' in read)) throw new Error('refused');
  return EditorState.create({ doc: blocksToDoc(read.blocks) });
};
// The positions of the first `from` text to the end of the first `to` text.
const select = (state: EditorState, from: string, to: string) => {
  let a = -1;
  let b = -1;
  state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const i = node.text.indexOf(from);
    if (a < 0 && i >= 0) a = pos + i;
    const j = node.text.indexOf(to);
    if (j >= 0) b = pos + j + to.length;
  });
  return state.apply(state.tr.setSelection(TextSelection.create(state.doc, a, b)));
};
const picked = (state: EditorState): ArticleAiPick => {
  const pick = articleAiPick(state);
  if ('why' in pick) throw new Error(pick.why);
  return pick;
};
const run = (state: EditorState, command: ReturnType<typeof articleAiReplace>) => {
  let tr: Transaction | null = null;
  const ok = command(state, (t) => {
    tr = t;
  });
  return {
    ok,
    state: tr ? state.apply(tr) : state,
    steps: tr ? (tr as Transaction).steps.length : 0,
  };
};

describe('articleAiPick', () => {
  it('reads a paragraph with bold and a link as spans, its node kept', () => {
    const state = select(
      stateOf('Revenue grew **fast** this [year](https://a.example).'),
      'Revenue',
      'year',
    );
    const pick = picked(state);
    expect(pick.text).toBe('Revenue grew fast this year');
    expect(pick.blocks).toHaveLength(1);
    expect(pick.blocks[0]!.spans).toEqual([
      { text: 'Revenue grew ' },
      { text: 'fast', marks: ['bold'] },
      { text: ' this ' },
      { text: 'year', link: 'https://a.example' },
    ]);
    expect((pick.blocks[0]!.keep as { type: string }).type).toBe('paragraph');
  });

  it('reads list items with their kind', () => {
    const pick = picked(select(stateOf('- one\n- two'), 'one', 'two'));
    expect(pick.blocks.map((b) => b.list)).toEqual(['bullet', 'bullet']);
    expect(pick.text).toBe('one\ntwo');
  });

  it('refuses nothing selected, a table and a code block', () => {
    const plain = stateOf('Hello there');
    expect(articleAiPick(plain)).toEqual({ why: ARTICLE_AI_WORDS.nothing });
    const code = select(stateOf('Lead in\n\n```\ncode here\n```'), 'Lead', 'code here');
    expect(articleAiPick(code)).toEqual({ why: ARTICLE_AI_WORDS.notText });
    const table = select(stateOf('| cell a | b |\n|---|---|\n| c | d |'), 'cell', 'd');
    expect(articleAiPick(table)).toEqual({ why: ARTICLE_AI_WORDS.notText });
  });

  it('refuses more than the cap', () => {
    const long = `Start ${'word '.repeat(900)}end`;
    expect(articleAiPick(select(stateOf(long), 'Start', 'end'))).toEqual({
      why: ARTICLE_AI_WORDS.tooLong,
    });
  });
});

describe('articleAiReplace', () => {
  it('writes the answer in one transaction, bold and the link kept, the new words selected', () => {
    const state = select(
      stateOf('Revenue grew **fast** this [year](https://a.example).'),
      'Revenue',
      'year',
    );
    const pick = picked(state);
    const done = run(
      state,
      articleAiReplace(pick, [
        {
          spans: [
            { text: 'Sales rose ' },
            { text: 'quickly', marks: ['bold'] },
            { text: ' this ' },
            { text: 'year', link: 'https://a.example' },
          ],
          keep: pick.blocks[0]!.keep,
        },
      ]),
    );
    expect(done.ok).toBe(true);
    expect(done.steps).toBe(1);
    const para = done.state.doc.firstChild!;
    expect(para.textContent).toBe('Sales rose quickly this year.');
    const bold = articleSchema.marks.bold;
    const link = articleSchema.marks.link;
    const marksOf = (word: string) => {
      let found: readonly import('prosemirror-model').Mark[] = [];
      para.forEach((child) => {
        if (child.text === word) found = child.marks;
      });
      return found;
    };
    expect(marksOf('quickly').some((m) => m.type === bold)).toBe(true);
    expect(marksOf('year').find((m) => m.type === link)?.attrs.href).toBe('https://a.example');
    const { from, to } = done.state.selection;
    expect(done.state.doc.textBetween(from, to)).toBe('Sales rose quickly this year');
  });

  it('turns answered list items into list items, keeping the blocks around', () => {
    const state = select(stateOf('Intro line\n\n- one\n- two'), 'one', 'two');
    const pick = picked(state);
    const done = run(
      state,
      articleAiReplace(pick, [
        { spans: [{ text: 'first' }], list: 'bullet', keep: pick.blocks[0]!.keep },
        { spans: [{ text: 'second' }], list: 'bullet', keep: pick.blocks[1]!.keep },
        { spans: [{ text: 'third' }], list: 'bullet', keep: pick.blocks[1]!.keep },
      ]),
    );
    expect(done.ok).toBe(true);
    const kinds: string[] = [];
    done.state.doc.forEach((n) => kinds.push(`${n.type.name}:${n.textContent}`));
    expect(kinds).toEqual([
      'paragraph:Intro line',
      'list_item:first',
      'list_item:second',
      'list_item:third',
    ]);
  });

  it('refuses when the words changed meanwhile', () => {
    const state = select(stateOf('Hello there friend'), 'Hello', 'there');
    const pick = picked(state);
    const changed = state.apply(state.tr.insertText('X', 1));
    const done = run(changed, articleAiReplace(pick, [{ spans: [{ text: 'Hi' }] }]));
    expect(done.ok).toBe(false);
    expect(done.state).toBe(changed);
  });
});
