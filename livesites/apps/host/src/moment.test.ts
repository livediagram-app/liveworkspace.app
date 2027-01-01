// A Date and Time answer reaches liveplanner as a moment, and a written one as long as the visitor saw it
// (docs/specs/040-publishing/hosting.md "Form answers").
import { describe, expect, it } from 'vitest';
import { CHALLENGE_JS } from './challenge';
import { contactAnswers, tooLong } from './contact';
import { answersOf } from './forms';
import { momentIn, writtenDay } from './moment';

const shape = {
  multi: [],
  numbers: [],
  ticks: [],
  fields: [
    { id: 'when', label: 'When', type: 'datetime' },
    { id: 'more', label: 'More', type: 'paragraph' },
  ],
};

describe('a date and time answer', () => {
  it.each([
    ['2027-01-05T14:00', 'Europe/Paris', '2027-01-05T13:00:00Z[Europe/Paris]'],
    ['2027-07-05T14:00', 'Europe/London', '2027-07-05T13:00:00Z[Europe/London]'],
    ['2027-07-05T00:30', 'Asia/Kolkata', '2027-07-04T19:00:00Z[Asia/Kolkata]'],
  ])('%s in %s is %s', (local, zone, moment) => {
    expect(momentIn(local, zone)).toBe(moment);
  });

  it.each([
    ['2027-01-05T14:00', null],
    ['2027-01-05T14:00', 'Nowhere/Town'],
    ['2027-02-31T14:00', 'UTC'],
    ['next Tuesday', 'UTC'],
  ])('leaves %s in %s as it is, never guessing', (value, zone) => {
    expect(momentIn(value, zone)).toBe(value);
  });

  it('is read in the zone the check page sends, by its question type alone', () => {
    const form = new URLSearchParams({
      'q.when': '2027-01-05T14:00',
      'q.more': '2027-01-05T14:00',
    });
    expect(answersOf(form, shape, 'Europe/Paris')).toEqual({
      when: '2027-01-05T13:00:00Z[Europe/Paris]',
      more: '2027-01-05T14:00',
    });
    expect(CHALLENGE_JS).toContain("z.name='_tz'");
  });
});

describe('a date shown back to the visitor who wrote it', () => {
  it.each([
    ['2027-03-05T14:30', 'Fri, 5 Mar 2027, 14:30'],
    ['2027-03-05', 'Fri, 5 Mar 2027'],
    ['2027-02-31T14:00', '2027-02-31T14:00'],
    ['2027-02-31', '2027-02-31'],
    ['next Tuesday', 'next Tuesday'],
  ])('%s reads %s', (value, words) => {
    expect(writtenDay(value)).toBe(words);
  });
});

describe('a line break in a written answer', () => {
  it('is one character, as the box counts it', () => {
    const form = new URLSearchParams({ 'q.more': 'a\r\nb' });
    expect(answersOf(form, shape)).toEqual({ more: 'a\nb' });
    const contact = new URLSearchParams({ f_msg: `${'a\r\n'.repeat(5_000)}` });
    expect(tooLong(contact)).toBeNull();
    expect(contactAnswers(contact).f_msg).not.toContain('\r');
  });
});
