// What a typed input becomes, formulas included (docs/specs/029-sheets/formulas.md "What a typed input becomes"):
// the one door every input goes through (the editor, a paste, an import, an agent).
import { compileFormula, renderFormula, type SheetsCtx } from './formula/stored';
import type { ParseFailure } from './formula/parse';
import type { Node } from './formula/ast';
import { localeSeparators, readLiteralInput, type FormatHint } from './input';
import { numberText } from './formula/values';
import { FORMULA_MAX, INPUT_MAX } from './limits';
import { displayValue } from './number-format';
import type { Cell, CellInput, NumberFormatKind } from './sheet';

export type TypedRead =
  | { kind: 'clear' }
  | { kind: 'value'; input: CellInput; hint?: FormatHint }
  | { kind: 'invalid'; reason: ParseFailure | 'input_too_long'; at: number };

export function readTypedInput(
  text: string,
  locale: string,
  ctx: SheetsCtx,
  asText = false,
): TypedRead {
  if (text.length > INPUT_MAX) return { kind: 'invalid', reason: 'input_too_long', at: INPUT_MAX };
  if (!asText && text.startsWith('=')) {
    if (text.length > FORMULA_MAX) return { kind: 'invalid', reason: 'too_long', at: FORMULA_MAX };
    const compiled = compileFormula(text, ctx);
    if (!compiled.ok) return { kind: 'invalid', reason: compiled.reason, at: compiled.at };
    const hint = formulaHint(compiled.ast);
    return { kind: 'value', input: { f: compiled.formula }, ...(hint ? { hint } : {}) };
  }
  return readLiteralInput(text, locale, asText);
}

// The format of what a formula's outermost function returns (docs/specs/029-sheets/formulas.md "What a typed input
// becomes"): `=TODAY()` drew as 46314. A whole number of days added to or taken from it (`=TODAY()+7`) keeps it; any
// other arithmetic (`=A1+7`, `=Due-TODAY()`, days left) and every other formula stay Automatic.
const FORMULA_FORMATS: Readonly<Record<string, NumberFormatKind>> = {
  TODAY: 'date',
  DATE: 'date',
  DATEVALUE: 'date',
  EDATE: 'date',
  EOMONTH: 'date',
  WORKDAY: 'date',
  NOW: 'datetime',
  TIME: 'time',
  TIMEVALUE: 'time',
};

function callFormat(node: Node): NumberFormatKind | undefined {
  return node.k === 'call' ? FORMULA_FORMATS[node.name.toUpperCase()] : undefined;
}

function formulaHint(ast: Node): FormatHint | undefined {
  let nf = callFormat(ast);
  if (!nf && ast.k === 'bin' && (ast.op === '+' || ast.op === '-')) {
    if (ast.b.k === 'num') nf = callFormat(ast.a);
    else if (ast.op === '+' && ast.a.k === 'num') nf = callFormat(ast.b);
  }
  return nf ? { nf, ifAutomatic: true } : undefined;
}

// An input as the formula bar shows it: a formula as A1 text, a number unformatted, a boolean in capitals. Given the
// locale the text is read back in, a number takes its decimal mark (1,5 in de), so saving the text unchanged keeps
// the number: 1.5 read in de is text, and 1.234 is 1234.
export function inputAsText(input: CellInput | undefined, ctx: SheetsCtx, locale?: string): string {
  if (!input) return '';
  if ('f' in input) return renderFormula(input.f, ctx);
  if ('n' in input) {
    const t = numberText(input.n);
    const decimal = locale ? localeSeparators(locale).decimal : '.';
    return decimal === '.' ? t : t.replace('.', decimal);
  }
  if ('b' in input) return input.b ? 'TRUE' : 'FALSE';
  return input.s;
}

// The text an edit of a cell starts from: its input as text, led by a ' when it is text that would read back as
// something else (`00123` a number, `=1+1` a formula, `1/2` a date), so saving it unchanged keeps the text. A Plain
// Text cell (`asText`) reads whatever is typed as text already.
export function inputToEdit(
  input: CellInput | undefined,
  ctx: SheetsCtx,
  locale: string,
  asText = false,
): string {
  const text = inputAsText(input, ctx, locale);
  if (!input || !('s' in input) || asText) return text;
  const back = readTypedInput(text, locale, ctx);
  return back.kind === 'value' && 's' in back.input && back.input.s === text ? text : `'${text}`;
}

const DATE_KINDS: ReadonlySet<string> = new Set(['date', 'datetime', 'time']);

// A number in a Date, Date Time or Time format as the cell shows it, when that reads back as the same number (a time
// with seconds a Date Time does not show does not); null for anything else.
function shownDate(cell: Cell, ctx: SheetsCtx, locale: string): string | null {
  const { input, format } = cell;
  if (!input || !('n' in input) || !format?.nf || !DATE_KINDS.has(format.nf)) return null;
  const text = displayValue(input.n, { nf: format.nf }, locale).text;
  const back = readTypedInput(text, locale, ctx);
  return back.kind === 'value' && 'n' in back.input && Math.abs(back.input.n - input.n) < 1e-9
    ? text
    : null;
}

// What an edit of a cell starts from and the formula bar shows (formulas.md "What a typed input becomes"): the input as
// typed, a date as a date and never as its serial number, text that would read as something else led by a '.
export function cellEditText(cell: Cell | undefined, ctx: SheetsCtx, locale: string): string {
  if (!cell) return '';
  return (
    shownDate(cell, ctx, locale) ?? inputToEdit(cell.input, ctx, locale, cell.format?.nf === 'text')
  );
}

// What Find and Replace changes in a cell: what an edit of it starts from, without that leading '. Null for a date
// with no such text: only its serial number is left, and a digit replaced in that makes another date.
export function cellReplaceText(cell: Cell, ctx: SheetsCtx, locale: string): string | null {
  const { input, format } = cell;
  const date = shownDate(cell, ctx, locale);
  if (date !== null) return date;
  if (input && 'n' in input && format?.nf && DATE_KINDS.has(format.nf)) return null;
  return inputAsText(input, ctx, locale);
}
