// Logic and information functions (docs/specs/029-sheets/formulas.md "Functions": Logic, Information). IF, IFS,
// SWITCH, IFERROR and IFNA are lazy: the branch not taken is never worked out.
import type { EvalValue, Frame } from '../../engine/frame';
import {
  MANY,
  deref,
  flatScalars,
  fn,
  lazyFn,
  lift,
  refArg,
  scalarFn,
  type FnDef,
  type Thunk,
} from '../fn';
import {
  type ErrorCode,
  compareScalars,
  err,
  isArray,
  isError,
  scalarOf,
  toBool,
  type Scalar,
  type Value,
} from '../values';

function boolsOf(args: EvalValue[], f: Frame): boolean[] | Value {
  const out: boolean[] = [];
  for (const x of flatScalars(args, f)) {
    if (isError(x)) return x;
    if (typeof x === 'boolean') out.push(x);
    else if (typeof x === 'number') out.push(x !== 0);
    else if (typeof x === 'string') {
      const l = x.toLowerCase();
      if (l === 'true' || l === 'false') out.push(l === 'true');
    }
  }
  if (out.length === 0) return err('#VALUE!', 'There are no TRUE or FALSE values');
  return out;
}

function whenArray(cond: Value, then: Thunk, otherwise: Thunk | null, f: Frame): Value {
  const a = deref(then(), f);
  const b = otherwise ? deref(otherwise(), f) : false;
  return lift([cond, a, b], ([c, x, y]) => {
    const t = toBool(c!);
    if (isError(t)) return t;
    return t ? x! : y!;
  });
}

// IFS over one row of its conditions and values.
function firstTrue(xs: Scalar[]): Value {
  for (let i = 0; i < xs.length; i += 2) {
    const t = toBool(xs[i]!);
    if (isError(t)) return t;
    if (t) return xs[i + 1]!;
  }
  return err('#N/A', 'No condition was TRUE');
}

// SWITCH of one value: pairs of case and value, and perhaps a last value for no case.
function switched(subject: Scalar, rest: Thunk[], f: Frame): EvalValue {
  if (isError(subject)) return subject;
  let i = 0;
  for (; i + 1 < rest.length; i += 2) {
    const c = scalarOf(deref(rest[i]!(), f));
    if (isError(c)) return c;
    if (typeof c === typeof subject && compareScalars(c, subject) === 0) return rest[i + 1]!();
  }
  return i < rest.length ? rest[i]!() : err('#N/A', 'No case matched');
}

// `min` 1: the fallback left out is a blank, as in Google Sheets (IFERROR(A1/B1)).
function caught(min: 1 | 2, test: (v: Value) => boolean): FnDef {
  return lazyFn(min, 2, ([value, fallback], f) => {
    const v = deref(value!(), f);
    const other = () => (fallback ? fallback() : null);
    if (isArray(v)) return lift([v, deref(other(), f)], ([x, y]) => (test(x!) ? y! : x!));
    return test(v) ? other() : v;
  });
}

export const LOGIC_FUNCTIONS: Record<string, FnDef> = {
  IF: lazyFn(2, 3, ([cond, then, otherwise], f) => {
    const c = deref(cond!(), f);
    if (isArray(c)) return whenArray(c, then!, otherwise ?? null, f);
    const t = toBool(c);
    if (isError(t)) return t;
    if (t) return then!();
    return otherwise ? otherwise() : false;
  }),
  IFS: lazyFn(2, MANY, (args, f) => {
    if (args.length % 2 !== 0) return err('#N/A', 'IFS takes pairs of condition and value');
    for (let i = 0; i < args.length; i += 2) {
      const c = deref(args[i]!(), f);
      // An array of conditions answers one by one from here on, as IF does.
      if (isArray(c)) return lift([c, ...args.slice(i + 1).map((a) => deref(a(), f))], firstTrue);
      const t = toBool(c);
      if (isError(t)) return t;
      if (t) return args[i + 1]!();
    }
    return err('#N/A', 'No condition was TRUE');
  }),
  SWITCH: lazyFn(3, MANY, (args, f) => {
    const subject = deref(args[0]!(), f);
    if (isArray(subject))
      return lift([subject, ...args.slice(1).map((a) => deref(a(), f))], ([s, ...rest]) =>
        deref(
          switched(
            s!,
            rest.map((x) => () => x),
            f,
          ),
          f,
        ),
      );
    return switched(subject, args.slice(1), f);
  }),
  AND: fn(1, MANY, (args, f) => {
    const bs = boolsOf(args, f);
    return Array.isArray(bs) ? bs.every(Boolean) : bs;
  }),
  OR: fn(1, MANY, (args, f) => {
    const bs = boolsOf(args, f);
    return Array.isArray(bs) ? bs.some(Boolean) : bs;
  }),
  XOR: fn(1, MANY, (args, f) => {
    const bs = boolsOf(args, f);
    return Array.isArray(bs) ? bs.filter(Boolean).length % 2 === 1 : bs;
  }),
  NOT: scalarFn(1, 1, ([x]) => {
    const t = toBool(x!);
    return isError(t) ? t : !t;
  }),
  TRUE: fn(0, 0, () => true),
  FALSE: fn(0, 0, () => false),
  IFERROR: caught(1, (v) => isError(v)),
  IFNA: caught(2, (v) => isError(v) && v.e === '#N/A'),
};

function is(test: (x: Scalar) => boolean): FnDef {
  return scalarFn(1, 1, ([x]) => test(x!));
}

// ERROR.TYPE's numbers, as Excel and Google Sheets give them, so a formula pasted from either agrees
// (#NULL! is 1 there; this engine has none).
const ERROR_TYPE_NUMBERS: Record<ErrorCode, number> = {
  '#DIV/0!': 2,
  '#VALUE!': 3,
  '#REF!': 4,
  '#NAME?': 5,
  '#NUM!': 6,
  '#N/A': 7,
  '#ERROR!': 8,
  '#SPILL!': 9,
};

export const INFO_FUNCTIONS: Record<string, FnDef> = {
  ISBLANK: is((x) => x === null),
  ISNUMBER: is((x) => typeof x === 'number'),
  ISTEXT: is((x) => typeof x === 'string'),
  ISLOGICAL: is((x) => typeof x === 'boolean'),
  ISERROR: is((x) => isError(x)),
  ISNA: is((x) => isError(x) && x.e === '#N/A'),
  ISFORMULA: fn(1, 1, (args, f) => {
    const r = refArg(args[0]);
    if (!r) return err('#N/A', 'ISFORMULA needs a cell reference');
    return f.isFormula(r.sheetId, r.r1, r.c1);
  }),
  'ERROR.TYPE': scalarFn(1, 1, ([x]) =>
    isError(x!) ? ERROR_TYPE_NUMBERS[x.e] : err('#N/A', 'The value is not an error'),
  ),
  NA: fn(0, 0, () => err('#N/A')),
  N: scalarFn(1, 1, ([x]) => {
    if (typeof x === 'number') return x;
    if (typeof x === 'boolean') return x ? 1 : 0;
    if (isError(x!)) return x;
    return 0;
  }),
  TYPE: fn(1, 1, (args, f) => {
    const v = deref(args[0]!, f);
    if (isArray(v)) return 64;
    if (typeof v === 'number' || v === null) return 1;
    if (typeof v === 'string') return 2;
    if (typeof v === 'boolean') return 4;
    return 16;
  }),
};
