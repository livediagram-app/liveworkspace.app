// Find, for a PDF's pages and for text alike (liveworkspace/docs/specs/006-media/file-viewer.md "Find"): case is ignored,
// and any run of spaces and line ends is one space. Text is folded once, keeping where each character came from, so a
// match is given back in the file's own places. Each step reads left to right once.

/** Text ready to be searched: `text` folded, and for each of its characters the part it came from and its place there. */
export type Folded = { text: string; part: Uint32Array; at: Uint32Array };

/** A match, in the folded text's own places. */
export type Match = { start: number; end: number };

/** Matches kept. */
export const MATCHES_MAX = 10_000;

const isSpace = (code: number) => code === 32 || (code >= 9 && code <= 13) || code === 0xa0;

/** Folds `parts` into one text. `breaks`: the parts a line ends after, where a space is understood. */
export function foldParts(parts: readonly string[], breaks?: (part: number) => boolean): Folded {
  let length = 0;
  for (const part of parts) length += part.length + 1;
  const part = new Uint32Array(length);
  const at = new Uint32Array(length);
  const out: string[] = [];
  let n = 0;
  let space = true;
  const put = (char: string, p: number, i: number) => {
    part[n] = p;
    at[n] = i;
    out.push(char);
    n += 1;
  };
  for (let p = 0; p < parts.length; p++) {
    const text = parts[p]!;
    for (let i = 0; i < text.length; i++) {
      if (isSpace(text.charCodeAt(i))) {
        if (!space) put(' ', p, i);
        space = true;
        continue;
      }
      const char = text[i]!;
      const low = char.toLowerCase();
      // One that grows as it is made small (İ) stays as it is: every character keeps its own place.
      put(low.length === 1 ? low : char, p, i);
      space = false;
    }
    if (breaks?.(p) && !space) {
      put(' ', p, Math.max(0, text.length - 1));
      space = true;
    }
  }
  return { text: out.join(''), part: part.subarray(0, n), at: at.subarray(0, n) };
}

/** What is typed, folded as the text is. */
export const foldQuery = (query: string): string => foldParts([query]).text.trimEnd();

/** Every match of a folded `query`, in order, none over another, up to `max`. */
export function findAll(folded: Folded, query: string, max = MATCHES_MAX): Match[] {
  const found: Match[] = [];
  if (!query) return found;
  for (
    let i = folded.text.indexOf(query);
    i >= 0 && found.length < max;
    i = folded.text.indexOf(query, i + query.length)
  )
    found.push({ start: i, end: i + query.length });
  return found;
}

/** A stretch of one part that a match covers. */
export type Mark = { part: number; from: number; to: number; match: number };

/** Each match as the stretches of the parts it covers, in the order they stand. `first` numbers the first match. */
export function marksOf(folded: Folded, matches: readonly Match[], first = 0): Mark[] {
  const marks: Mark[] = [];
  for (const [m, { start, end }] of matches.entries()) {
    let open: Mark | null = null;
    for (let i = start; i < end; i++) {
      const part = folded.part[i]!;
      const at = folded.at[i]!;
      if (open && open.part === part) open.to = at + 1;
      else {
        open = { part, from: at, to: at + 1, match: first + m };
        marks.push(open);
      }
    }
  }
  return marks;
}

/** "1 of 3", "3 so far", "No matches". `at` is the current match, or -1 for none yet. */
export function countWords(total: number, at: number, searching: boolean): string {
  const all = total >= MATCHES_MAX ? `${MATCHES_MAX.toLocaleString('en')}+` : String(total);
  if (total === 0) return searching ? 'Searching' : 'No matches';
  return at < 0 ? `${all} so far` : `${at + 1} of ${all}`;
}
