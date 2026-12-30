// The web addresses in text someone wrote, for drawing them as links
// (liveworkspace/docs/specs/022-interface-design/linked-text.md): every app's comments, the Inbox's and a form's
// words. Read left to right, one character at a time, never by a regex that could backtrack, and never HTML: what
// comes back is text, some of it with an address. The words are other people's, so an address is one only once `URL`
// reads it as http or https, with no user name or password in front of its host.

/** A run of the text as it is shown; with `href`, a link to it. */
export type LinkedTextPart = { text: string; href?: string };

/** The longest address that becomes a link; a longer one stays text. Safe range 500 to 8,000. */
export const WEB_ADDRESS_MAX = 2_048;

// What ends an address besides a space: quotes and angle brackets around it, and a code mark.
const ENDS = new Set([...'<>"`'].map((c) => c.charCodeAt(0)));
// Punctuation that belongs to the sentence when it is an address's last character, not to the address. An opening
// bracket is here too: nothing in the address closes it.
const TRAILING = new Set([...".,;:!?'*_~|([…‘’“”«»、。，；：！？（）【】「」『』"]);
const CUT = '…';

const PAREN_OPEN = 40;
const PAREN_CLOSE = 41;
const SQUARE_OPEN = 91;
const SQUARE_CLOSE = 93;
const NEWLINE = 10;

// A character nobody sees, or one that reorders those around it: it would show an address other than the one opened.
const hidden = (c: number): boolean =>
  c < 32 ||
  (c >= 0x7f && c < 0xa0) ||
  (c >= 0x200b && c <= 0x200f) ||
  (c >= 0x2028 && c <= 0x202e) ||
  (c >= 0x2060 && c <= 0x206f) ||
  c === 0xfeff;

const space = (c: number): boolean =>
  c === 32 ||
  c === 0xa0 ||
  c === 0x1680 ||
  (c >= 0x2000 && c <= 0x200a) ||
  c === 0x202f ||
  c === 0x205f ||
  c === 0x3000;

const wordCharacter = (c: number): boolean =>
  (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95;

// Which kind of address starts at `at`, by its first characters: a scheme, or a bare `www.`.
function startsAddress(text: string, at: number): 'scheme' | 'www' | null {
  const c = text.charCodeAt(at) | 32;
  if (c !== 104 && c !== 119) return null;
  const head = text.slice(at, at + 8).toLowerCase();
  if (head === 'https://' || head.startsWith('http://')) return 'scheme';
  return head.startsWith('www.') ? 'www' : null;
}

/** The address a written one opens, or null when it is not a safe web address: http or https only (a bare `www.` one
 *  is https), a host, no user name or password (`https://bank.com@elsewhere.com` opens elsewhere.com). */
export function webAddress(written: string): string | null {
  const kind = startsAddress(written, 0);
  if (!kind || written.length > WEB_ADDRESS_MAX) return null;
  let url: URL;
  try {
    url = new URL(kind === 'www' ? `https://${written}` : written);
  } catch {
    return null;
  }
  const web = url.protocol === 'https:' || url.protocol === 'http:';
  if (!web || !url.hostname || url.username || url.password) return null;
  // `www.` and one word more is not a site's name.
  if (kind === 'www' && url.hostname.split('.').filter(Boolean).length < 3) return null;
  return url.href;
}

// Where the address starting at `from` stops: at a space, a hidden character, a quote, or a closing bracket it did
// not open. At most `limit` characters on.
function addressEnd(text: string, from: number, limit = text.length): number {
  const last = Math.min(text.length, from + limit);
  let parens = 0;
  let squares = 0;
  let at = from;
  for (; at < last; at++) {
    const c = text.charCodeAt(at);
    if (space(c) || hidden(c) || ENDS.has(c)) break;
    if (c === PAREN_OPEN) parens++;
    else if (c === SQUARE_OPEN) squares++;
    else if (c === PAREN_CLOSE && --parens < 0) break;
    else if (c === SQUARE_CLOSE && --squares < 0) break;
  }
  return at;
}

const site = (href: string): string => new URL(href).host.replace(/^www\./, '');

// Whether a Markdown link's words name another site than the one it opens: `[https://bank.com](https://other.com)`.
function misleads(label: string, href: string): boolean {
  const lower = label.toLowerCase();
  if (!lower.includes('://') && !lower.startsWith('www.')) return false;
  const named = webAddress(label);
  return !named || site(named) !== site(href);
}

// The Markdown link whose `[` is at `at`: its words, its address, and where it ends. Null when it is not one, or its
// address is not a safe one, and then it is text like any other. The words hold no `[` and stay on one line, so each
// `[` is read no further than the next.
function markdownLink(
  text: string,
  at: number,
): { text: string; href: string; end: number } | null {
  let close = at + 1;
  for (; ; close++) {
    if (close >= text.length) return null;
    const c = text.charCodeAt(close);
    if (c === SQUARE_CLOSE) break;
    if (c === SQUARE_OPEN || c === NEWLINE || hidden(c)) return null;
  }
  const label = text.slice(at + 1, close).trim();
  if (!label || text.charCodeAt(close + 1) !== PAREN_OPEN) return null;
  const from = close + 2;
  if (!startsAddress(text, from)) return null;
  const end = addressEnd(text, from, WEB_ADDRESS_MAX + 1);
  if (text.charCodeAt(end) !== PAREN_CLOSE) return null;
  const href = webAddress(text.slice(from, end));
  return href && !misleads(label, href) ? { text: label, href, end: end + 1 } : null;
}

/** The text split into what is shown as written and its links: web addresses, and Markdown's `[words](address)`.
 *  Joined, the parts are the text, but for a Markdown link's brackets and address. */
export function linkedTextParts(text: string): LinkedTextPart[] {
  const parts: LinkedTextPart[] = [];
  let from = 0;
  const link = (start: number, end: number, shown: string, href: string) => {
    if (start > from) parts.push({ text: text.slice(from, start) });
    parts.push({ text: shown, href });
    from = end;
  };
  let at = 0;
  while (at < text.length) {
    if (text.charCodeAt(at) === SQUARE_OPEN) {
      const found = markdownLink(text, at);
      if (found) link(at, found.end, found.text, found.href);
      at = found ? found.end : at + 1;
      continue;
    }
    const kind = startsAddress(text, at);
    const before = at > 0 ? text[at - 1]! : ' ';
    // Not from the middle of a word, nor a bare `www.` inside another address, an email or a path.
    if (
      !kind ||
      wordCharacter(before.charCodeAt(0)) ||
      (kind === 'www' && '@/.:-'.includes(before))
    ) {
      at++;
      continue;
    }
    const stop = addressEnd(text, at);
    let end = stop;
    while (end > at && TRAILING.has(text[end - 1]!)) end--;
    // An address a preview cut short ("https://example.com/lo…") would open somewhere else.
    const href = text[end] === CUT && end < stop ? null : webAddress(text.slice(at, end));
    if (href) link(at, end, text.slice(at, end), href);
    // Read once either way: what follows the address is its punctuation, or it is not an address at all.
    at = Math.max(stop, at + 1);
  }
  if (from < text.length || parts.length === 0) parts.push({ text: text.slice(from) });
  return parts;
}
