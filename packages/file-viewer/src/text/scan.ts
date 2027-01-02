// Code's colours (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens"). A scanner of our own that reads
// the text left to right once and never goes back, so no file can make it slow: it knows comments, strings, numbers,
// the words of common languages, and the names in front of a colon. What it does not know is plain.

import { extensionOf, isCodeName } from '@liveworkspace/files';

export const PLAIN = 0;
export const COMMENT = 1;
export const STRING = 2;
export const NUMBER = 3;
export const WORD = 4;
export const KEY = 5;
export type Colour = 0 | 1 | 2 | 3 | 4 | 5;

type Language = {
  /** What starts a comment that runs to the line's end. */
  line: readonly string[];
  /** A comment's two ends. */
  block?: readonly [string, string];
  /** What opens and closes a string on one line, and over several. */
  quotes: string;
  longQuotes: readonly string[];
  words: ReadonlySet<string>;
  /** Names before a `:` (JSON, YAML, CSS) or a `=` (TOML, INI, .env) are keys. */
  keys?: ':' | '=';
  markup?: boolean;
  /** The words are known in any case (SQL). */
  anyCase?: boolean;
};

const words = (list: string): ReadonlySet<string> => new Set(list.split(' '));
const C_BLOCK = ['/*', '*/'] as const;
const LITERALS = 'true false null';
const SCRIPT = words(
  `${LITERALS} undefined as async await break case catch class const continue debugger default delete do else enum export extends finally for from function get if implements import in instanceof interface let new of private protected public readonly return set static super switch this throw try type typeof var void while yield`,
);
const C_WORDS = words(
  `${LITERALS} abstract as async auto await bool boolean break byte case catch chan char class const constexpr continue crate def default defer delete do double dyn else enum explicit export extends extern final finally float fn for foreach from func function go goto guard if impl implements import in include inline int interface internal is let long loop match mod mut namespace new nil nullptr object operator override package private protected protocol pub public range ref return sealed self short signed sizeof static string struct super switch synchronized template this throw throws trait try type typedef typename union unsafe unsigned use using val var virtual void volatile when where while with yield`,
);
const PYTHON = words(
  'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return self try while with yield',
);
const RUBY = words(
  'BEGIN END alias and begin break case class def defined do else elsif end ensure false for if in module next nil not or redo require rescue retry return self super then true undef unless until when while yield',
);
const SHELL = words(
  'case cd do done echo elif else esac exit export fi for function if in local read return set shift source then trap unset until while',
);
const SQL = words(
  'add all alter and as asc begin between by case check column commit constraint create cross default delete desc distinct drop else end exists foreign from full group having if in index inner insert into is join key left like limit not null offset on or order outer primary references right rollback select set table then transaction union unique update using values view when where with',
);

const SCRIPT_LIKE: Language = {
  line: ['//'],
  block: C_BLOCK,
  quotes: '"\'',
  longQuotes: ['`'],
  words: SCRIPT,
};
const C_LIKE: Language = {
  line: ['//'],
  block: C_BLOCK,
  quotes: '"\'',
  longQuotes: [],
  words: C_WORDS,
};
const HASHED: Language = { line: ['#'], quotes: '"\'', longQuotes: [], words: words('') };
const MARKUP: Language = {
  line: [],
  block: ['<!--', '-->'],
  quotes: '',
  longQuotes: [],
  words: words(''),
  markup: true,
};
const GENERAL: Language = { line: [], quotes: '"', longQuotes: [], words: words(LITERALS) };
const JSON_LIKE: Language = { ...C_LIKE, quotes: '"', words: words(LITERALS), keys: ':' };
const ENV: Language = { ...HASHED, words: words(LITERALS), keys: '=' };

const BY_EXTENSION: ReadonlyMap<string, Language> = new Map(
  (
    [
      ['json jsonc json5 ipynb', JSON_LIKE],
      ['js mjs cjs jsx ts mts cts tsx', SCRIPT_LIKE],
      ['css scss less', { ...C_LIKE, line: [], words: words('important'), keys: ':' }],
      ['html htm xml svg vue svelte', MARKUP],
      ['yaml yml', { ...HASHED, words: words(`${LITERALS} yes no on off`), keys: ':' }],
      ['toml ini env', ENV],
      ['py', { ...HASHED, longQuotes: ['"""', "'''"], words: PYTHON }],
      ['rb pl', { ...HASHED, words: RUBY }],
      ['sh bash zsh ps1 dockerfile makefile', { ...HASHED, words: SHELL }],
      ['sql', { ...C_LIKE, line: ['--'], quotes: '\'"', words: SQL, anyCase: true }],
      [
        'lua',
        {
          ...C_LIKE,
          line: ['--'],
          block: ['--[[', ']]'],
          words: words(
            'and break do else elseif end false for function if in local nil not or repeat return then true until while',
          ),
        },
      ],
      [
        'r tf graphql gql',
        {
          ...HASHED,
          words: words(
            `${LITERALS} TRUE FALSE NULL else enum for function if in input interface query mutation resource type variable while`,
          ),
        },
      ],
      ['php java kt swift go rs c h cpp hpp cc cs scala dart proto gradle', C_LIKE],
    ] as const
  ).flatMap(([list, language]) => list.split(' ').map((ext) => [ext, language] as const)),
);

/** How a name's text is coloured; null for plain text (a note, a log, a table). */
export function languageOf(name: string): Language | null {
  if (!isCodeName(name)) return null;
  return BY_EXTENSION.get(extensionOf(name).toLowerCase()) ?? GENERAL;
}

const isDigit = (c: number) => c >= 48 && c <= 57;
const isWordStart = (c: number) =>
  (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c === 95 || c === 36 || c > 127;
const isWordPart = (c: number) => isWordStart(c) || isDigit(c);
const isNumberPart = (c: number) =>
  isDigit(c) || (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c === 46 || c === 95;
const NEWLINE = 10;

/** The coloured stretches of `text`, in order and apart: `[start, end, colour]` after `[start, end, colour]`. */
export function scanCode(text: string, language: Language): Uint32Array {
  const out: number[] = [];
  const n = text.length;
  const put = (start: number, end: number, colour: Colour) => {
    if (end > start) out.push(start, end, colour);
  };
  const lineEnd = (from: number) => {
    const at = text.indexOf('\n', from);
    return at < 0 ? n : at;
  };
  const after = (mark: string, from: number) => {
    const at = text.indexOf(mark, from);
    return at < 0 ? n : at + mark.length;
  };
  // A string on one line, from its opening quote: to its closing one, or the line's end.
  const stringEnd = (from: number, quote: number) => {
    let i = from + 1;
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c === NEWLINE) return i;
      if (c === 92) i += 1;
      else if (c === quote) return i + 1;
      i += 1;
    }
    return n;
  };
  const longEnd = (from: number, mark: string) => {
    let i = from;
    while (i < n) {
      if (text.charCodeAt(i) === 92) i += 2;
      else if (text.startsWith(mark, i)) return i + mark.length;
      else i += 1;
    }
    return n;
  };
  const { line, block, quotes, longQuotes, keys, markup, anyCase } = language;
  // Whether the next thing that isn't a space, from `from`, is the mark a key stands before. Spaces passed are never
  // read again for another key: what stands before them is one.
  const isKey = (from: number) => {
    if (!keys) return false;
    let i = from;
    while (i < n && (text.charCodeAt(i) === 32 || text.charCodeAt(i) === 9)) i += 1;
    return text[i] === keys;
  };
  let inTag = false;
  let i = 0;
  while (i < n) {
    const c = text.charCodeAt(i);
    if (c === 32 || c === NEWLINE || c === 9) {
      i += 1;
      continue;
    }
    if (block && text.startsWith(block[0], i)) {
      const end = after(block[1], i + block[0].length);
      put(i, end, COMMENT);
      i = end;
      continue;
    }
    // A `#` or a `//` inside a word (a colour, an address) starts no comment.
    if (
      line.some((mark) => text.startsWith(mark, i)) &&
      (i === 0 || !isWordPart(text.charCodeAt(i - 1)))
    ) {
      const end = lineEnd(i);
      put(i, end, COMMENT);
      i = end;
      continue;
    }
    if (markup) {
      if (!inTag && c === 60) {
        const start = i;
        i += 1;
        while (i < n && (text[i] === '/' || text[i] === '!' || text[i] === '?')) i += 1;
        while (i < n && (isWordPart(text.charCodeAt(i)) || text[i] === '-' || text[i] === ':'))
          i += 1;
        if (i > start + 1) {
          put(start, i, WORD);
          inTag = true;
        }
        continue;
      }
      if (inTag) {
        if (c === 62) {
          put(i, i + 1, WORD);
          inTag = false;
          i += 1;
          continue;
        }
        if (c === 34 || c === 39) {
          const at = text.indexOf(text[i]!, i + 1);
          const end = at < 0 ? n : at + 1;
          put(i, end, STRING);
          i = end;
          continue;
        }
        if (isWordStart(c)) {
          const start = i;
          while (i < n && (isWordPart(text.charCodeAt(i)) || text[i] === '-' || text[i] === ':'))
            i += 1;
          put(start, i, KEY);
          continue;
        }
      }
      i += 1;
      continue;
    }
    const long = longQuotes.find((mark) => text.startsWith(mark, i));
    if (long) {
      const end = longEnd(i + long.length, long);
      put(i, end, STRING);
      i = end;
      continue;
    }
    if (quotes.includes(text[i]!)) {
      const end = stringEnd(i, c);
      put(i, end, isKey(end) ? KEY : STRING);
      i = end;
      continue;
    }
    if (isDigit(c)) {
      const start = i;
      while (i < n && isNumberPart(text.charCodeAt(i))) i += 1;
      put(start, i, NUMBER);
      continue;
    }
    if (isWordStart(c)) {
      const start = i;
      // A key may hold a hyphen or a dot (`font-size`, `tool.black`); a word elsewhere ends at one.
      while (
        i < n &&
        (isWordPart(text.charCodeAt(i)) ||
          (keys !== undefined && (text[i] === '-' || text[i] === '.')))
      )
        i += 1;
      const word = text.slice(start, Math.min(i, start + 32));
      if (isKey(i)) put(start, i, KEY);
      else if (language.words.has(anyCase ? word.toLowerCase() : word)) put(start, i, WORD);
      continue;
    }
    i += 1;
  }
  return Uint32Array.from(out);
}
