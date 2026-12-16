// One line's inline Markdown read left to right into runs (livedocuments/docs/specs/024-agents/pages-for-agents.md
// "write_article", liveknowledge/docs/specs/030-knowledgebase/links-and-embeds.md "Page links"): bold, italic, both,
// strikethrough, inline code and links. A tokenizer, not a regex with nested repeats: one held under bold every span
// of inline code or page link it met, so bold holding code came back split (`**Worktree** **`x`****:**`), and a
// regex of nested repeats is polynomial on a long unclosed input (CodeQL's ReDoS).
//
// The text comes with its backslash escapes held as private-use characters (article-markdown's holdEscapes), so an
// escaped mark never opens or closes one. First the atoms are found, each a stretch no mark crosses or reads inside:
// inline code (CommonMark's backtick runs), a link (`[text](address "title")`, its text read again inside it) and a
// page link (`[[Title]]`, read as its words for the caller to resolve). Then marks are read around them: a `*` or `_`
// run opens a mark when the character after it is no space (an `_` only after no letter, digit or `_`, as CommonMark
// keeps `snake_case_name` as written), and closes one when the character before it is no space (an `_` only before no
// letter, digit or `_`). Bold may hold an italic of its own character and italic a bold; `***` opens both, the first
// run after it that closes saying which is outer. Every scan is linear: a closer's search that fails remembers each
// run it reached and what it had open there, so the next search of its kind to reach one the same way stops.
import { type ArticleRun } from './article-flow';

/** The most characters between `[[` and `]]` read as a page link: as long as a tab's name may be. */
const PAGE_LINK_TITLE_MAX = 200;

type Marks = Omit<ArticleRun, 'text'>;

/** How the reader takes what only the caller knows: inline code's text, and a link's address (null when unsafe). */
export type InlineReading = {
  code: (raw: string) => string;
  href: (raw: string) => string | null;
};

type Atom =
  | { kind: 'code'; end: number; from: number; to: number }
  | { kind: 'link'; end: number; from: number; to: number; href: string }
  | { kind: 'page'; end: number };

const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c);
const WORD = /[\p{L}\p{N}_]/u;
const isWord = (c: string | undefined) => c !== undefined && WORD.test(c);

/** Where a run of exactly `run` backticks starts at or after `from`, or -1. */
function closingTicks(text: string, from: number, run: number): number {
  for (let at = text.indexOf('`', from); at >= 0; at = text.indexOf('`', at)) {
    let end = at;
    while (text[end] === '`') end++;
    if (end - at === run) return at;
    at = end;
  }
  return -1;
}

/** Inline code's spans, by where each starts: a backtick run closed by the next run as long. Linear: a run length
 *  whose closer was missed is never looked for again (CommonMark's own trick). */
function codeAtoms(text: string, atoms: Map<number, Atom>): void {
  const missed = new Set<number>();
  for (let i = text.indexOf('`'); i >= 0;) {
    let end = i;
    while (text[end] === '`') end++;
    const run = end - i;
    const close = missed.has(run) ? -1 : closingTicks(text, end, run);
    if (close < 0) {
      missed.add(run);
      i = text.indexOf('`', end);
      continue;
    }
    atoms.set(i, { kind: 'code', end: close + run, from: end, to: close });
    i = text.indexOf('`', close + run);
  }
}

/** The end of a link's address and title from `at` (just past its `(`), at its closing `)`, or -1. The address holds
 *  no space and parentheses only balanced one deep (`…/Mercury_(planet)`); a title after it is dropped. Each scan
 *  stops at the first `(` it cannot balance, so the scans of many links never overlap far. */
function addressEnd(text: string, at: number): { href: number; end: number } | null {
  let i = at;
  while (i < text.length) {
    const c = text[i]!;
    if (c === ')') return i > at ? { href: i, end: i + 1 } : null;
    if (c === '(') {
      let g = i + 1;
      while (g < text.length && text[g] !== '(' && text[g] !== ')' && !isSpace(text[g])) g++;
      if (text[g] !== ')') return null;
      i = g + 1;
      continue;
    }
    if (isSpace(c)) break;
    i++;
  }
  if (i === at || i >= text.length) return null;
  const href = i;
  while (i < text.length && isSpace(text[i])) i++;
  const quote = text[i];
  if (quote === ')') return { href, end: i + 1 };
  if (quote !== '"' && quote !== "'") return null;
  for (let q = i + 1; q < text.length; q++) {
    if (text[q] === '\n') return null;
    if (text[q] === quote) return text[q + 1] === ')' ? { href, end: q + 2 } : null;
  }
  return null;
}

/** Links and page links, by where each starts, never inside code. A link's text holds no bracket, so each `[` scans
 *  only to the next bracket. */
function linkAtoms(text: string, atoms: Map<number, Atom>, reading: InlineReading): void {
  for (let i = 0; i < text.length; i++) {
    const code = atoms.get(i);
    if (code) {
      i = code.end - 1;
      continue;
    }
    if (text[i] !== '[') continue;
    if (text[i + 1] === '[') {
      let j = i + 2;
      while (j < text.length && j - i - 2 <= PAGE_LINK_TITLE_MAX && !'[]\n'.includes(text[j]!)) j++;
      if (j > i + 2 && text[j] === ']' && text[j + 1] === ']') {
        atoms.set(i, { kind: 'page', end: j + 2 });
        i = j + 1;
      }
      continue;
    }
    let k = i + 1;
    while (k < text.length && text[k] !== '[' && text[k] !== ']') {
      const inner = atoms.get(k);
      k = inner ? inner.end : k + 1;
    }
    if (k === i + 1 || text[k] !== ']' || text[k + 1] !== '(') continue;
    const address = addressEnd(text, k + 2);
    if (!address) continue;
    const href = reading.href(text.slice(k + 2, address.href));
    atoms.set(i, {
      kind: 'link',
      end: address.end,
      from: i + 1,
      to: k,
      // An unsafe address keeps the link's words and drops the link.
      href: href ?? '',
    });
    i = address.end - 1;
  }
}

/** Reads `text` (escapes held) as runs carrying `base`'s marks. */
export function readInlineRuns(text: string, base: Marks, reading: InlineReading): ArticleRun[] {
  const atoms = new Map<number, Atom>();
  codeAtoms(text, atoms);
  linkAtoms(text, atoms, reading);
  const out: ArticleRun[] = [];
  new InlineRange(text, atoms, reading, out).read(0, text.length, base);
  return out;
}

class InlineRange {
  private readonly text: string;
  private readonly atoms: ReadonlyMap<number, Atom>;
  private readonly reading: InlineReading;
  private readonly out: ArticleRun[];

  constructor(
    text: string,
    atoms: ReadonlyMap<number, Atom>,
    reading: InlineReading,
    out: ArticleRun[],
  ) {
    this.text = text;
    this.atoms = atoms;
    this.reading = reading;
    this.out = out;
  }

  /** The run of `c` starting at `p`, up to `to`: its end. */
  private runEnd(p: number, to: number): number {
    const c = this.text[p];
    let e = p;
    while (e < to && this.text[e] === c) e++;
    return e;
  }

  /** The atom starting at `p` that ends by `to`. */
  private atomAt(p: number, to: number): Atom | undefined {
    const atom = this.atoms.get(p);
    return atom && atom.end <= to ? atom : undefined;
  }

  read(from: number, to: number, base: Marks): void {
    const { text, out } = this;
    // Where a failed search for a closer of a kind arrived at a run, and what it had open inside then: the next search
    // of that kind to arrive there so stops there too.
    const failed = new Map<string, Set<number>>();
    let p = from;
    let textFrom = from;
    const flush = (end: number) => {
      if (end > textFrom) out.push({ ...base, text: text.slice(textFrom, end) });
    };
    while (p < to) {
      const atom = this.atomAt(p, to);
      if (atom?.kind === 'code') {
        flush(p);
        out.push({ ...base, text: this.reading.code(text.slice(atom.from, atom.to)), code: true });
        p = textFrom = atom.end;
        continue;
      }
      if (atom?.kind === 'link') {
        flush(p);
        this.read(atom.from, atom.to, atom.href ? { ...base, href: atom.href } : base);
        p = textFrom = atom.end;
        continue;
      }
      if (atom) {
        p = atom.end;
        continue;
      }
      const c = text[p]!;
      if (c === '*' || c === '_' || c === '~') {
        const mark = c === '~' ? this.strikeAt(p, to) : this.emphasisAt(p, from, to, failed);
        if (mark) {
          flush(p);
          this.read(mark.from, mark.to, { ...base, ...mark.marks });
          p = textFrom = mark.end;
          continue;
        }
        // A run too long to mean anything is text whole; otherwise its next character may open a mark.
        const e = this.runEnd(p, to);
        p = e - p >= 4 ? e : p + 1;
        continue;
      }
      p++;
    }
    flush(to);
  }

  /** `~~text~~`, its text holding no `~`. */
  private strikeAt(p: number, to: number) {
    const { text } = this;
    if (this.runEnd(p, to) - p !== 2 || isSpace(text[p + 2])) return null;
    let q = p + 2;
    while (q < to && text[q] !== '~') {
      const atom = this.atomAt(q, to);
      q = atom ? atom.end : q + 1;
    }
    if (q >= to || q === p + 2 || text[q + 1] !== '~' || q + 2 > to || isSpace(text[q - 1]))
      return null;
    return { from: p + 2, to: q, end: q + 2, marks: { s: true as const } };
  }

  /** Whether the `_` run [p, e) may open (`open`) or close a mark: not inside a word. */
  private underscoreMay(p: number, e: number, open: boolean): boolean {
    return open ? !isWord(this.text[p - 1]) : !isWord(this.text[e]);
  }

  /** Bold, italic or both opening at `p` (its run starting no earlier than `from`). */
  private emphasisAt(p: number, from: number, to: number, failed: Map<string, Set<number>>) {
    const { text } = this;
    const c = text[p]!;
    const e = this.runEnd(p, to);
    const length = e - p;
    if (length > 3 || e >= to || isSpace(text[e])) return null;
    // An `_` opens only after no word character: the run's own start decides.
    let start = p;
    while (start > from && text[start - 1] === c) start--;
    if (c === '_' && !this.underscoreMay(start, e, true)) return null;
    let width = length;
    if (length === 3) {
      // Which closes first says which is outer: a run of three both, of two the bold (italic outer), of one the
      // italic (bold outer).
      const next = this.nextRun(c, e, to);
      if (next < 0) return null;
      const closing = this.runEnd(next, to) - next;
      if (closing >= 3) {
        if (
          isSpace(text[next - 1]) ||
          (c === '_' && !this.underscoreMay(next, this.runEnd(next, to), false))
        )
          return null;
        return {
          from: p + 3,
          to: next,
          end: next + 3,
          marks: { b: true as const, i: true as const },
        };
      }
      width = closing === 2 ? 1 : 2;
    }
    const close = this.closerOf(c, width as 1 | 2, p + width, to, failed);
    if (close < 0 || close === p + width) return null;
    const marks = width === 2 ? { b: true as const } : { i: true as const };
    return { from: p + width, to: close, end: close + width, marks };
  }

  /** The start of the next run of `c` at or after `from`, outside atoms, or -1. */
  private nextRun(c: string, from: number, to: number): number {
    const { text } = this;
    for (let q = from; q < to;) {
      const atom = this.atomAt(q, to);
      if (atom) q = atom.end;
      else if (text[q] === c) return q;
      else q++;
    }
    return -1;
  }

  /**
   * Where the closer of a mark `width` wide (1 italic, 2 bold) of `c` starts, scanning from `from`, or -1. Inside, a
   * run may open the other mark (a single `c` in bold, a double in italic) and a later run close it; a run that both
   * closes what is open and goes on is read as far as it closes, its rest read again.
   */
  private closerOf(
    c: string,
    width: 1 | 2,
    from: number,
    to: number,
    failed: Map<string, Set<number>>,
  ): number {
    const { text } = this;
    const key = `${c}${width}`;
    const dead = failed.get(key);
    const arrived: number[] = [];
    let nested = 0;
    for (let q = this.nextRun(c, from, to); q >= 0;) {
      const e = this.runEnd(q, to);
      const whole = q === 0 || text[q - 1] !== c;
      // A run reached with the same mark open inside as a failed search reached it ends the same way.
      if (whole) {
        const state = q * 4 + nested;
        if (dead?.has(state)) break;
        arrived.push(state);
      }
      const opens = !isSpace(text[e]) && (c !== '_' || this.underscoreMay(q, e, true));
      const closes = !isSpace(text[q - 1]) && (c !== '_' || this.underscoreMay(q, e, false));
      let k = q;
      let left = e - q;
      while (left > 0) {
        if (nested) {
          if (!closes) break;
          if (left < nested) return k;
          k += nested;
          left -= nested;
          nested = 0;
          continue;
        }
        if (width === 1 && left === 2) {
          if (!opens) break;
          nested = 2;
          break;
        }
        if (left >= width) {
          if (!closes) break;
          return k;
        }
        // Bold, one left: an italic inside it opens.
        if (!opens) break;
        nested = 1;
        break;
      }
      q = this.nextRun(c, e, to);
    }
    let set = dead;
    if (!set) failed.set(key, (set = new Set()));
    for (const at of arrived) set.add(at);
    return -1;
  }
}
