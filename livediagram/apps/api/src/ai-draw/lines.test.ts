import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import { changedWords, changeLines } from './lines';

// The Changes box's lines (blueprint ai-drawing.md "The lines").

const box = (id: string, extra: Record<string, unknown> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 50,
  label: id,
  ...extra,
});

describe('changedWords', () => {
  it('says what changed in a fixed order', () => {
    expect(
      changedWords(
        box('a'),
        box('a', { label: 'B', x: 9, width: 3, fill: 'red', shape: 'diamond' }),
      ),
    ).toEqual(['label', 'shape', 'moved', 'resized', 'style']);
    expect(changedWords(box('a'), box('a'))).toEqual([]);
  });
});

describe('changeLines', () => {
  it('names each added, changed and removed element by kind and label', () => {
    const before = [
      box('a', { label: 'Pay' }),
      box('gone', { label: 'Old step' }),
      box('blank', { label: '' }),
    ];
    expect(
      changeLines(before, [
        { kind: 'add', element: box('n', { label: 'Retry' }), at: 0 },
        { kind: 'update', element: box('a', { label: 'Take payment' }) },
        { kind: 'update', element: box('ghost') },
        { kind: 'remove', id: 'gone' },
        { kind: 'remove', id: 'nowhere' },
        { kind: 'reorder', ids: ['a'] },
      ]),
    ).toEqual([
      'Added Square “Retry”',
      'Changed Square “Take payment”: label',
      'Changed Square “ghost”',
      'Removed Square “Old step”',
      'Removed an element',
    ]);
  });

  it('never cuts a long label inside an emoji', () => {
    const label = `${'a'.repeat(59)}😀 more`;
    const [line] = changeLines([], [{ kind: 'add', element: box('n', { label }), at: 0 }]);
    expect(line).toContain('aaaa');
    expect(line).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });

  it('cuts a long list', () => {
    const ops = Array.from({ length: 20 }, (_, i) => ({
      kind: 'add' as const,
      element: box(`n${i}`),
      at: i,
    }));
    const lines = changeLines([], ops);
    expect(lines).toHaveLength(12);
    expect(lines.at(-1)).toBe('and 9 more changes');
  });
});
