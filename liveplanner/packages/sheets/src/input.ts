// What a typed input becomes, for everything but formulas (docs/specs/029-sheets/formulas.md "What a typed input
// becomes"; blueprint sheets-engine.md "Typed input"). Read once when saved, and stored as what it means, so every
// viewer reads it the same whatever their locale. Formulas are read by typed-input.ts, which adds the parser.
import { parseTimeText } from './dates';
import { plainDigits, readDateText, readShownDate } from './shown-dates';
import type { CellInput, NumberFormatKind } from './sheet';

export const CURRENCY_SYMBOLS = [
  'R$',
  'CHF',
  'zł',
  'kr',
  '£',
  '$',
  '€',
  '¥',
  '₹',
  '₩',
  '₽',
  '₺',
  '₪',
  '₫',
] as const;

// `ifAutomatic`: a formula's hint, taken only by a cell whose own format is Automatic, however it is written.
export type FormatHint = { nf: NumberFormatKind; cur?: string; ifAutomatic?: true };

type LiteralRead = { kind: 'clear' } | { kind: 'value'; input: CellInput; hint?: FormatHint };

// `lakh`: the locale groups in twos above the thousands (en-IN 12,34,567), as it shows numbers.
type Separators = { group: string; decimal: string; lakh?: true };
const SEPARATORS = new Map<string, Separators>();

export function localeSeparators(locale: string): Separators {
  let v = SEPARATORS.get(locale);
  if (!v) {
    v = { group: ',', decimal: '.' };
    try {
      const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
      const ints = parts.filter((p) => p.type === 'integer').map((p) => p.value.length);
      v = {
        group: parts.find((p) => p.type === 'group')?.value ?? ',',
        decimal: parts.find((p) => p.type === 'decimal')?.value ?? '.',
        ...(ints.join() === '2,2,3' ? { lakh: true as const } : {}),
      };
    } catch {
      // An unknown locale reads as en.
    }
    SEPARATORS.set(locale, v);
  }
  return v;
}

/** `s` as a literal inside a RegExp pattern. */
export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// A minus sign (U+2212) is how some locales show a negative number (sv, nb, fi): read as `-`, wherever a number is
// read (after a currency symbol, in an exponent, in a filter or a rule).
const withPlainMinus = (text: string) => text.replace(/\u2212/g, '-');

// A number typed in a locale ("1,234.5", "1.234,5", "1.2e3", "-3"), or null. Group separators must sit in
// threes, so "1,2" in en is not a number (it reads as text, as Sheets does); a locale that groups in twos above the
// thousands (en-IN) reads them as it shows them too ("12,34,567").
export function parseLocaleNumber(typed: string, locale: string): number | null {
  const text = withPlainMinus(plainDigits(typed, locale)).trim();
  const { group, decimal, lakh } = localeSeparators(locale);
  // A no-break space group (fr) also accepts a plain space.
  const g = group === ' ' || group === ' ' ? '[\\s  ]' : escapeRegExp(group);
  const d = escapeRegExp(decimal);
  const twos = lakh ? `|\\d{1,2}(?:${g}\\d{2})+${g}\\d{3}` : '';
  const re = new RegExp(
    `^([+-]?)(\\d{1,3}(?:${g}\\d{3})+${twos}|\\d+)?(?:${d}(\\d+))?(?:[eE]([+-]?\\d+))?$`,
  );
  const m = re.exec(text);
  if (!m || (m[2] === undefined && m[3] === undefined)) return null;
  const whole = (m[2] ?? '0').replace(new RegExp(g, 'g'), '');
  const n = Number(`${m[1]}${whole}${m[3] ? `.${m[3]}` : ''}${m[4] ? `e${m[4]}` : ''}`);
  return Number.isFinite(n) ? n : null;
}

// A plain `.`-decimal number with no grouping, as text in formulas is coerced ("3", "-1.5", "2e3").
export function parsePlainNumber(text: string): number | null {
  const t = withPlainMinus(text.trim());
  // The fraction only after a point, so the digits either side never compete for one run (linear).
  if (!/^[+-]?(\d+(?:\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// `₺`-style signs before the figure, a percent sign on either side of it (`%12` in tr), and brackets for a negative
// (`(1,234.50)`, `£ (12.00)`), as Accounting shows one and other spreadsheets write it.
function readNumberish(text: string, locale: string): LiteralRead | null {
  let t = withPlainMinus(plainDigits(text, locale)).trim();
  let sign = '';
  if (t.startsWith('-') || t.startsWith('+')) {
    sign = t[0]!;
    t = t.slice(1).trimStart();
  }
  const unbracket = () => {
    if (sign || !t.startsWith('(') || !t.endsWith(')')) return;
    // Nothing but the figure inside: a sign of its own, or another bracket, is no number.
    const inner = t.slice(1, -1).trim();
    if (inner.startsWith('-') || inner.startsWith('+') || inner.startsWith('(')) return;
    t = inner;
    sign = '-';
  };
  unbracket();
  let cur: string | undefined;
  for (const sym of CURRENCY_SYMBOLS) {
    if (t.startsWith(sym)) {
      cur = sym;
      t = t.slice(sym.length).trimStart();
      break;
    }
  }
  if (!cur && t.startsWith('-')) return null;
  if (cur) unbracket();
  let percent = false;
  if (/[%\u066A]$/.test(t)) {
    percent = true;
    t = t.slice(0, -1).trimEnd();
  } else if (t.startsWith('%')) {
    percent = true;
    t = t.slice(1).trimStart();
    if (t.startsWith('-')) return null;
  }
  if (cur && percent) return null;
  const n = parseLocaleNumber(`${sign === '-' ? '-' : ''}${t}`, locale);
  if (n === null) return null;
  if (percent) return { kind: 'value', input: { n: n / 100 }, hint: { nf: 'percent' } };
  if (cur) return { kind: 'value', input: { n }, hint: { nf: 'currency', cur } };
  return { kind: 'value', input: { n } };
}

// The number a text reads as when typed in a cell (a sign, grouping, a currency symbol, a percentage), or null.
export function readNumberText(text: string, locale: string): number | null {
  const read = readNumberish(text.trim(), locale);
  return read?.kind === 'value' && 'n' in read.input ? read.input.n : null;
}

function shownTime(text: string, locale: string): number | null {
  const shown = readShownDate(text, locale);
  return shown?.kind === 'time' ? shown.serial : null;
}

// A typed input that is not a formula, read in `locale`. `asText` is the cell's Plain Text format.
export function readLiteralInput(text: string, locale: string, asText = false): LiteralRead {
  if (asText) return text === '' ? { kind: 'clear' } : { kind: 'value', input: { s: text } };
  if (text.startsWith("'")) return { kind: 'value', input: { s: text.slice(1) } };
  const t = text.trim();
  if (t === '') return { kind: 'clear' };
  const lower = t.toLowerCase();
  if (lower === 'true' || lower === 'false')
    return { kind: 'value', input: { b: lower === 'true' } };
  const num = readNumberish(t, locale);
  if (num) return num;
  const time = parseTimeText(plainDigits(t, locale)) ?? shownTime(t, locale);
  if (time !== null) return { kind: 'value', input: { n: time }, hint: { nf: 'time' } };
  const date = readDateText(t, locale);
  if (date)
    return {
      kind: 'value',
      input: { n: date.serial },
      hint: { nf: date.hasTime ? 'datetime' : 'date' },
    };
  return { kind: 'value', input: { s: text } };
}
