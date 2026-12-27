import { describe, expect, it } from 'vitest';
import { localeSeparators, parseLocaleNumber, parsePlainNumber, readLiteralInput } from './input';
import { serialFromDate, serialFromParts } from './dates';
import { displayValue } from './number-format';

const gb = (t: string, asText = false) => readLiteralInput(t, 'en-GB', asText);

// formulas.md "What a typed input becomes": a minus sign (U+2212) reads as `-`.
describe('a minus sign', () => {
  it('reads as a hyphen wherever a number is read', () => {
    expect(gb('\u22125')).toEqual({ kind: 'value', input: { n: -5 } });
    expect(gb('£\u22125')).toMatchObject({ input: { n: -5 }, hint: { nf: 'currency', cur: '£' } });
    expect(gb('1e\u22122')).toEqual({ kind: 'value', input: { n: 0.01 } });
    expect(parseLocaleNumber('\u22121,5', 'sv-SE')).toBe(-1.5);
    expect(parsePlainNumber('\u22121.5')).toBe(-1.5);
    // Text stays as it was typed.
    expect(gb('a \u2212 b')).toEqual({ kind: 'value', input: { s: 'a \u2212 b' } });
  });
});

describe('readLiteralInput', () => {
  it.each([
    ['12', { n: 12 }, undefined],
    ['-3.5', { n: -3.5 }, undefined],
    ['1,234.5', { n: 1234.5 }, undefined],
    ['1.2e3', { n: 1200 }, undefined],
    ['12%', { n: 0.12 }, { nf: 'percent' }],
    ['£12', { n: 12 }, { nf: 'currency', cur: '£' }],
    ['$1,200.50', { n: 1200.5 }, { nf: 'currency', cur: '$' }],
    ['-£4', { n: -4 }, { nf: 'currency', cur: '£' }],
    ['€3', { n: 3 }, { nf: 'currency', cur: '€' }],
    ['TRUE', { b: true }, undefined],
    ['false', { b: false }, undefined],
    ['8/10/2026', { n: serialFromDate(2026, 10, 8) }, { nf: 'date' }],
    ['2026-10-08', { n: serialFromDate(2026, 10, 8) }, { nf: 'date' }],
    ['8 Oct 2026', { n: serialFromDate(2026, 10, 8) }, { nf: 'date' }],
    ['October 8, 2026', { n: serialFromDate(2026, 10, 8) }, { nf: 'date' }],
    ['14:30', { n: 14.5 / 24 }, { nf: 'time' }],
    ['2:30 pm', { n: 14.5 / 24 }, { nf: 'time' }],
    ['2026-10-08 14:30', { n: serialFromParts(2026, 10, 8, 14, 30) }, { nf: 'datetime' }],
    ["'0012", { s: '0012' }, undefined],
    ['hello', { s: 'hello' }, undefined],
    ['1,2', { s: '1,2' }, undefined],
    ['£5%', { s: '£5%' }, undefined],
    ['31/02/2026', { s: '31/02/2026' }, undefined],
  ])('%s', (typed, input, hint) => {
    const r = gb(typed);
    expect(r.kind).toBe('value');
    if (r.kind === 'value') {
      expect(r.input).toEqual(input);
      expect(r.hint).toEqual(hint);
    }
  });
  it('reads day and month in the locale order', () => {
    const us = readLiteralInput('8/10/2026', 'en-US');
    expect(us.kind === 'value' && us.input).toEqual({ n: serialFromDate(2026, 8, 10) });
  });
  it('clears on empty and keeps Plain Text as typed', () => {
    expect(gb('   ').kind).toBe('clear');
    expect(gb(' 12 ', true)).toEqual({ kind: 'value', input: { s: ' 12 ' } });
    expect(gb('', true).kind).toBe('clear');
  });
  it('reads other locales', () => {
    expect(localeSeparators('de-DE')).toEqual({ group: '.', decimal: ',' });
    expect(parseLocaleNumber('1.234,5', 'de-DE')).toBe(1234.5);
    expect(parseLocaleNumber('1 234,5', 'fr-FR')).toBe(1234.5);
    expect(localeSeparators('xx-invalid-!!')).toEqual({ group: ',', decimal: '.' });
  });
  // sheet.md "CSV", "Clipboard": what a cell shows, in any locale, reads back as the value it shows (an export
  // imported again, a value pasted back).
  it('reads back what a number, percent, currency, date or date time shows, in every locale', () => {
    const shows = (
      v: number,
      nf: 'number' | 'currency' | 'percent' | 'auto' | 'date' | 'datetime',
      locale: string,
    ) => displayValue(v, { nf, dp: 2, cur: '€' }, locale).text;
    for (const locale of [
      'en-GB',
      'en-US',
      'en-IN',
      'de-DE',
      'fr-FR',
      'es-ES',
      'nl-NL',
      'sv-SE',
      'pl-PL',
      'de-CH',
      'pt-BR',
      'ja-JP',
    ])
      for (const v of [1234567.891, -0.5, 46000.25])
        for (const nf of ['number', 'currency', 'percent', 'auto', 'date', 'datetime'] as const) {
          const want =
            nf === 'date'
              ? Math.floor(v)
              : nf === 'datetime'
                ? Math.round(v * 1440) / 1440
                : nf === 'percent'
                  ? Math.round(v * 10000) / 10000
                  : Math.round(v * 100) / 100;
          const r = readLiteralInput(shows(v, nf, locale), locale);
          expect([locale, nf, v, r.kind === 'value' && 'n' in r.input ? r.input.n : r]).toEqual([
            locale,
            nf,
            v,
            expect.closeTo(want, 6),
          ]);
        }
  });
  it('reads back every format a cell shows, in locales with their own order, marks, digits and calendar', () => {
    const at = serialFromParts(2026, 10, 8, 6, 7, 0);
    for (const locale of [
      ...['cs', 'sk', 'sl', 'hr', 'hu', 'ko', 'bg', 'da', 'fi', 'id', 'fr-CA', 'vi', 'lt', 'lv'],
      ...['he', 'ar', 'ar-EG', 'ar-SA', 'fa', 'bn', 'mr', 'th', 'tr', 'eu', 'zh-TW', 'zh-CN', 'uk'],
      ...['en-ZA', 'en-CA', 'nb-NO', 'et', 'el', 'ro', 'ca', 'sr', 'is', 'hi', 'ur', 'my', 'ne'],
    ])
      for (const [nf, v] of [
        ['date', Math.floor(at)],
        ['datetime', at],
        ['time', at - Math.floor(at)],
        ['number', -1234567.5],
        ['percent', -0.125],
        ['currency', -1234.5],
        ['accounting', -1234.5],
        ['accounting', 1234.5],
        ['scientific', -12500],
        ['auto', -0.25],
      ] as const) {
        const shown = displayValue(v, { nf, cur: '€' }, locale).text;
        const r = readLiteralInput(shown, locale);
        expect([locale, nf, shown, r.kind === 'value' && 'n' in r.input ? r.input.n : r]).toEqual([
          locale,
          nf,
          shown,
          expect.closeTo(v, 8),
        ]);
      }
  });
  it('reads brackets as a negative, as other spreadsheets write one', () => {
    expect(gb('(1,234.50)')).toEqual({ kind: 'value', input: { n: -1234.5 } });
    expect(gb('(£5)')).toMatchObject({ input: { n: -5 }, hint: { nf: 'currency', cur: '£' } });
    expect(gb('£ (12.00)')).toMatchObject({ input: { n: -12 } });
    expect(gb('(12%)')).toMatchObject({ input: { n: -0.12 }, hint: { nf: 'percent' } });
    for (const t of ['(-5)', '-(5)', '((5))', '(five)', '()', '(1) first'])
      expect(gb(t)).toEqual({ kind: 'value', input: { s: t } });
  });
  it('reads a year typed in the common calendar where another one is shown', () => {
    const want = serialFromDate(2026, 10, 8);
    const th = (t: string) => readLiteralInput(t, 'th');
    expect(th('8/10/2026')).toMatchObject({ input: { n: want } });
    expect(th('8/10/2569')).toMatchObject({ input: { n: want } });
    expect(th('31/2/2569')).toMatchObject({ input: { s: '31/2/2569' } });
  });
  it('keeps a version number as text, and a short dotted date a date where dates have dots', () => {
    for (const t of ['1.2.3', '10.4.12', '1.12.123'])
      expect(gb(t)).toEqual({ kind: 'value', input: { s: t } });
    const de = (t: string) => readLiteralInput(t, 'de-DE');
    expect(de('1.2.3')).toEqual({ kind: 'value', input: { s: '1.2.3' } });
    expect(de('8.10.26')).toMatchObject({ input: { n: serialFromDate(2026, 10, 8) } });
    expect(gb('8.10.2026')).toMatchObject({ input: { n: serialFromDate(2026, 10, 8) } });
  });
  it('reads digits grouped as the locale groups them', () => {
    expect(localeSeparators('en-IN')).toEqual({ group: ',', decimal: '.', lakh: true });
    expect(parseLocaleNumber('1,23,456', 'en-IN')).toBe(123456);
    expect(parseLocaleNumber('1,234,567', 'en-IN')).toBe(1234567);
    // Elsewhere twos stay text, as before.
    expect(parseLocaleNumber('12,34,567', 'en-GB')).toBeNull();
  });
  it('reads plain numbers', () => {
    expect(parsePlainNumber(' 3 ')).toBe(3);
    expect(parsePlainNumber('.5')).toBe(0.5);
    expect(parsePlainNumber('1,000')).toBeNull();
    expect(parsePlainNumber('1e999')).toBeNull();
  });
});
