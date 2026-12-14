import { afterEach, describe, expect, it } from 'vitest';
import { EditorState } from 'prosemirror-state';
import type { ArticleBlock } from '@liveknowledge/document';
import { blocksToDoc } from './article-convert';
import {
  findDecorations,
  findHighlightKey,
  findHighlightPlugin,
} from '@liveworkspace/workbench/lib/article/article-find-plugin';
import {
  clearFindHighlights,
  publishFindHighlights,
} from '@liveworkspace/workbench/lib/find/find-highlight-store';
import { tableTab } from '@/test/find-fixture';

// docs/specs/007-editor/find-and-replace.md "Highlights": the matches drawn over the writing, never in it.
const blocks: ArticleBlock[] = [
  { id: 'a', type: 'paragraph', runs: [{ text: 'plan' }] },
  { id: 'b', type: 'paragraph', runs: [{ text: 'a plan' }] },
];
const doc = blocksToDoc(blocks);
const spans = (state: EditorState) =>
  findHighlightKey
    .getState(state)!
    .find()
    .map((d) => [
      d.from,
      d.to,
      (d as unknown as { type: { attrs: { class: string } } }).type.attrs.class,
    ]);

afterEach(() => clearFindHighlights());

describe('findDecorations', () => {
  it('marks each stretch at its block offsets, dropping blocks gone or now shorter', () => {
    const set = findDecorations(doc, [
      { blockId: 'a', from: 0, to: 4, mark: 'current' },
      { blockId: 'b', from: 2, to: 6, mark: 'held' },
      { blockId: 'gone', from: 0, to: 1, mark: 'match' },
      { blockId: 'a', from: 2, to: 9, mark: 'match' },
    ]);
    // Block a's text from 1; block b's (after a's six positions) from 7.
    expect(set.find().map((d) => [d.from, d.to])).toEqual([
      [1, 5],
      [9, 13],
    ]);
    expect(findDecorations(doc, [])).toBe(findDecorations(doc, []));
  });

  // Work Tracker 1809: a match in an article table's cell is drawn over that cell's words.
  it("marks a stretch of a table cell's text, by its row and column", () => {
    const tdoc = blocksToDoc(tableTab().articles!.f1!.blocks);
    const marked = (cell: { row: string; col: string }, from: number, to: number) =>
      findDecorations(tdoc, [{ blockId: 'tbl', cell, from, to, mark: 'match' }])
        .find()
        .map((d) => tdoc.textBetween(d.from, d.to, '\n', '\n'));
    expect(marked({ row: 'r-1', col: 'c-2' }, 0, 6)).toEqual(['apples']);
    expect(marked({ row: 'r-2', col: 'c-1' }, 4, 10)).toEqual(['apples']);
    // After a line break (one position, as in a paragraph).
    expect(marked({ row: 'r-3', col: 'c-2' }, 6, 12)).toEqual(['apples']);
    // A row or column gone, or a cell now shorter, draws nothing.
    expect(marked({ row: 'r-9', col: 'c-1' }, 0, 1)).toEqual([]);
    expect(marked({ row: 'r-1', col: 'c-9' }, 0, 1)).toEqual([]);
    expect(marked({ row: 'r-1', col: 'c-1' }, 0, 9)).toEqual([]);
  });
});

describe('the find plugin', () => {
  it('draws the published matches of its flow, and maps them through typing', () => {
    publishFindHighlights({
      flows: new Map([['f1', [{ blockId: 'b', from: 2, to: 6, mark: 'match' }]]]),
      elements: new Map(),
    });
    const state = EditorState.create({ doc, plugins: [findHighlightPlugin(() => 'f1')] });
    expect(spans(state)).toEqual([[9, 13, 'find-match']]);
    // Typing ahead of the match moves it along.
    const typed = state.apply(state.tr.insertText('X', 1));
    expect(spans(typed)).toEqual([[10, 14, 'find-match']]);
    // A rebuild reads the store again.
    publishFindHighlights({
      flows: new Map([['f1', [{ blockId: 'a', from: 0, to: 4, mark: 'current' }]]]),
      elements: new Map(),
    });
    const rebuilt = state.apply(state.tr.setMeta(findHighlightKey, true));
    expect(spans(rebuilt)).toEqual([[1, 5, 'find-match-current']]);
    // A selection change keeps the same set.
    expect(findHighlightKey.getState(state.apply(state.tr))).toBe(findHighlightKey.getState(state));
  });

  it('redraws its view when its own flow changes, not another', () => {
    const state = EditorState.create({ doc, plugins: [findHighlightPlugin(() => 'f1')] });
    const plugin = state.plugins[0]!;
    const sent: boolean[] = [];
    const view = {
      get state() {
        return state;
      },
      dispatch: (tr: ReturnType<EditorState['tr']['setMeta']>) => {
        sent.push(tr.getMeta(findHighlightKey) === true && tr.getMeta('addToHistory') === false);
      },
    };
    const pv = plugin.spec.view!(view as never);
    publishFindHighlights({ flows: new Map([['f2', []]]), elements: new Map() });
    expect(sent).toEqual([]);
    publishFindHighlights({
      flows: new Map([['f1', [{ blockId: 'a', from: 0, to: 4, mark: 'match' }]]]),
      elements: new Map(),
    });
    expect(sent).toEqual([true]);
    pv.destroy!();
    clearFindHighlights();
    expect(sent).toEqual([true]);
  });
});
