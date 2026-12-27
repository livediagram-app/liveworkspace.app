// A date, time or date time read back from how a cell shows it (docs/specs/029-sheets/formulas.md "What a typed input
// becomes"): the locale's own order and marks (`08. 10. 2026` in cs, `2026. 10. 08.` in ko, `12.00.00` in fi), its
// digits, and its calendar (a Thai year). Read before the plain forms dates.ts knows, which every locale shares.
import { localeDayFirst, parseDateText, serialFromDate, validDate, type ParsedDate } from './dates';

export const DATE_SHOWN: Readonly<
  Record<'date' | 'time' | 'datetime', Intl.DateTimeFormatOptions>
> = {
  date: { day: '2-digit', month: '2-digit', year: 'numeric' },
  time: { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' },
  datetime: {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  },
};

// The digits a locale writes numbers with, when they are not 0 to 9 (ar-EG, fa, bn), as a map back to them.
const DIGITS = new Map<string, ReadonlyMap<string, string> | null>();
function localeDigits(locale: string): ReadonlyMap<string, string> | null {
  let v = DIGITS.get(locale);
  if (v === undefined) {
    v = null;
    try {
      const own = Array.from(
        new Intl.NumberFormat(locale, { useGrouping: false }).format(9_876_543_210),
      );
      if (own.length === 10 && own[0] !== '9') v = new Map(own.map((ch, i) => [ch, String(9 - i)]));
    } catch {
      // An unknown locale writes 0 to 9.
    }
    DIGITS.set(locale, v);
  }
  return v;
}

// A text as its numbers and dates are read: the locale's digits as 0 to 9, without the unseen marks that keep a
// number upright in a right-to-left line.
export function plainDigits(text: string, locale: string): string {
  const own = localeDigits(locale);
  const t = text.replace(/[\u061C\u200E\u200F]/g, '');
  return own ? Array.from(t, (ch) => own.get(ch) ?? ch).join('') : t;
}

type Field = 'day' | 'month' | 'year' | 'hour' | 'minute' | 'second';
type Shown = { kind: 'date' | 'time' | 'datetime'; re: RegExp; fields: Field[] };
type Locale = {
  shown: Shown[];
  calendar: string;
  ymd: Intl.DateTimeFormat;
  // Its dates are written with dots.
  dots: boolean;
};

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();
const LOCALES = new Map<string, Locale | null>();

function localeShown(locale: string): Locale | null {
  let v = LOCALES.get(locale);
  if (v === undefined) {
    v = null;
    try {
      const at = new Date(Date.UTC(2026, 9, 8, 12, 34, 56));
      const shown = (['date', 'datetime', 'time'] as const).map((kind): Shown => {
        const parts = new Intl.DateTimeFormat(locale, {
          ...DATE_SHOWN[kind],
          timeZone: 'UTC',
        }).formatToParts(at);
        const fields: Field[] = [];
        // Around each part any space, or none: what is typed or pasted seldom keeps the narrow ones.
        const re = parts
          .map((p) => {
            if (p.type === 'literal' || p.type === 'era') {
              const lit = tidy(plainDigits(p.value, locale));
              return lit ? `\\s*${lit.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}\\s*` : '\\s+';
            }
            fields.push(p.type as Field);
            return p.type === 'year' ? '(\\d{4})' : '(\\d{1,2})';
          })
          .join('');
        return { kind, re: new RegExp(`^${re}$`), fields };
      });
      const ymd = new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        timeZone: 'UTC',
      });
      v = {
        shown,
        calendar: ymd.resolvedOptions().calendar,
        ymd,
        dots: ymd.formatToParts(at).some((p) => p.type === 'literal' && p.value.includes('.')),
      };
    } catch {
      // An unknown locale has the shared forms alone.
    }
    LOCALES.set(locale, v);
  }
  return v;
}

const EPOCH_MS = Date.UTC(1899, 11, 30);

// The serial of a day in the locale's calendar, or null for one it does not have. Another calendar has no arithmetic
// of its own here: a first guess is put right by how far off the date it shows is.
function serialIn(l: Locale, locale: string, y: number, m: number, d: number): number | null {
  // A year of this age in another calendar is one typed in the common one.
  if (l.calendar === 'gregory' || (y >= 1900 && y < 2200))
    return validDate(y, m, d) ? serialFromDate(y, m, d) : null;
  const shows = (serial: number) => {
    const got = { year: 0, month: 0, day: 0 };
    for (const p of l.ymd.formatToParts(new Date(EPOCH_MS + serial * 86_400_000)))
      if (p.type in got) got[p.type as keyof typeof got] = Number(plainDigits(p.value, locale));
    return got;
  };
  let serial = serialFromDate(2026, 10, 8);
  for (let i = 0; i < 12; i++) {
    const got = shows(serial);
    const off = Math.round((y - got.year) * 365.2 + (m - got.month) * 30.4 + (d - got.day));
    if (off === 0) return got.year === y && got.month === m && got.day === d ? serial : null;
    serial += off;
  }
  return null;
}

/** What `text` reads as when it is how `locale` shows a date, time or date time; null when it is not. */
export function readShownDate(
  text: string,
  locale: string,
): { serial: number; kind: Shown['kind'] } | null {
  const l = localeShown(locale);
  if (!l) return null;
  const t = plainDigits(text, locale).trim();
  for (const { kind, re, fields } of l.shown) {
    const m = re.exec(t);
    if (!m) continue;
    const v: Record<Field, number> = { day: 0, month: 0, year: 0, hour: 0, minute: 0, second: 0 };
    fields.forEach((f, i) => (v[f] = Number(m[i + 1])));
    if (v.hour > 23 || v.minute > 59 || v.second > 59) continue;
    const time = (v.hour * 3600 + v.minute * 60 + v.second) / 86_400;
    if (kind === 'time') return { serial: time, kind };
    const day = serialIn(l, locale, v.year, v.month, v.day);
    if (day !== null) return { serial: day + time, kind };
  }
  return null;
}

// Three numbers between dots with no full year (`1.2.3`, `10.4.12`) are a version or an outline number, except where
// dates are written with dots, and then only with a year of two digits (`8.10.26` in de).
function notDate(text: string, locale: string): boolean {
  const m = /^\d{1,2}\.\d{1,2}\.(\d{1,3})(?!\d)/.exec(text.trim());
  if (!m) return false;
  return m[1]!.length !== 2 || !localeShown(locale)?.dots;
}

/** A date with or without a time, as the locale shows it or in a form every locale shares; null when it is not one. */
export function readDateText(text: string, locale: string): ParsedDate | null {
  const shown = readShownDate(text, locale);
  if (shown && shown.kind !== 'time')
    return { serial: shown.serial, hasTime: shown.kind === 'datetime' };
  const plain = plainDigits(text, locale);
  return notDate(plain, locale) ? null : parseDateText(plain, localeDayFirst(locale));
}
