import { describe, expect, it } from 'vitest';
import { restoreKept, stripKeep, type KeptBlock } from './ai-text-keep';

// docs/specs/007-editor/ai-text-actions.md "Formatting survives": what the model never sees stays.
describe('stripKeep', () => {
  it('sends no kept attributes', () => {
    expect(
      stripKeep([
        { spans: [{ text: 'a', keep: { color: 'red' } }], list: 'bullet', keep: { x: 1 } },
      ]),
    ).toEqual([{ spans: [{ text: 'a' }], list: 'bullet' }]);
  });
});

describe('restoreKept', () => {
  it('puts an attribute the whole selection had on every answered span', () => {
    const sent: KeptBlock[] = [{ spans: [{ text: 'Old words', keep: { size: 30 } }] }];
    const out = restoreKept(sent, [
      { spans: [{ text: 'New ' }, { text: 'words', marks: ['bold'] }] },
    ]);
    expect(out[0]!.spans.every((s) => s.keep?.size === 30)).toBe(true);
    expect(out[0]!.spans[1]!.marks).toEqual(['bold']);
  });

  it('puts an attribute some words had back over the same words', () => {
    const sent: KeptBlock[] = [
      {
        spans: [
          { text: 'Sales of ' },
          { text: 'apples', keep: { color: 'red' } },
          { text: ' rose' },
        ],
      },
    ];
    const out = restoreKept(sent, [{ spans: [{ text: 'Our apples sold well' }] }]);
    expect(out[0]!.spans.map((s) => [s.text, s.keep?.color])).toEqual([
      ['Our ', undefined],
      ['apples', 'red'],
      [' sold well', undefined],
    ]);
  });

  it('gives each block the kept block in its place, the last for any added', () => {
    const sent: KeptBlock[] = [
      { spans: [{ text: 'a' }], keep: { heading: 1 } },
      { spans: [{ text: 'b' }], keep: { heading: 2 } },
    ];
    const out = restoreKept(sent, [
      { spans: [{ text: 'x' }] },
      { spans: [{ text: 'y' }] },
      { spans: [{ text: 'z' }], list: 'bullet' },
    ]);
    expect(out.map((b) => b.keep?.heading)).toEqual([1, 2, 2]);
    expect(out[2]!.list).toBe('bullet');
  });

  it('drops a partial attribute whose words are gone', () => {
    const sent: KeptBlock[] = [
      { spans: [{ text: 'gone', keep: { color: 'red' } }, { text: ' rest' }] },
    ];
    const out = restoreKept(sent, [{ spans: [{ text: 'all new' }] }]);
    expect(out[0]!.spans).toEqual([{ text: 'all new' }]);
  });
});
