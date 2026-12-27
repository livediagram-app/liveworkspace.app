import { describe, expect, it } from 'vitest';
import { EditorState, TextSelection } from 'prosemirror-state';
import type { ArticleBlock } from '@livedocuments/document';
import { blocksToDoc, docToBlocks } from './article-convert';
import { setLink } from './article-commands';

// docs/specs/007-editor/article-pages.md "Writing": a link set where no words are selected.
const run = (blocks: ArticleBlock[], at: number, href: string) => {
  const doc = blocksToDoc(blocks);
  const state = EditorState.create({ doc, selection: TextSelection.create(doc, at) });
  let next = state;
  const ok = setLink(href)(state, (tr) => (next = state.apply(tr)));
  return { ok, runs: (docToBlocks(next.doc, blocks)[0] as { runs?: unknown }).runs, next };
};

describe('a link at a caret', () => {
  it('writes the address as the link when the caret is in none', () => {
    const plain: ArticleBlock[] = [{ id: 'p', type: 'paragraph', runs: [{ text: 'See ' }] }];
    const web = run(plain, 5, 'https://example.com');
    expect(web.ok).toBe(true);
    expect(web.runs).toEqual([
      { text: 'See ' },
      { text: 'https://example.com', href: 'https://example.com' },
    ]);
    expect(web.next.selection.from).toBe(5 + 'https://example.com'.length);
    expect(run(plain, 5, 'mailto:a@example.com').runs).toEqual([
      { text: 'See ' },
      { text: 'a@example.com', href: 'mailto:a@example.com' },
    ]);
  });

  it('changes the link the caret is in, its words kept', () => {
    const linked: ArticleBlock[] = [
      { id: 'p', type: 'paragraph', runs: [{ text: 'here', href: 'https://a.example' }] },
    ];
    expect(run(linked, 3, 'https://b.example').runs).toEqual([
      { text: 'here', href: 'https://b.example' },
    ]);
  });

  it('writes nothing in code, which keeps plain text', () => {
    const code = [{ id: 'c', type: 'code', text: 'let a' }] as unknown as ArticleBlock[];
    expect(run(code, 3, 'https://example.com').ok).toBe(false);
  });
});
