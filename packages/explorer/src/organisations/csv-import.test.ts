// Import From CSV's file side (liveworkspace/docs/specs/003-accounts/organisations.md "Importing people from a CSV"):
// the parser, the header match, the file's refusals, the template and the skipped rows file.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import type { ImportRowOutcome } from '../data/teams';
import {
  csvCell,
  fileSize,
  headerKey,
  MAX_IMPORT_ROWS,
  parseCsv,
  readPeopleFile,
  skippedRowsCsv,
  skipReason,
  splitInto,
  TEMPLATE_CSV,
} from './csv-import';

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
      const read = readPeopleFile(text);
      expect(read.ok && read.rows).toEqual([
        {
          row: 2,
          firstName: 'Ana',
          lastName: 'Lopez, Jr',
          email: 'ana@x.com',
          team: 'Design',
          role: 'Member',
        },
      ]);
    }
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
      readPeopleFile(`Email Address,Team\n${'a@b.co,"Design"\n'.repeat(MAX_IMPORT_ROWS)}`);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('readPeopleFile', () => {
  it('matches the headers in any order and case, ignoring others, and reads each row', () => {
    const read = readPeopleFile(
      'ROLE,email_address,Department,team,first-name,Last Name\nAdmin, ada@x.co ,Ops,Design,Ada,Lovelace\n',
    );
    expect(read).toEqual({
      ok: true,
      rows: [
        {
          row: 2,
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'ada@x.co',
          team: 'Design',
          role: 'Admin',
        },
      ],
      columns: [
        { name: 'ROLE', known: 'Role' },
        { name: 'email_address', known: 'Email Address' },
        { name: 'Department', known: null },
        { name: 'team', known: 'Team' },
        { name: 'first-name', known: 'First Name' },
        { name: 'Last Name', known: 'Last Name' },
      ],
    });
  });

  it('refuses a file without Email Address or Team, naming what is missing', () => {
    const read = readPeopleFile('First Name,E-mail,Department\nAda,ada@x.co,Ops\n');
    expect(read).toMatchObject({
      ok: false,
      error: 'missing_columns',
      missing: ['Email Address', 'Team'],
    });
    expect(readPeopleFile('')).toMatchObject({ ok: false, error: 'missing_columns' });
  });

  it('refuses headers alone, and more than 1,000 rows', () => {
    expect(readPeopleFile(TEMPLATE_CSV)).toEqual({ ok: false, error: 'empty' });
    const many = `Email Address,Team\n${'a@b.co,D\n'.repeat(MAX_IMPORT_ROWS + 240)}`;
    expect(readPeopleFile(many)).toEqual({ ok: false, error: 'too_many', count: 1240 });
    expect(readPeopleFile(`Email Address,Team\n${'a@b.co,D\n'.repeat(MAX_IMPORT_ROWS)}`).ok).toBe(
      true,
    );
  });

  it('keys headers without spaces, dashes or underscores', () => {
    expect(headerKey(' Email_Address ')).toBe('emailaddress');
  });
});

const outcome = (over: Partial<ImportRowOutcome>): ImportRowOutcome => ({
  row: 2,
  firstName: 'Dan',
  lastName: 'Okafor',
  email: 'dan@x.co',
  team: 'Support',
  role: 'Member',
  outcome: 'skip',
  teamName: 'Support',
  newTeam: false,
  roleValue: 'member',
  ...over,
});

describe('the words and files', () => {
  it('words every reason', () => {
    const org = 'Harbour Studio';
    const words = (over: Partial<ImportRowOutcome>) => skipReason(outcome(over), org);
    expect(words({ reason: 'email_invalid' })).toBe('Email Address isn’t valid');
    expect(words({ reason: 'email_invalid', email: '' })).toBe('No Email Address');
    expect(words({ reason: 'team_missing' })).toBe('No Team');
    expect(words({ reason: 'team_not_found', teamName: 'Partnerships' })).toBe(
      'Partnerships isn’t a team in Harbour Studio',
    );
    expect(words({ reason: 'team_ambiguous' })).toBe('Two teams are named Support');
    expect(words({ reason: 'role_invalid', role: 'Owner' })).toBe(
      'Owner isn’t a team role. Use Member or Admin.',
    );
    expect(words({ reason: 'duplicate', duplicateOf: 10 })).toBe('Same person and team as row 10');
    expect(words({ reason: 'already_in_team' })).toBe('Already in Support');
    expect(words({ reason: 'email_domain_restricted', domain: 'gmail.com' })).toBe(
      'gmail.com is outside Harbour Studio’s domains',
    );
    expect(words({ reason: 'team_full' })).toMatch(/^Support is full/);
    expect(words({ reason: 'organisation_team_limit' })).toMatch(/^Harbour Studio has 200 teams/);
    expect(words({ reason: 'team_failed' })).toMatch(/^Support couldn’t be saved/);
    expect(words({ reason: undefined })).toBe('Skipped');
  });

  it('writes the skipped rows with their reasons, formula-safe', () => {
    const csv = skippedRowsCsv(
      [
        outcome({ outcome: 'add' }),
        outcome({ row: 7, email: '=HYPERLINK("x")', reason: 'email_invalid' }),
      ],
      'Org',
    );
    expect(csv).toBe(
      'First Name,Last Name,Email Address,Team,Role,Row,Reason\r\n' +
        `Dan,Okafor,"'=HYPERLINK(""x"")",Support,Member,7,Email Address isn’t valid\r\n`,
    );
    expect(csvCell('plain')).toBe('plain');
  });

  it('says sizes and splits in words', () => {
    expect(fileSize(10)).toBe('1 KB');
    expect(fileSize(3 * 1024)).toBe('3 KB');
    expect(fileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
    expect(splitInto(1240)).toBe('two files');
    expect(splitInto(25_000)).toBe('25 files');
  });
});
