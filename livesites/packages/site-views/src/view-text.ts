// The site view's lines with their texts apart (docs/specs/024-agents/site-for-agents.md "The site view", Budget): each
// text knows how long it may be, so a view prints every word when they fit, shortens the longest first when they don't,
// and always says how many it shortened. Pure.
import { estimateTokens } from './budget';

/** A text in a line: its words, or a picture's address, and the most of it to print. */
type Text = {
  text: string;
  max: number;
  quoted: boolean;
  /** An address is of use only whole: never shortened in a section's own view. */
  address: boolean;
};
export type Line = (string | Text)[];

const EVERY = Number.POSITIVE_INFINITY;
/** The shortest a budget cuts a text to before it drops lines. */
const SHORTEST = 60;
/** A picture kept in the site itself is its data, no address to copy. */
const DATA_SHOWN = 24;
const isData = (s: string) => s.startsWith('data:');

/** Words in quotes, all of them unless `max` is given. */
export const words = (text: string, max: number = EVERY): Text => ({
  text,
  max,
  quoted: true,
  address: false,
});
/** Words as they are, with no quotes. */
export const plain = (text: string, max: number = EVERY): Text => ({
  text,
  max,
  quoted: false,
  address: false,
});
export const address = (text: string): Text => ({
  text: isData(text)
    ? `${text.slice(0, DATA_SHOWN)}… (picture data, ${text.length} characters)`
    : text,
  max: EVERY,
  quoted: false,
  address: true,
});

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

function printed(t: Text, cap: number): { text: string; cut: boolean } {
  const max = Math.min(t.max, cap);
  // Whole words keep their line breaks (written \n), so they can be copied; a shortened or unquoted one is one line.
  const own = t.quoted && t.text.length <= max ? t.text : oneLine(t.text);
  const cut = own.length > max;
  const text = cut ? `${own.slice(0, max - 1)}…` : own;
  return { text: t.quoted ? JSON.stringify(text) : text, cut };
}

export type Printed = { lines: string[]; shortened: number };

/** The lines with no text longer than `cap`; `whole` leaves addresses out of the cap. */
export function print(lines: readonly Line[], cap: number = EVERY, whole = false): Printed {
  let shortened = 0;
  const out = lines.map((line) =>
    line
      .map((piece) => {
        if (typeof piece === 'string') return piece;
        const { text, cut } = printed(piece, whole && piece.address ? EVERY : cap);
        if (cut) shortened++;
        return text;
      })
      .join(''),
  );
  return { lines: out, shortened };
}

export const tokensOf = (lines: readonly string[]) =>
  estimateTokens(lines.reduce((n, l) => n + l.length + 1, -1));

/** The lines with the longest texts shortened just enough to fit `budget`, never below SHORTEST characters. */
export function shorten(lines: readonly Line[], budget: number, whole: boolean): Printed {
  let low = SHORTEST;
  let high = lines.reduce(
    (n, l) => l.reduce((m, p) => (typeof p === 'string' ? m : Math.max(m, p.text.length)), n),
    SHORTEST,
  );
  let best = print(lines, low, whole);
  while (low < high) {
    const cap = Math.ceil((low + high) / 2);
    const tried = print(lines, cap, whole);
    if (tokensOf(tried.lines) <= budget) {
      low = cap;
      best = tried;
    } else high = cap - 1;
  }
  return best;
}

/** Whole lines in order while they fit `budget` with a closing line, which `more` words from how many are left. */
export function keepLines(
  lines: readonly string[],
  budget: number,
  more: (left: number) => string,
): string[] {
  if (tokensOf(lines) <= budget) return [...lines];
  const room = budget - estimateTokens(more(lines.length)) - 1;
  const out: string[] = [];
  let used = 0;
  for (const line of lines) {
    const cost = estimateTokens(line.length + 1);
    if (used + cost > room && out.length) break;
    out.push(line);
    used += cost;
  }
  return [...out, more(lines.length - out.length)];
}
