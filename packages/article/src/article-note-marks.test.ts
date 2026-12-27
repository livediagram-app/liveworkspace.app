// A new note never takes all of another's words, which would take its thread with them.
import { describe, expect, it } from 'vitest';
import { Schema } from 'prosemirror-model';
import { EditorState } from 'prosemirror-state';
import { placeNote } from './article-note-marks';

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*' },
    code: { group: 'block', content: 'text*', marks: '' },
    text: {},
  },
  marks: { note: { attrs: { id: {}, kind: { default: 'comment' } }, inclusive: false } },
});
const note = (id: string, kind = 'comment') => schema.marks.note.create({ id, kind });
// "one" free, "two" noted a, " " free, "three" noted b.
const doc = () =>
  schema.node('doc', null, [
    schema.node('paragraph', null, [
      schema.text('one '),
      schema.text('two', [note('a', 'action')]),
      schema.text(' '),
      schema.text('three', [note('b')]),
    ]),
    schema.node('code', null, [schema.text('code')]),
  ]);
const put = (from: number, to: number) => {
  const state = EditorState.create({ doc: doc() });
  const out = placeNote(state, from, to, note('new'));
  if (!out || 'held' in out) return out;
  const runs: string[] = [];
  out.tr.doc.descendants((n) => {
    if (n.isText) runs.push(`${n.text}:${String(n.marks[0]?.attrs.id ?? '')}`);
  });
  return runs;
};

describe('placeNote', () => {
  it('goes on the free words of a stretch that holds a whole note', () => {
    expect(put(1, 8)).toEqual(['one :new', 'two:a', ' :', 'three:b', 'code:']);
  });

  it('takes some of a note’s words, which keeps the rest', () => {
    expect(put(9, 11)).toEqual(['one :', 'two:a', ' :', 'th:new', 'ree:b', 'code:']);
  });

  it('is the note already there where every word belongs to one', () => {
    expect(put(5, 8)).toEqual({ held: { id: 'a', kind: 'action' } });
    // The space between two notes is no words to hold a third.
    expect(put(5, 14)).toEqual({ held: { id: 'a', kind: 'action' } });
  });

  it('is nothing where no text can carry a note', () => {
    expect(put(16, 20)).toBeNull();
  });
});
