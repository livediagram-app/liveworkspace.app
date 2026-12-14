import { describe, expect, it } from 'vitest';
import { restoreLost } from './text-restore';

describe('restoreLost', () => {
  it('puts a lost link back over its words where they are', () => {
    const sent = [{ spans: [{ text: 'Read ' }, { text: 'the report', linkId: 1 }] }];
    const answered = [{ spans: [{ text: 'Please read the report today' }] }];
    expect(restoreLost(sent, answered, ['the report'])).toEqual({
      blocks: [
        {
          spans: [{ text: 'Please read ' }, { text: 'the report', linkId: 1 }, { text: ' today' }],
        },
      ],
      missingLinks: [],
    });
  });

  it('says which links it cannot put back, and leaves a kept link alone', () => {
    const answered = [
      { spans: [{ text: 'Lisez ' }, { text: 'le rapport', linkId: 2 }, { text: ' et le plan' }] },
    ];
    const out = restoreLost([], answered, ['the report', 'the plan']);
    expect(out.missingLinks).toEqual([1]);
    expect(out.blocks).toEqual(answered);
  });

  it('skips a place already linked, and finds the words in a later block', () => {
    const answered = [{ spans: [{ text: 'docs', linkId: 2 }] }, { spans: [{ text: 'more docs' }] }];
    const out = restoreLost([], answered, ['docs']);
    expect(out.missingLinks).toEqual([]);
    expect(out.blocks[1]).toEqual({ spans: [{ text: 'more ' }, { text: 'docs', linkId: 1 }] });
  });

  it('puts back a mark kind the answer has none of, never one it kept somewhere', () => {
    const sent = [
      {
        spans: [
          { text: 'Revenue', marks: ['bold' as const] },
          { text: ' up ' },
          { text: '18%', marks: ['bold' as const, 'italic' as const] },
          { text: ' now', marks: ['italic' as const] },
        ],
      },
    ];
    const answered = [
      { spans: [{ text: 'Revenue rose ' }, { text: '18%', marks: ['italic' as const] }] },
    ];
    const out = restoreLost(sent, answered, []);
    expect(out.blocks).toEqual([
      {
        spans: [
          { text: 'Revenue', marks: ['bold'] },
          { text: ' rose ' },
          { text: '18%', marks: ['bold', 'italic'] },
        ],
      },
    ]);
  });

  it('gives nothing back to words the answer does not hold, or to blank words', () => {
    const sent = [
      {
        spans: [
          { text: '  ', marks: ['bold' as const] },
          { text: 'gone', marks: ['bold' as const] },
        ],
      },
    ];
    const answered = [{ spans: [{ text: 'new words' }] }];
    expect(restoreLost(sent, answered, ['   ']).blocks).toEqual(answered);
    expect(restoreLost(sent, answered, ['   ']).missingLinks).toEqual([1]);
  });
});
