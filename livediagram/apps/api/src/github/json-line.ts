// The line a text stops being JSON on, for "Line 214 isn't valid JSON" (docs/specs/027-repositories/
// github-diagrams.md "States"). An engine's own message names a place only sometimes, so this walks the text itself:
// left to right once, no recursion and no backtracking, so a hostile file costs its length and nothing more.

const WORD = /[a-z]/;

/** The 1-based line of the first fault, or null for a text that is JSON. */
export function jsonFaultLine(text: string): number | null {
  try {
    JSON.parse(text);
    return null;
  } catch {
    return lineAt(text, faultAt(text));
  }
}

function lineAt(text: string, at: number): number {
  let line = 1;
  const end = Math.min(at, text.length);
  for (let i = 0; i < end; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

// What may come next. `value`: any value; `first`: a value or `]`; `key`: a string; `firstKey`: a string or `}`;
// `colon`; `after`: `,` or the closing bracket; `end`: nothing.
type Next = 'value' | 'first' | 'key' | 'firstKey' | 'colon' | 'after' | 'end';

function faultAt(text: string): number {
  const open: ('{' | '[')[] = [];
  let next: Next = 'value';
  let i = 0;
  const afterValue = (): Next => (open.length > 0 ? 'after' : 'end');
  while (i < text.length) {
    const c = text[i]!;
    if (c === ' ' || c === '\n' || c === '\r' || c === '\t') {
      i += 1;
      continue;
    }
    if (next === 'end') return i;
    if (next === 'colon') {
      if (c !== ':') return i;
      next = 'value';
      i += 1;
      continue;
    }
    if (next === 'after' || (next === 'first' && c === ']') || (next === 'firstKey' && c === '}')) {
      const top = open.at(-1);
      if (c === ',' && next === 'after') {
        next = top === '{' ? 'key' : 'value';
      } else if ((c === '}' && top === '{') || (c === ']' && top === '[')) {
        open.pop();
        next = afterValue();
      } else return i;
      i += 1;
      continue;
    }
    if (c === '"') {
      const end = stringEnd(text, i);
      if (end < 0) return -end - 1;
      i = end;
      next = next === 'key' || next === 'firstKey' ? 'colon' : afterValue();
      continue;
    }
    if (next === 'key' || next === 'firstKey') return i;
    if (c === '{' || c === '[') {
      open.push(c);
      next = c === '{' ? 'firstKey' : 'first';
      i += 1;
      continue;
    }
    let end = i;
    if (c === '-' || (c >= '0' && c <= '9')) {
      while (end < text.length && /[-+.0-9eE]/.test(text[end]!)) end += 1;
    } else {
      while (end < text.length && WORD.test(text[end]!)) end += 1;
    }
    const word = text.slice(i, Math.min(end, i + 400));
    if (!isScalar(word)) return i;
    i = end;
    next = afterValue();
  }
  return text.length;
}

function isScalar(word: string): boolean {
  if (word === '') return false;
  try {
    const value: unknown = JSON.parse(word);
    return value === null || typeof value === 'boolean' || typeof value === 'number';
  } catch {
    return false;
  }
}

// Where the string opened at `from` ends, or the place of its fault as `-(place) - 1`.
function stringEnd(text: string, from: number): number {
  for (let i = from + 1; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if (c === 34) return i + 1;
    if (c < 32) return -i - 1;
    if (c === 92) i += 1;
  }
  return -from - 1;
}
