// An SVG file read into elements: a tokenizer that looks at each character once, with no DTD, no entity but XML's own
// five and character references, and nothing outside the file. What the elements may be is ./allow.ts's to say.
import { SVG_MAX_DEPTH, SVG_MAX_ELEMENTS } from './limits';
import { SvgRefusal } from './refusal';

export const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

export type SvgElement = {
  // The local name of an SVG element; null for another namespace's (an editor's own data).
  name: string | null;
  // Unprefixed attributes, and an xlink:href as `href`.
  attrs: Map<string, string>;
  children: (SvgElement | string)[];
};

const broken = (what: string): never => {
  throw new SvgRefusal(
    'svg_malformed',
    `That SVG can’t be read: ${what}.`,
    'export the SVG again, or send a PNG of it',
  );
};

const tooMuch = (what: string): never => {
  throw new SvgRefusal(
    'svg_too_complex',
    `That SVG is too complex to draw: ${what}.`,
    'simplify it, or send a PNG of it',
  );
};

const PREDEFINED: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

// XML's own characters: no control character but tab and line ends, no half of a surrogate pair.
const allowed = (code: number) =>
  code === 9 ||
  code === 10 ||
  code === 13 ||
  (code >= 32 && code < 0xd800) ||
  (code > 0xdfff && code < 0xfffe) ||
  (code >= 0x10000 && code <= 0x10ffff);

function reference(name: string): string {
  if (name[0] !== '#')
    return PREDEFINED[name] ?? broken('it uses an entity (&…;), which is never expanded');
  const hex = name[1] === 'x';
  const digits = name.slice(hex ? 2 : 1);
  const code = (hex ? /^[0-9a-fA-F]{1,6}$/ : /^[0-9]{1,7}$/).test(digits)
    ? parseInt(digits, hex ? 16 : 10)
    : 0;
  return allowed(code) ? String.fromCodePoint(code) : broken('it has a bad character reference');
}

function decoded(s: string): string {
  let at = s.indexOf('&');
  if (at < 0) return s;
  let out = '';
  let from = 0;
  while (at >= 0) {
    // The longest reference is a dozen characters: a `;` further off belongs to something else.
    const end = s.slice(at, at + 12).indexOf(';');
    if (end < 0) broken('it has a bare "&"');
    out += s.slice(from, at) + reference(s.slice(at + 1, at + end));
    from = at + end + 1;
    at = s.indexOf('&', from);
  }
  return out + s.slice(from);
}

const isSpace = (code: number) => code === 32 || code === 9 || code === 10 || code === 13;
// What ends a name: space, `=`, `/`, `>`, `<` or a quote.
const endsName = (code: number) =>
  isSpace(code) ||
  code === 61 ||
  code === 47 ||
  code === 62 ||
  code === 60 ||
  code === 34 ||
  code === 39;

type Scope = ReadonlyMap<string, string>;
type Open = { el: SvgElement; raw: string; scope: Scope };

function split(name: string): [prefix: string, local: string] {
  const colon = name.indexOf(':');
  return colon < 0 ? ['', name] : [name.slice(0, colon), name.slice(colon + 1)];
}

/** The file's root element, which is an `svg`. Throws an SvgRefusal for anything else. */
export function parseSvg(text: string): SvgElement {
  const len = text.length;
  const stack: Open[] = [];
  let root: SvgElement | null = null;
  let count = 0;
  let at = 0;

  const past = (close: string, from: number, what: string): number => {
    const end = text.indexOf(close, from);
    return end < 0 ? broken(`${what} is never closed`) : end;
  };
  const addText = (value: string) => {
    if (value) stack[stack.length - 1]?.el.children.push(value);
  };

  // A document type names a DTD that is never fetched. One with rules of its own (entities) is refused unread.
  const passDoctype = (from: number): number => {
    for (let i = from; i < len; i++) {
      const c = text[i]!;
      if (c === '[')
        broken('it declares entities in its DOCTYPE, which are never expanded. Remove the DOCTYPE');
      if (c === '>') return i + 1;
      if (c === '"' || c === "'") i = past(c, i + 1, 'its DOCTYPE');
    }
    return broken('its DOCTYPE is never closed');
  };

  const openTag = (from: number): number => {
    let i = from;
    const word = () => {
      const start = i;
      while (i < len && !endsName(text.charCodeAt(i))) i++;
      return text.slice(start, i);
    };
    const space = () => {
      while (i < len && isSpace(text.charCodeAt(i))) i++;
    };
    const raw = word();
    if (!raw) broken('it has a bare "<"');
    const parent = stack[stack.length - 1];
    if (!parent && root) broken('it has more than one root element');
    let scope: Scope = parent?.scope ?? new Map();
    const given = new Map<string, string>();
    for (;;) {
      space();
      const c = text[i];
      if (c === '>' || c === '/') break;
      const name = word();
      space();
      const quote = text[i] === '=' ? ((i += 1), space(), text[i]) : undefined;
      if (!name || (quote !== '"' && quote !== "'"))
        return broken(`its <${raw.slice(0, 40)}> tag is not well formed`);
      const close = past(quote, i + 1, `an attribute of its <${raw.slice(0, 40)}>`);
      if (given.has(name)) broken(`its <${raw.slice(0, 40)}> tag gives ${name.slice(0, 40)} twice`);
      const value = decoded(text.slice(i + 1, close));
      given.set(name, value);
      i = close + 1;
      if (name === 'xmlns' || name.startsWith('xmlns:'))
        scope = new Map(scope).set(name === 'xmlns' ? '' : name.slice(6), value);
    }
    const closed = text[i] === '/';
    if (closed) i++;
    if (text[i] !== '>') broken(`its <${raw.slice(0, 40)}> tag is not well formed`);
    if (++count > SVG_MAX_ELEMENTS)
      tooMuch(`it has more than ${SVG_MAX_ELEMENTS.toLocaleString('en')} elements`);
    if (stack.length >= SVG_MAX_DEPTH) tooMuch(`it nests more than ${SVG_MAX_DEPTH} elements deep`);

    const [prefix, local] = split(raw);
    // An SVG copied out of a page often names no namespace: an unprefixed element is taken as SVG's.
    const space_ = scope.get(prefix) ?? (prefix === '' ? SVG_NS : '');
    const el: SvgElement = {
      name: space_ === SVG_NS ? local : null,
      attrs: new Map(),
      children: [],
    };
    for (const [name, value] of given) {
      const [ns, key] = split(name);
      if (ns === '') el.attrs.set(name, value);
      else if (key === 'href' && (ns === 'xlink' || scope.get(ns) === XLINK_NS))
        // A plain href wins over an xlink one, in either order.
        el.attrs.set('href', given.get('href') ?? value);
    }
    if (parent) parent.el.children.push(el);
    else {
      if (el.name !== 'svg') {
        const html = /^html$/i.test(local);
        throw new SvgRefusal(
          'svg_not_svg',
          html
            ? 'That is a web page (HTML), not an SVG.'
            : `That is not an SVG: it is XML whose root is <${local.slice(0, 40)}>.`,
          html
            ? 'give the address of the .svg file itself (on GitHub, its raw link)'
            : 'send an SVG',
        );
      }
      root = el;
    }
    if (!closed) stack.push({ el, raw, scope });
    return i + 1;
  };

  while (at < len) {
    const lt = text.indexOf('<', at);
    const upTo = lt < 0 ? len : lt;
    if (upTo > at) {
      const run = text.slice(at, upTo);
      if (stack.length > 0) addText(decoded(run));
      else if (run.trim()) broken('it has text outside its root element');
    }
    if (lt < 0) break;
    if (text.startsWith('<!--', lt)) at = past('-->', lt + 4, 'a comment') + 3;
    else if (text.startsWith('<![CDATA[', lt)) {
      const end = past(']]>', lt + 9, 'a CDATA section');
      addText(text.slice(lt + 9, end));
      at = end + 3;
    } else if (/^<!doctype$/i.test(text.slice(lt, lt + 9))) at = passDoctype(lt + 9);
    else if (text[lt + 1] === '!') broken('it has a declaration that is not XML’s');
    else if (text[lt + 1] === '?') at = past('?>', lt + 2, 'an instruction (<?…)') + 2;
    else if (text[lt + 1] === '/') {
      const end = past('>', lt + 2, 'a closing tag');
      const raw = text.slice(lt + 2, end).trimEnd();
      const open = stack.pop();
      if (open?.raw !== raw) broken(`</${raw.slice(0, 40)}> closes nothing`);
      at = end + 1;
    } else at = openTag(lt + 1);
  }
  if (stack.length > 0) broken('it is cut short');
  return root ?? broken('it is empty');
}
