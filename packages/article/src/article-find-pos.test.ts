import { describe, expect, it } from 'vitest';
import { Schema } from 'prosemirror-model';
import { findTextAt } from './article-find-pos';

// The writing's shape as the editors' schemas have it (article-schema-table.ts): a table of rows of cells, each cell
// inline text; a paragraph's text with a line break, one position (Work Tracker 1809).
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*', attrs: { id: { default: '' } } },
    table: {
      group: 'block',
      content: 'table_row+',
      attrs: { id: { default: '' }, cols: { default: [] } },
    },
    table_row: { content: 'table_cell+', attrs: { id: { default: '' } } },
    table_cell: { content: 'inline*' },
    text: { group: 'inline' },
    hard_break: { group: 'inline', inline: true },
  },
});
const cell = (text: string) => schema.node('table_cell', null, text ? [schema.text(text)] : []);
const doc = schema.node('doc', null, [
  schema.node('paragraph', { id: 'p' }, [
    schema.text('one'),
    schema.node('hard_break'),
    schema.text('two'),
  ]),
  schema.node('table', { id: 't', cols: [{ id: 'c-1' }, { id: 'c-2' }] }, [
    schema.node('table_row', { id: 'r-1' }, [cell('Fruit'), cell('apples')]),
    schema.node('table_row', { id: 'r-2' }, [cell(''), cell('red pears')]),
  ]),
]);
const blocks: { node: ReturnType<typeof doc.child>; offset: number }[] = [];
doc.forEach((node, offset) => blocks.push({ node, offset }));
const textOf = (i: number, c?: { row: string; col: string }, from = 0, to?: number) => {
  const at = findTextAt(blocks[i]!.node, blocks[i]!.offset, c);
  return at && doc.textBetween(at.start + from, at.start + (to ?? at.size), '\n', '\n');
};

describe('findTextAt', () => {
  it("finds a block's text, its line break one position", () => {
    expect(findTextAt(blocks[0]!.node, blocks[0]!.offset)).toEqual({ start: 1, size: 7 });
    expect(textOf(0, undefined, 4, 7)).toBe('two');
  });

  it("finds a table cell's text by its row and column ids", () => {
    expect(textOf(1, { row: 'r-1', col: 'c-1' })).toBe('Fruit');
    expect(textOf(1, { row: 'r-1', col: 'c-2' })).toBe('apples');
    expect(textOf(1, { row: 'r-2', col: 'c-2' }, 4)).toBe('pears');
    expect(findTextAt(blocks[1]!.node, blocks[1]!.offset, { row: 'r-2', col: 'c-1' })!.size).toBe(
      0,
    );
  });

  it('answers null for a cell gone, or a cell of a block that is no table', () => {
    expect(findTextAt(blocks[1]!.node, blocks[1]!.offset, { row: 'r-9', col: 'c-1' })).toBeNull();
    expect(findTextAt(blocks[1]!.node, blocks[1]!.offset, { row: 'r-1', col: 'c-9' })).toBeNull();
    expect(findTextAt(blocks[0]!.node, blocks[0]!.offset, { row: 'r-1', col: 'c-1' })).toBeNull();
  });
});
