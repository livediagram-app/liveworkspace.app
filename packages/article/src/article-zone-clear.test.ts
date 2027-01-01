import { Schema } from 'prosemirror-model';
import { EditorState } from 'prosemirror-state';
import type { DecorationSet } from 'prosemirror-view';
import { describe, expect, it, vi } from 'vitest';
import { zoneClearPlugin, zonesToClear } from './article-zone-clear';

// article-pages.md "Wrap": a zone in line that is too wide for the room beside a wrapped one starts under it, and one
// that fits stays beside it.
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    text: {},
    paragraph: { group: 'block', content: 'text*' },
    zone: {
      group: 'block',
      atom: true,
      attrs: { wrap: { default: 'inline' }, align: { default: 'center' }, width: { default: 400 } },
    },
  },
});
const COLUMN = 960;
const words = () => schema.nodes.paragraph.create(null, schema.text('Words'));
const wrapped = (wrap: 'left' | 'right', width: number) =>
  schema.nodes.zone.create({ wrap, width });
const inLine = (width: number, align = 'center') => schema.nodes.zone.create({ width, align });
const sides = (...nodes: ReturnType<typeof words>[]) =>
  zonesToClear(
    nodes.map((node, pos) => ({ node, pos })),
    COLUMN,
  );

describe('which zones start under a wrapped one', () => {
  it('one as wide as the text, whichever side is wrapped, and under both when both are', () => {
    expect(sides(wrapped('left', 400), inLine(960))).toEqual([{ pos: 1, side: 'left' }]);
    expect(sides(wrapped('right', 400), words(), inLine(960))).toEqual([{ pos: 2, side: 'right' }]);
    expect(sides(wrapped('left', 300), wrapped('right', 300), inLine(960))).toEqual([
      { pos: 2, side: 'both' },
    ]);
  });

  it('never one that fits beside it where it stands', () => {
    // Centred, 300 wide: from 330 to 630.
    expect(sides(wrapped('left', 330), inLine(300))).toEqual([]);
    expect(sides(wrapped('left', 340), inLine(300))).toEqual([{ pos: 1, side: 'left' }]);
    expect(sides(wrapped('right', 330), inLine(300))).toEqual([]);
    expect(sides(wrapped('right', 340), inLine(300))).toEqual([{ pos: 1, side: 'right' }]);
    // At the far side from it, and at its own.
    expect(sides(wrapped('left', 600), inLine(300, 'right'))).toEqual([]);
    expect(sides(wrapped('left', 200), inLine(300, 'left'))).toEqual([{ pos: 1, side: 'left' }]);
    expect(sides(wrapped('right', 600), inLine(300, 'left'))).toEqual([]);
    expect(sides(wrapped('right', 200), inLine(300, 'right'))).toEqual([{ pos: 1, side: 'right' }]);
  });

  it('measures against the last one wrapped to a side, and leaves a zone before any alone', () => {
    expect(
      sides(inLine(960), wrapped('left', 600), words(), wrapped('left', 200), inLine(300)),
    ).toEqual([]);
  });
});

describe('drawn on the writing', () => {
  const marksOf = (plugin: ReturnType<typeof zoneClearPlugin>, state: EditorState) =>
    plugin.props.decorations!.call(plugin, state) as DecorationSet;
  it('marks them, again only when the writing or the width of its text changes', () => {
    const column = vi.fn(() => COLUMN);
    const plugin = zoneClearPlugin(column);
    const doc = schema.nodes.doc.create(null, [words(), wrapped('left', 330), inLine(300)]);
    const state = EditorState.create({ doc, plugins: [plugin] });
    const wide = marksOf(plugin, state);
    expect(wide.find()).toEqual([]);
    expect(marksOf(plugin, state)).toBe(wide);
    column.mockReturnValue(350);
    const [mark] = marksOf(plugin, state).find();
    expect([mark!.from, mark!.to]).toEqual([8, 9]);
    expect((mark as unknown as { type: { attrs: object } }).type.attrs).toEqual({
      class: 'article-zone-clear-left',
    });
    const typed = state.apply(state.tr.insertText('More ', 1));
    expect(marksOf(plugin, typed).find()[0]!.from).toBe(13);
  });
});
