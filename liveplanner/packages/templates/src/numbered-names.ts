// Numbered default names (docs/specs/007-editor/templates-by-mode.md "The project's name"): a new plan's default name
// already worn by a recent plan gets the next free number ("Sprint Board 2"), so no two read the same. Import-free, like
// legacy-untitled.ts: the editor reads it on every load. Parsed left to right, no regex over the whole name.

// The most a number can be: far past any real run of plans, and short enough to parse safely.
const NUMBER_DIGITS_MAX = 6;

const isDigit = (c: string) => c >= '0' && c <= '9';

/** A name split from its number: "Sprint Board 3" → ["Sprint Board", 3]. A name without one (or numbered 0 or 1,
 *  which nothing gives) is itself, numbered 1. */
export function nameAndNumber(name: string): [string, number] {
  const space = name.lastIndexOf(' ');
  if (space <= 0) return [name, 1];
  const tail = name.slice(space + 1);
  if (tail.length === 0 || tail.length > NUMBER_DIGITS_MAX || tail[0] === '0') return [name, 1];
  for (const c of tail) if (!isDigit(c)) return [name, 1];
  const n = Number(tail);
  return n >= 2 ? [name.slice(0, space), n] : [name, 1];
}

/** `base`, or the first of "`base` 2", "`base` 3", … no name in `taken` already is. */
export function numberedName(base: string, taken: Iterable<string>): string {
  const names = new Set(taken);
  if (!names.has(base)) return base;
  // Bounded: `names` is finite, so a free number is at most its size away.
  for (let n = 2; ; n += 1) {
    const candidate = `${base} ${n}`;
    if (!names.has(candidate)) return candidate;
  }
}
