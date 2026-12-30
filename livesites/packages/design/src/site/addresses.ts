// Where the email and web addresses sit in a run of words (render-html.ts `wordsHtml`), found by a left-to-right
// scan rather than a regular expression: the expression this replaces
// (`[^\s@]+@[^\s@]+\.[^\s@]*[^\s@.,;:!?)]|\b(?:https?:\/\/|www\.)\S*[^\s.,;:!?)]`) retried each long word from
// every character in it, so a paragraph of `!` took time in the square of its length. The spans are the ones it
// found: an email address is a part with no space or @, an @, then a part with a dot after its first character and
// ending on a letter or digit (not a sentence's `.,;:!?)`); a web address starts at a word's edge with `http://`,
// `https://` or `www.` and runs to the last such character of its word.

/** A sentence's punctuation, which never ends an address. */
const TRAILING = '.,;:!?)';
const WEB_PREFIXES = ['https://', 'http://', 'www.'] as const;

const isSpace = (c: string) => /\s/.test(c);
const isWordChar = (c: string | undefined) => c !== undefined && /\w/.test(c);
const ends = (c: string) => !TRAILING.includes(c);

/** Where an email address's host part from `from` to `to` ends: after its last character that may end one, when
 *  a dot sits between its first character and that one; else -1. */
function hostEnd(text: string, from: number, to: number): number {
  let last = to - 1;
  while (last >= from && !ends(text[last]!)) last--;
  for (let i = from + 1; i < last; i++) if (text[i] === '.') return last + 1;
  return -1;
}

/** The length of the web prefix at `at` (`https://`, `http://` or `www.`), or 0. */
function webPrefixAt(text: string, at: number): number {
  if (isWordChar(text[at - 1])) return 0;
  for (const prefix of WEB_PREFIXES) if (text.startsWith(prefix, at)) return prefix.length;
  return 0;
}

/** The addresses in the word from `start` to `end` (no space in it), added to `out`. */
function wordAddresses(text: string, start: number, end: number, out: [number, number][]): void {
  const ats: number[] = [];
  let lastEnding = -1;
  for (let i = start; i < end; i++) {
    if (text[i] === '@') ats.push(i);
    if (ends(text[i]!)) lastEnding = i;
  }
  let pos = start;
  let next = 0;
  let web = start;
  for (;;) {
    // The first @ from `pos` with a name before it and a host after it.
    let email: [number, number] | null = null;
    for (; next < ats.length; next++) {
      const at = ats[next]!;
      const from = Math.max(next === 0 ? start : ats[next - 1]! + 1, pos);
      if (at <= from) continue;
      const host = hostEnd(text, at + 1, next + 1 < ats.length ? ats[next + 1]! : end);
      if (host > 0) {
        email = [from, host];
        break;
      }
    }
    // A web address that starts first wins; on the same character the email address does.
    const limit = email ? email[0] : end;
    for (web = Math.max(web, pos); web < limit; web++) {
      const prefix = webPrefixAt(text, web);
      if (prefix && lastEnding >= web + prefix) {
        // It runs to the word's last ending character: nothing after it can start another address.
        out.push([web, lastEnding + 1]);
        return;
      }
    }
    if (!email) return;
    out.push(email);
    pos = email[1];
    next++;
  }
}

/** Each email or web address in `text`, as `[start, end)` spans in order. */
export function addressSpans(text: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0;
  while (i < text.length) {
    if (isSpace(text[i]!)) {
      i++;
      continue;
    }
    let end = i;
    while (end < text.length && !isSpace(text[end]!)) end++;
    wordAddresses(text, i, end, out);
    i = end;
  }
  return out;
}
