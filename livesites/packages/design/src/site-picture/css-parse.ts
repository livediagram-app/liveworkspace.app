// The page's stylesheet as flat rules (docs/specs/030-site/site-picture.md "How it draws"), its queries answered once
// for the page drawn: the `ls-page` container and the window are the page's width, motion is reduced (a still picture
// shows where an animation ends), nothing is hovered, and a scroll timeline is not supported.

export type CssDecl = { prop: string; value: string; important: boolean };
export type CssRule = {
  selector: string;
  decls: CssDecl[];
  /** 0 for a cascade layer's rules, 1 for the rules over every layer. */
  layer: 0 | 1;
};

/** Where the block opened at `open` (its `{`) closes, strings and nested blocks skipped. */
function blockEnd(css: string, open: number): number {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    const c = css[i];
    if (c === '"' || c === "'") {
      i++;
      while (i < css.length && css[i] !== c) i += css[i] === '\\' ? 2 : 1;
    } else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return css.length;
}

/** `s` split at `sep` where no bracket or string is open. */
export function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c === '"' || c === "'") {
      i++;
      while (i < s.length && s[i] !== c) i += s[i] === '\\' ? 2 : 1;
    } else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && c === sep) {
      out.push(s.slice(from, i));
      from = i + 1;
    }
  }
  out.push(s.slice(from));
  return out;
}

export function parseDecls(body: string): CssDecl[] {
  const out: CssDecl[] = [];
  for (const part of splitTop(body, ';')) {
    const colon = part.indexOf(':');
    if (colon < 0) continue;
    let value = part.slice(colon + 1).trim();
    const important = value.toLowerCase().endsWith('!important');
    if (important) value = value.slice(0, -'!important'.length).trim();
    const prop = part.slice(0, colon).trim();
    if (prop && value)
      out.push({ prop: prop.startsWith('--') ? prop : prop.toLowerCase(), value, important });
  }
  return out;
}

/** Whether one feature test of a query holds. */
function featureHolds(feature: string, width: number): boolean {
  const colon = feature.indexOf(':');
  const name = (colon < 0 ? feature : feature.slice(0, colon)).trim();
  const value = colon < 0 ? '' : feature.slice(colon + 1).trim();
  switch (name) {
    case 'max-width':
      return width <= parseFloat(value);
    case 'min-width':
      return width >= parseFloat(value);
    case 'prefers-reduced-motion':
      return value !== 'no-preference';
    case 'prefers-color-scheme':
      return value === 'light';
    default:
      return false;
  }
}

/** Whether a `@media` or `@container` query holds: every feature it joins with `and`, for any of its commas. */
export function queryHolds(query: string, width: number): boolean {
  return splitTop(query, ',').some((one) => {
    if (/\bprint\b/.test(one) || /\bnot\b/.test(one)) return false;
    const features = one.match(/\([^()]*\)/g) ?? [];
    return features.every((f) => featureHolds(f.slice(1, -1), width));
  });
}

/** The rules of `css` that apply to a page `width` px wide, in order. */
export function parseCss(css: string, width: number): CssRule[] {
  const out: CssRule[] = [];
  const read = (text: string, layer: 0 | 1) => {
    let i = 0;
    while (i < text.length) {
      const brace = text.indexOf('{', i);
      const semi = text.indexOf(';', i);
      // A statement with no block (`@layer a,b;`).
      if (semi !== -1 && (brace === -1 || semi < brace) && text.slice(i, semi).includes('@')) {
        i = semi + 1;
        continue;
      }
      if (brace === -1) return;
      const head = text.slice(i, brace).trim();
      const end = blockEnd(text, brace);
      const body = text.slice(brace + 1, end);
      i = end + 1;
      if (head[0] !== '@') {
        const decls = parseDecls(body);
        if (decls.length)
          for (const selector of splitTop(head, ',')) {
            const one = selector.trim();
            if (one) out.push({ selector: one, decls, layer });
          }
      } else if (head.startsWith('@layer')) read(body, 0);
      else if (
        (head.startsWith('@media') || head.startsWith('@container')) &&
        queryHolds(head, width)
      )
        read(body, layer);
      // @supports asks for a scroll timeline, @keyframes for motion: neither is in a still picture.
    }
  };
  read(css, 1);
  return out;
}
