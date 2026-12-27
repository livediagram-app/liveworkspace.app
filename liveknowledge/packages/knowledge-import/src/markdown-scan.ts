// One pass over a page's Markdown that hands every link, picture and `[[Title]]` to a visitor and writes back what it
// answers (docs/specs/020-import-export/blueprints/knowledgebase-import.md "The Markdown scan"). Code is left as
// written: fenced blocks and code spans are skipped. Every search for a closing mark is remembered for the line it
// ran on, so a line of unclosed brackets is read once, not once per bracket.

export type MarkdownToken =
  | { kind: 'link'; text: string; target: string }
  /** `link`: the address of the link the picture is the whole words of (`[![alt](picture)](address)`). */
  | { kind: 'picture'; alt: string; target: string; link?: string }
  | { kind: 'title-link'; target: string; label: string | null };

/** What to write in the token's place, or null to keep it as written. */
type MarkdownVisitor = (token: MarkdownToken) => string | null;

// A backtick fence's info string holds no backtick (CommonMark): `` ```a``b``` `` opens a paragraph with inline code.
// Indented however far, as the article reader takes one (`fenceOpening`): under a list item it is stepped in.
const FENCE = /^\s*(`{3,}(?!`)(?!.*`)|~{3,})/;

/** `mark`'s next position at or after `from`, searched at most once per stretch of the line. */
function finder(line: string, mark: string): (from: number) => number {
  let found = -2;
  return (from) => {
    if (found === -1 || found >= from) return found;
    found = line.indexOf(mark, from);
    return found;
  };
}

/** A link's address without its angle brackets or its quoted title. */
function targetOf(inner: string): string {
  const trimmed = inner.trim();
  const angled = /^<([^>]*)>/.exec(trimmed);
  if (angled) return angled[1]!;
  return trimmed.replace(/\s+(?:"[^"]*"|'[^']*')$/, '');
}

/** Where the address opened at `open` (a `(`) closes: parentheses may nest one deep inside it. -1 when it does not. */
function closeOfTarget(line: string, open: number): number {
  let nested = false;
  for (let at = open + 1; at < line.length; at++) {
    const char = line[at];
    if (char === '(') {
      if (nested) return -1;
      nested = true;
    } else if (char === ')') {
      if (!nested) return at;
      nested = false;
    }
  }
  return -1;
}

/** Whether the character at `at` is escaped: an odd number of backslashes before it. */
function escaped(line: string, at: number): boolean {
  let n = 0;
  while (at - n - 1 >= 0 && line[at - n - 1] === '\\') n++;
  return n % 2 === 1;
}

function scanLine(line: string, visit: MarkdownVisitor): string {
  const nextBracket = finder(line, ']');
  // The next `]` that closes link words: an escaped one is a word (an export writes a title's brackets so,
  // `[Q3 \[draft\]](q3.md)`). Remembered as `finder` is, so a line of brackets is still read once.
  let closeFound = -2;
  const nextClose = (from: number): number => {
    if (closeFound === -1 || closeFound >= from) return closeFound;
    let at = nextBracket(from);
    while (at !== -1 && escaped(line, at)) at = nextBracket(at + 1);
    closeFound = at;
    return at;
  };
  const nextTitleEnd = finder(line, ']]');
  const nextParen = finder(line, ')');
  const tickFinders = new Map<number, (from: number) => number>();
  let out = '';
  let at = 0;
  // Writes the visitor's answer for the token that spans [start, end), or the text as written.
  const emit = (start: number, end: number, token: MarkdownToken): number => {
    out += visit(token) ?? line.slice(start, end);
    return end;
  };
  // The words and the address opened at `open` (a `[`), and where they end; null when it opens none.
  const addressedAt = (open: number): { text: string; target: string; end: number } | null => {
    const close = nextClose(open + 1);
    const text = close === -1 ? '[' : line.slice(open + 1, close);
    if (text.replace(/\\[\s\S]/g, '').includes('[') || line[close + 1] !== '(') return null;
    if (nextParen(close + 2) === -1) return null;
    const target = targetAt(close + 1);
    return target && { text, ...target };
  };
  // The address opened at `open` (a `(`). Never through `nextParen`, which only looks on from where it last was.
  const targetAt = (open: number): { target: string; end: number } | null => {
    const end = closeOfTarget(line, open);
    return end === -1 ? null : { target: targetOf(line.slice(open + 1, end)), end: end + 1 };
  };
  while (at < line.length) {
    const char = line[at]!;
    if (char === '\\') {
      out += line.slice(at, at + 2);
      at += 2;
      continue;
    }
    if (char === '`') {
      let run = 1;
      while (line[at + run] === '`') run++;
      const ticks = '`'.repeat(run);
      let find = tickFinders.get(run);
      if (!find) tickFinders.set(run, (find = finder(line, ticks)));
      const close = find(at + run);
      const end = close === -1 ? at + run : close + run;
      out += line.slice(at, end);
      at = end;
      continue;
    }
    const picture = char === '!' && line[at + 1] === '[';
    const open = picture ? at + 1 : at;
    if (line[open] !== '[') {
      out += char;
      at++;
      continue;
    }
    if (line[open + 1] === '[') {
      const end = nextTitleEnd(open + 2);
      const inner = end === -1 ? '' : line.slice(open + 2, end);
      if (inner.trim() !== '' && !/[[\]]/.test(inner)) {
        const bar = inner.indexOf('|');
        // In a table the bar is written escaped (`[[Deploys\|the guide]]`): its backslash is no part of the name.
        const target = (bar === -1 ? inner : inner.slice(0, bar).replace(/\\$/, '')).trim();
        at = emit(
          at,
          end + 2,
          picture
            ? { kind: 'picture', alt: '', target }
            : {
                kind: 'title-link',
                target,
                label: bar === -1 ? null : inner.slice(bar + 1).trim(),
              },
        );
        continue;
      }
    }
    // A picture that is a link's whole words: one token, with the address it links to.
    if (!picture && line.startsWith('![', open + 1)) {
      const inner = addressedAt(open + 2);
      const outer = inner && line.startsWith('](', inner.end) ? targetAt(inner.end + 1) : null;
      if (inner && outer) {
        const { text: alt, target } = inner;
        at = emit(at, outer.end, { kind: 'picture', alt, target, link: outer.target });
        continue;
      }
    }
    const found = addressedAt(open);
    if (found) {
      const { text, target, end } = found;
      at = emit(
        at,
        end,
        picture ? { kind: 'picture', alt: text, target } : { kind: 'link', text, target },
      );
      continue;
    }
    out += line.slice(at, open + 1);
    at = open + 1;
  }
  return out;
}

/** `source` with every link, picture and `[[Title]]` outside code passed through `visit`. */
export function rewriteMarkdown(source: string, visit: MarkdownVisitor): string {
  const lines = source.split('\n');
  for (const [index, line] of proseLines(lines)) lines[index] = scanLine(line, visit);
  return lines.join('\n');
}

/** The lines of `source` that are not inside a fenced code block, each with its index. */
export function* proseLines(source: string[]): Generator<[index: number, line: string]> {
  let fence: string | null = null;
  for (let i = 0; i < source.length; i++) {
    const mark = FENCE.exec(source[i]!)?.[1];
    if (fence !== null) {
      // A fence closes on its own character, at least as long as it opened.
      if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
    } else if (mark) {
      fence = mark;
    } else {
      yield [i, source[i]!];
    }
  }
}
