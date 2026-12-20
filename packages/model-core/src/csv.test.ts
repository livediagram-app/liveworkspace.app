// The platform's CSV reader (csv.ts): RFC 4180 read leniently, left to right.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { parseCsv } from './csv';

describe('parseCsv', () => {
  it('reads quoted fields with commas, doubled quotes and line breaks, and every line end', () => {
    const text = 'a,"b, c","say ""hi"""\r\n"two\nlines",x,y\rlast,,end';
    expect(parseCsv(text)).toEqual([
      { row: 1, cells: ['a', 'b, c', 'say "hi"'] },
      { row: 2, cells: ['two\nlines', 'x', 'y'] },
      { row: 3, cells: ['last', '', 'end'] },
    ]);
  });

  it('drops a byte order mark, and skips blank lines while keeping their numbers', () => {
    expect(parseCsv('﻿Name,Team\n\n,\nAda,Design\n')).toEqual([
      { row: 1, cells: ['Name', 'Team'] },
      { row: 4, cells: ['Ada', 'Design'] },
    ]);
  });

  it('reads an empty file as no records, and an unclosed quote to the end', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('"open, still\nopen')).toEqual([{ row: 1, cells: ['open, still\nopen'] }]);
  });

  it('takes a quote inside a field as text, so it never swallows the rows after it', () => {
    // A quote opened a quoted part wherever it stood: everyone after Dwayne became part of his first name.
    expect(
      parseCsv('Dwayne "The Rock,Johnson,d@x.com\nAna,Lopez,ana@x.com\n"quoted, field",b,c'),
    ).toEqual([
      { row: 1, cells: ['Dwayne "The Rock', 'Johnson', 'd@x.com'] },
      { row: 2, cells: ['Ana', 'Lopez', 'ana@x.com'] },
      { row: 3, cells: ['quoted, field', 'b', 'c'] },
    ]);
  });

  it('reads a semicolon or tab separated file, as Excel saves CSV in comma-decimal locales', () => {
    for (const sep of [';', '\t']) {
      const text = [
        ['First Name', 'Last Name', 'Email Address', 'Team', 'Role'],
        ['Ana', 'Lopez, Jr', 'ana@x.com', 'Design', 'Member'],
      ]
        .map((r) => r.join(sep))
        .join('\r\n');
      expect(parseCsv(text)).toEqual([
        { row: 1, cells: ['First Name', 'Last Name', 'Email Address', 'Team', 'Role'] },
        { row: 2, cells: ['Ana', 'Lopez, Jr', 'ana@x.com', 'Design', 'Member'] },
      ]);
    }
  });

  it('chooses the separator past a quote inside a header field, as the rows are read', () => {
    // A quote anywhere toggled the separator count's quoting: `Screen 5"` hid every `;` after it, and a semicolon file
    // was read as one column.
    expect(parseCsv('Screen 5" model;Email Address;Team\nTV;ana@x.com;Design')).toEqual([
      { row: 1, cells: ['Screen 5" model', 'Email Address', 'Team'] },
      { row: 2, cells: ['TV', 'ana@x.com', 'Design'] },
    ]);
    // A quoted header field still hides its own separators, after a byte order mark too.
    expect(parseCsv('\ufeff"Team, Role";Email;Name\na;b;c')[0]!.cells).toEqual([
      'Team, Role',
      'Email',
      'Name',
    ]);
    expect(parseCsv('"Size ""5"", wide";Email;Name\na;b;c')[0]!.cells).toEqual([
      'Size "5", wide',
      'Email',
      'Name',
    ]);
  });

  it('reads a long worst case in linear time', () => {
    // Tens of thousands of quotes, commas and spaces: a backtracking pattern would take minutes.
    const quotes = `"${'""'.repeat(50_000)}`;
    const commas = ','.repeat(100_000);
    const spaces = `${' '.repeat(100_000)}\n`.repeat(3);
    const ms = cpuMsOf(() => {
      parseCsv(quotes);
      parseCsv(commas);
      parseCsv(spaces);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});
