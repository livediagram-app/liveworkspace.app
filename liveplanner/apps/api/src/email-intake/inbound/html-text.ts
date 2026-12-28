// An HTML-only message as plain text (liveworkspace/docs/specs/003-accounts/inbound-email.md "The reader"): one pass,
// tags dropped, block ends as line breaks, script and style content dropped, entities decoded. Never markup out: the
// result is text, and whoever shows it shows it as text.

const BLOCKS = new Set([
  'br',
  'p',
  'div',
  'li',
  'tr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'pre',
  'table',
  'ul',
  'ol',
  'hr',
]);
const SKIPPED = new Set(['script', 'style', 'head', 'title']);

// The Latin-1 letters and signs by name, in code order from U+00A1 (a no-break space, U+00A0, is NAMED's).
const LATIN1 =
  'iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest ' +
  'Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig ' +
  'agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml';

const NAMED: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    LATIN1.split(' ').map((name, i) => [name, String.fromCharCode(0xa1 + i)] as const),
  ),
  euro: '€',
  bull: '•',
  trade: '™',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
};

// The longest entity read: past this an `&` is plain text.
const ENTITY_MAX = 10;
const SEMICOLON = 59;

function entityAt(html: string, at: number): { text: string; end: number } | null {
  // A bounded look ahead, so a run of `&` with no `;` stays linear.
  const last = Math.min(at + ENTITY_MAX, html.length - 1);
  let semi = at + 1;
  while (semi <= last && html.charCodeAt(semi) !== SEMICOLON) semi++;
  if (semi > last) return null;
  const name = html.slice(at + 1, semi);
  if (name.startsWith('#')) {
    const hex = name[1] === 'x' || name[1] === 'X';
    const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
    if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return null;
    // 128 to 159 are read as Windows-1252, as browsers read them (`&#146;` is ’).
    const text =
      code >= 128 && code <= 159
        ? new TextDecoder('windows-1252').decode(Uint8Array.of(code))
        : String.fromCodePoint(code);
    return { text, end: semi + 1 };
  }
  const known = [name, name.toLowerCase()].find((n) => Object.hasOwn(NAMED, n));
  return known === undefined ? null : { text: NAMED[known]!, end: semi + 1 };
}

// The tag's name, lower-cased (without a leading `/`), from the text after `<`.
function tagName(tag: string): string {
  let i = tag[0] === '/' ? 1 : 0;
  let name = '';
  while (i < tag.length) {
    const c = tag.charCodeAt(i);
    const letter = (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57);
    if (!letter) break;
    name += tag[i];
    i++;
  }
  return name.toLowerCase();
}

/** The HTML's text: one pass, linear in its length. */
export function htmlToText(html: string): string {
  // ASCII alone: `İ` lower-cases to two characters, which would move every index after it.
  const lower = html.replace(/[A-Z]/g, (c) => c.toLowerCase());
  let out = '';
  // Whether `out` ends at a line break, kept as it grows: asked of `out` itself (endsWith), each block would read the
  // whole text so far again.
  let broken = false;
  let at = 0;
  while (at < html.length) {
    const c = html[at]!;
    if (c === '<' && html.startsWith('<!--', at)) {
      // A comment, and whatever tags it holds (Outlook's conditional ones hold whole tables), is no text.
      const end = html.indexOf('-->', at + 4);
      if (end < 0) break;
      at = end + 3;
      continue;
    }
    if (c === '<') {
      const close = html.indexOf('>', at);
      if (close < 0) break;
      const opening = html[at + 1] !== '/' && html[close - 1] !== '/';
      const name = tagName(html.slice(at + 1, Math.min(close, at + 20)));
      at = close + 1;
      if (opening && SKIPPED.has(name)) {
        const end = lower.indexOf(`</${name}`, at);
        if (end < 0) break;
        const endClose = html.indexOf('>', end);
        at = endClose < 0 ? html.length : endClose + 1;
        continue;
      }
      // One break between blocks, however many tags end and start there.
      if (BLOCKS.has(name) && !broken) {
        out += '\n';
        broken = true;
      }
      // Cells beside each other on a row stay two words.
      if (name === 'td' || name === 'th') {
        out += ' ';
        broken = false;
      }
      continue;
    }
    if (c === '&') {
      const entity = entityAt(html, at);
      if (entity) {
        out += entity.text;
        broken = entity.text === '\n';
        at = entity.end;
        continue;
      }
    }
    out += c === '\r' || c === '\n' || c === '\t' ? ' ' : c;
    broken = false;
    at++;
  }
  return tidyLines(out);
}

/** Lines with their runs of spaces collapsed and ends trimmed, and no more than one empty line in a row. */
export function tidyLines(text: string): string {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    let line = '';
    let space = false;
    for (const c of raw) {
      if (c === ' ' || c === ' ') space = true;
      else {
        if (space && line) line += ' ';
        space = false;
        line += c;
      }
    }
    if (line === '' && (out.length === 0 || out[out.length - 1] === '')) continue;
    out.push(line);
  }
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}
