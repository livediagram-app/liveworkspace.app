import { describe, expect, it } from 'vitest';
import { cardTitle, labelledAnswers, startOf, visitorEmail, writerOf } from './answers';
import { csvCell, enquiriesCsv } from './enquiry-csv';
import type { Kept } from './enquiry-store';

const kept = (answers: [string, string][], over: Partial<Kept> = {}): Kept =>
  ({
    id: 'a',
    section: 's',
    page: 'Order',
    at: Date.parse('2027-01-04T12:34:56Z'),
    state: 'unsent',
    repliedAt: null,
    answers: answers.map(([label, value], i) => ({ id: `f${i}`, label, kind: 'text', value })),
    ...over,
  }) as Kept;

describe('Download as CSV', () => {
  it('writes a cell that starts like a formula as text, and quotes what needs it', () => {
    for (const bad of ['=1+1', '+44 7', '-2', '@SUM(A1)', '  =HYPERLINK("x")', '\t=1', '\r=1'])
      expect(csvCell(bad).replace(/^"/, '').startsWith("'"), JSON.stringify(bad)).toBe(true);
    expect(csvCell('Two, please')).toBe('"Two, please"');
    expect(csvCell('She said "hi"')).toBe('"She said ""hi"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
    expect(csvCell('plain')).toBe('plain');
  });

  it('gives each question a column and each enquiry a row, a label guarded too', () => {
    const text = enquiriesCsv([
      kept([
        ['Name', 'Ada'],
        ['=Cmd', 'x'],
      ]),
      kept(
        [
          ['Name', 'Ben'],
          ['Message', 'Hi'],
        ],
        { state: 'sent', repliedAt: Date.parse('2027-01-05T08:00:00Z') },
      ),
    ]);
    expect(text.slice(1).split('\r\n')).toEqual([
      "Sent (UTC),Form,State,Replied (UTC),Name,'=Cmd,Message",
      '2027-01-04 12:34,Order,Not Sent,,Ada,x,',
      '2027-01-04 12:34,Order,Sent,2027-01-05 08:00,Ben,,Hi',
      '',
    ]);
  });
});

describe('an answer as people read it', () => {
  const rows = [
    { label: 'Email', kind: 'email', value: 'ada@example.com' },
    { label: 'Your Name', kind: 'text', value: 'Ada   Lovelace\n' },
    { label: 'Message', kind: 'textarea', value: 'Two loaves\nplease' },
  ];
  it('names who wrote, how it starts, where a reply goes and its card', () => {
    expect([writerOf(rows), startOf(rows), visitorEmail(rows), cardTitle(rows, 'Bakery')]).toEqual([
      'Ada Lovelace',
      'Two loaves please',
      'ada@example.com',
      'Ada Lovelace',
    ]);
    expect(writerOf(rows.slice(0, 1))).toBe('ada@example.com');
    expect(writerOf([])).toBe('Someone');
    expect(cardTitle([], 'Bakery')).toBe('Message from Bakery');
    expect(visitorEmail([{ label: 'Email', kind: 'email', value: 'a@b.c, x@y.z' }])).toBeNull();
  });
  it('keeps only the fields the build names, in its order, each capped', () => {
    const fields = [
      { id: 'b', label: 'B', kind: 'text' as const },
      { id: 'a', label: 'A', kind: 'text' as const },
    ];
    const out = labelledAnswers({ fields }, { a: ' x ', b: 'y'.repeat(10_001), extra: 'no', c: 1 });
    expect(out.map((r) => [r.id, r.value.length])).toEqual([
      ['b', 10_000],
      ['a', 1],
    ]);
  });
});
