import { describe, expect, it } from 'vitest';
import { FILE_DRAG_MIME, hasFileDrag, readFileDrag, writeFileDrag } from './drag';

const transfer = (held: Record<string, string> = {}) => ({
  get types() {
    return Object.keys(held);
  },
  getData: (type: string) => held[type] ?? '',
  setData: (type: string, value: string) => void (held[type] = value),
});

describe('a file dragged into an app', () => {
  it('reads back what was written', () => {
    const t = transfer();
    expect(hasFileDrag(t)).toBe(false);
    writeFileDrag(t, { id: 'f1', name: 'Roof.jpg', group: 'image', width: 40, height: 30 });
    expect(hasFileDrag(t)).toBe(true);
    expect(readFileDrag(t)).toEqual({
      id: 'f1',
      name: 'Roof.jpg',
      group: 'image',
      width: 40,
      height: 30,
    });
  });

  it('leaves out a size it does not have whole', () => {
    const t = transfer();
    writeFileDrag(t, { id: 'f1', name: 'A.pdf', group: 'pdf', width: 40 });
    expect(readFileDrag(t)).toEqual({ id: 'f1', name: 'A.pdf', group: 'pdf' });
  });

  it('takes a group it does not know as any other file', () => {
    const t = transfer({ [FILE_DRAG_MIME]: '{"id":"f1","name":"a","group":"hologram"}' });
    expect(readFileDrag(t)?.group).toBe('other');
  });

  it.each([
    ['nothing', null],
    ['no file', transfer({ 'text/plain': 'hello' })],
    ['not JSON', transfer({ [FILE_DRAG_MIME]: '{' })],
    ['null', transfer({ [FILE_DRAG_MIME]: 'null' })],
    ['no id', transfer({ [FILE_DRAG_MIME]: '{"name":"a"}' })],
    ['an empty id', transfer({ [FILE_DRAG_MIME]: '{"id":"","name":"a"}' })],
    ['no name', transfer({ [FILE_DRAG_MIME]: '{"id":"a"}' })],
  ])('answers null for %s', (_, t) => {
    expect(readFileDrag(t)).toBeNull();
  });
});
