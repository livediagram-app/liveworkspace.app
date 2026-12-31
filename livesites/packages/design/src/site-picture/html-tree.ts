// The renderer's HTML as a tree (docs/specs/030-site/site-picture.md "How it draws"): what the picture lays out. Reads
// only what renderSitePage writes and an article's cleaned writing holds: quoted attributes, void tags, inline SVG
// (kept whole, as its own drawing) and text. One pass, no regular expression over the document.

export type PictureText = { text: string; parent: PictureEl };
export type PictureEl = {
  tag: string;
  attrs: Map<string, string>;
  classes: ReadonlySet<string>;
  parent: PictureEl | null;
  kids: (PictureEl | PictureText)[];
  /** Its place among its parent's elements, from 0. */
  index: number;
  /** An inline SVG's markup, drawn as it is. */
  svg?: string;
};
export type PictureNode = PictureEl | PictureText;

export const isEl = (n: PictureNode): n is PictureEl => 'tag' in n;
export const elementsOf = (el: PictureEl): PictureEl[] => el.kids.filter(isEl);

const VOID = new Set(['img', 'br', 'hr', 'input', 'wbr', 'source', 'meta', 'link', 'col']);
// Read for their place alone, never drawn as words.
const SKIPPED = new Set(['script', 'style', 'template', 'noscript', 'option']);
const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  hellip: '\u2026',
  ndash: '\u2013',
  mdash: '\u2014',
  middot: '\u00b7',
};

/** Words with their entities read. */
export function decodeEntities(s: string): string {
  if (!s.includes('&')) return s;
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{1,8});/gi, (whole, name: string) => {
    if (name[0] !== '#') return NAMED[name.toLowerCase()] ?? whole;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

const isSpace = (c: string | undefined) => c === ' ' || c === '\n' || c === '\t' || c === '\r';

type Tag = { name: string; attrs: Map<string, string>; closing: boolean; end: number };

/** The tag at `lt`, or null when the `<` starts none. */
function tagAt(html: string, lt: number): Tag | null {
  let i = lt + 1;
  const closing = html[i] === '/';
  if (closing) i++;
  const from = i;
  while (i < html.length && /[\w:-]/.test(html[i]!)) i++;
  if (i === from) return null;
  const name = html.slice(from, i).toLowerCase();
  const attrs = new Map<string, string>();
  while (i < html.length && html[i] !== '>') {
    if (isSpace(html[i]) || html[i] === '/') {
      i++;
      continue;
    }
    const at = i;
    while (i < html.length && !isSpace(html[i]) && !'=>/'.includes(html[i]!)) i++;
    const key = html.slice(at, i).toLowerCase();
    if (html[i] !== '=') {
      if (key) attrs.set(key, '');
      else i++;
      continue;
    }
    i++;
    const quote = html[i];
    let value: string;
    if (quote === '"' || quote === "'") {
      const close = html.indexOf(quote, i + 1);
      const end = close === -1 ? html.length : close;
      value = html.slice(i + 1, end);
      i = end + 1;
    } else {
      const start = i;
      while (i < html.length && !isSpace(html[i]) && html[i] !== '>') i++;
      value = html.slice(start, i);
    }
    if (!attrs.has(key)) attrs.set(key, decodeEntities(value));
  }
  return { name, attrs, closing, end: Math.min(i + 1, html.length) };
}

/** Where the element of `name` opened before `from` closes: the end of its closing tag, nested ones counted. */
function closeOf(html: string, name: string, from: number): number {
  let depth = 1;
  for (let lt = html.indexOf('<', from); lt !== -1; lt = html.indexOf('<', lt + 1)) {
    const open = html.startsWith(name, lt + 1);
    const shut = html.startsWith(`/${name}`, lt + 1);
    if (!open && !shut) continue;
    const end = html.indexOf('>', lt);
    if (end === -1) break;
    if (shut) depth--;
    else if (html[end - 1] !== '/') depth++;
    if (depth === 0) return end + 1;
  }
  return html.length;
}

export function makeEl(
  tag: string,
  attrs: Map<string, string>,
  parent: PictureEl | null,
): PictureEl {
  const el: PictureEl = {
    tag,
    attrs,
    classes: new Set((attrs.get('class') ?? '').split(/\s+/).filter(Boolean)),
    parent,
    kids: [],
    index: parent ? parent.kids.filter(isEl).length : 0,
  };
  parent?.kids.push(el);
  return el;
}

/** The tree of a rendered page, under an `html` and a `body` as the published document has. */
export function parseHtml(html: string): PictureEl {
  const root = makeEl('html', new Map(), null);
  const body = makeEl('body', new Map(), root);
  let at = body;
  let i = 0;
  const words = (to: number) => {
    if (to > i) at.kids.push({ text: decodeEntities(html.slice(i, to)), parent: at });
  };
  for (let lt = html.indexOf('<'); lt !== -1; lt = html.indexOf('<', Math.max(lt + 1, i))) {
    if (html.startsWith('<!--', lt)) {
      words(lt);
      const end = html.indexOf('-->', lt);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    const t = tagAt(html, lt);
    if (!t) continue;
    words(lt);
    i = t.end;
    if (t.closing) {
      let up: PictureEl | null = at;
      while (up && up.tag !== t.name) up = up.parent;
      if (up?.parent && up !== body) at = up.parent;
      continue;
    }
    if (SKIPPED.has(t.name)) {
      i = closeOf(html, t.name, t.end);
      // A list's first choice is what it shows.
      if (t.name === 'option' && at.tag === 'select' && !at.attrs.has('placeholder')) {
        const shut = html.lastIndexOf('<', i - 1);
        at.attrs.set('placeholder', decodeEntities(html.slice(t.end, shut)));
      }
      continue;
    }
    const el = makeEl(t.name, t.attrs, at);
    if (t.name === 'svg') {
      const end = html[t.end - 2] === '/' ? t.end : closeOf(html, 'svg', t.end);
      el.svg = html.slice(lt, end);
      i = end;
    } else if (!VOID.has(t.name) && html[t.end - 2] !== '/') at = el;
  }
  words(html.length);
  return root;
}
