// Small, strict helpers for the HTML the build writes and reads. The build never parses arbitrary pages: it reads
// what the site model's renderer drew, so a tag scanner that understands quotes, comments and void elements is
// enough, and nothing here needs a DOM.

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Text or an attribute value, escaped for HTML. */
export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]!);
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

/** Entity-decoded text or an attribute value: what the renderer and the build write, and the numbered references
 *  another website's head may hold. One pass, so `&amp;lt;` stays `&lt;`; anything else is kept as written. */
export function unesc(value: string): string {
  return value.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]+);/gi, (whole, ref: string) => {
    if (ref[0] !== '#') return ENTITIES[ref] ?? whole;
    const hex = ref[1] === 'x' || ref[1] === 'X';
    const code = parseInt(ref.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

export type Tag = {
  /** Lower-case element name. */
  name: string;
  /** Where the tag starts (`<`) and ends (after `>`) in the source. */
  start: number;
  end: number;
  /** A closing tag (`</div>`). */
  closing: boolean;
  /** Ends with `/>`, or is a void element. */
  selfClosing: boolean;
  attrs: Map<string, string>;
};

const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);
// Raw text elements: their content is never scanned for tags.
const RAW = new Set(['script', 'style', 'textarea', 'title']);

const ATTR = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function readAttrs(source: string): Map<string, string> {
  const attrs = new Map<string, string>();
  for (const m of source.matchAll(ATTR)) {
    const name = m[1]!.toLowerCase();
    if (attrs.has(name)) continue;
    attrs.set(name, unesc(m[2] ?? m[3] ?? m[4] ?? ''));
  }
  return attrs;
}

/** Every tag in `html`, in order, skipping comments, doctypes and the content of raw text elements. */
export function scanTags(html: string): Tag[] {
  const tags: Tag[] = [];
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) break;
    if (html.startsWith('<!--', lt)) {
      const close = html.indexOf('-->', lt + 4);
      i = close === -1 ? html.length : close + 3;
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      const close = html.indexOf('>', lt);
      i = close === -1 ? html.length : close + 1;
      continue;
    }
    const closing = html[lt + 1] === '/';
    const nameMatch = /^[a-zA-Z][a-zA-Z0-9-]*/.exec(html.slice(lt + (closing ? 2 : 1)));
    if (!nameMatch) {
      i = lt + 1;
      continue;
    }
    const name = nameMatch[0].toLowerCase();
    // The tag ends at the first `>` outside quotes.
    let j = lt + 1 + (closing ? 1 : 0) + name.length;
    let quote: string | null = null;
    for (; j < html.length; j++) {
      const c = html[j];
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
    }
    const end = Math.min(j + 1, html.length);
    const inner = html.slice(lt + 1 + (closing ? 1 : 0) + name.length, end - 1);
    const selfClosing = VOID.has(name) || inner.trimEnd().endsWith('/');
    tags.push({
      name,
      start: lt,
      end,
      closing,
      selfClosing,
      attrs: closing ? new Map<string, string>() : readAttrs(inner),
    });
    i = end;
    if (!closing && RAW.has(name)) {
      const close = html.toLowerCase().indexOf(`</${name}`, end);
      i = close === -1 ? html.length : close;
    }
  }
  return tags;
}

/** A tag written back from its name and attributes, in the order given. `true` writes a bare attribute. */
export function writeTag(
  name: string,
  attrs: [string, string | true | null | undefined][],
): string {
  const parts = attrs
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => (v === true ? k : `${k}="${esc(v as string)}"`));
  return `<${name}${parts.length ? ' ' + parts.join(' ') : ''}>`;
}
