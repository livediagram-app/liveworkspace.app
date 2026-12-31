// Each element's style for the picture (docs/specs/030-site/site-picture.md "How it draws"): the page's rules settled by
// layer, weight and order as a browser settles them, custom properties read, and what a browser gives an element with
// no rule of its own.
import { expand } from './css-expand';
import { parseDecls, type CssDecl, type CssRule } from './css-parse';
import { matches, parseSelector, type Pseudo, type Selector } from './css-select';
import { lengthPx, parseColour, substituteVars, type Rgba } from './css-values';
import type { PictureEl } from './html-tree';
import type { TypeStyle, Typesetter } from './type';

const INHERITED = new Set([
  'color',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-align',
  'text-transform',
  'text-wrap',
  'white-space',
  'visibility',
  'list-style-type',
]);

const HEADING = 'display:block;font-weight:700';
const UA: Record<string, string> = {
  a: 'text-decoration:underline',
  b: 'font-weight:700',
  strong: 'font-weight:700',
  em: 'font-style:italic',
  i: 'font-style:italic',
  s: 'text-decoration:line-through',
  small: 'font-size:0.83em',
  code: 'font-family:monospace',
  h1: `${HEADING};font-size:2em;margin:0.67em 0`,
  h2: `${HEADING};font-size:1.5em;margin:0.83em 0`,
  h3: `${HEADING};font-size:1.17em;margin:1em 0`,
  h4: `${HEADING};margin:1.33em 0`,
  p: 'display:block;margin:1em 0',
  ul: 'display:block;margin:1em 0;padding-left:40px;list-style-type:disc',
  ol: 'display:block;margin:1em 0;padding-left:40px;list-style-type:decimal',
  li: 'display:list-item',
  blockquote: 'display:block;margin:1em 40px',
  figure: 'display:block;margin:1em 40px',
  pre: 'display:block;margin:1em 0;white-space:pre;font-family:monospace',
  hr: 'display:block;margin:0.5em 0;border-top:1px solid #888',
  table: 'display:table',
  thead: 'display:table-row-group',
  tbody: 'display:table-row-group',
  tr: 'display:table-row',
  td: 'display:table-cell;padding:1px',
  th: 'display:table-cell;padding:1px;font-weight:700;text-align:center',
  button: 'display:inline-block;text-align:center',
  input: 'display:inline-block;border:1px solid #888;padding:1px 2px',
  textarea: 'display:inline-block;border:1px solid #888;padding:2px;white-space:pre-line',
  select: 'display:inline-block;border:1px solid #888',
  fieldset: 'display:block;border:1px solid #888;padding:6px 12px 10px',
  summary: 'display:block',
  video: 'display:inline-block',
  img: 'display:inline-block',
  svg: 'display:inline-block',
  iframe: 'display:inline-block',
};
for (const tag of 'html body div section header footer main nav article aside form details figcaption dl dt dd legend address'.split(
  ' ',
))
  UA[tag] = 'display:block';

type Indexed = {
  rule: CssRule;
  sel: Selector;
  order: number;
};

/** The page's rules by what their last compound needs. */
export function indexRules(rules: readonly CssRule[]): Map<string, Indexed[]> {
  const out = new Map<string, Indexed[]>();
  rules.forEach((rule, order) => {
    const sel = parseSelector(rule.selector);
    if (!sel) return;
    const list = out.get(sel.key);
    if (list) list.push({ rule, sel, order });
    else out.set(sel.key, [{ rule, sel, order }]);
  });
  return out;
}

export type Style = {
  get(prop: string): string | undefined;
  /** The property as a length in px, a percentage of `base`; null for a word (`auto`, `none`) or nothing. */
  px(prop: string, base?: number): number | null;
  readonly display: string;
  readonly type: TypeStyle;
  /** A line's height in px. */
  readonly line: number;
  readonly colour: Rgba;
  colourOf(prop: string): Rgba | null;
  readonly vars: ReadonlyMap<string, string>;
  /** Whether its words are underlined or struck, by itself or by the inline box it is in. */
  readonly underline: string;
};

type Weighed = { decl: CssDecl; rank: number; layer: number };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

export function createStyler(rules: readonly CssRule[], pageWidth: number, setter: Typesetter) {
  const index = indexRules(rules);
  const uaDecls = new Map<string, CssDecl[]>();
  const uaOf = (tag: string) => {
    let d = uaDecls.get(tag);
    if (!d) uaDecls.set(tag, (d = parseDecls(UA[tag] ?? '')));
    return d;
  };

  const declsFor = (el: PictureEl, pseudo: Pseudo): Weighed[] => {
    const found: Weighed[] = [];
    const seen = [`.`, el.tag, '*'];
    const lists = [...[...el.classes].map((c) => `.${c}`), ...seen.slice(1)];
    for (const key of lists)
      for (const { rule, sel, order } of index.get(key) ?? []) {
        if (sel.pseudo !== pseudo || !matches(el, sel, null)) continue;
        for (const decl of rule.decls)
          found.push({
            decl,
            layer: rule.layer,
            // Importance over layer over weight over order, in one number.
            rank: (decl.important ? 4e13 : 0) + rule.layer * 2e13 + sel.specificity * 1e7 + order,
          });
      }
    const inline = pseudo ? undefined : el.attrs.get('style');
    if (inline)
      for (const decl of parseDecls(inline))
        found.push({ decl, layer: 1, rank: (decl.important ? 4e13 : 0) + 3.9e13 });
    return found.sort((a, b) => a.rank - b.rank);
  };

  /** The custom properties an element sets, over its parent's. */
  const varsOf = (decls: readonly Weighed[], parent: Style | null): ReadonlyMap<string, string> => {
    const set = decls.filter((d) => d.decl.prop.startsWith('--'));
    const from = parent?.vars ?? new Map<string, string>();
    if (set.length === 0) return from;
    const raw = new Map<string, string>();
    const layered = new Map<string, string>();
    for (const { decl, layer } of set) {
      const back = decl.value === 'revert-layer' ? layered.get(decl.prop) : decl.value;
      if (back === undefined || back === 'inherit') raw.delete(decl.prop);
      else raw.set(decl.prop, back);
      if (layer === 0) layered.set(decl.prop, decl.value);
    }
    const out = new Map(from);
    const open = new Set<string>();
    const read = (name: string): string | undefined => {
      const own = raw.get(name);
      if (own === undefined) return from.get(name);
      if (open.has(name)) return undefined;
      open.add(name);
      const v = substituteVars(own, read);
      open.delete(name);
      return v ?? undefined;
    };
    for (const name of raw.keys()) {
      const v = read(name);
      if (v === undefined) out.delete(name);
      else out.set(name, v);
    }
    return out;
  };

  const compute = (el: PictureEl, parent: Style | null, pseudo: Pseudo = null): Style => {
    const decls = declsFor(el, pseudo);
    const vars = varsOf(decls, parent);
    const own = new Map<string, string>();
    // What the layers under the unlayered rules settled on, for `revert-layer`.
    let layered: Map<string, string> | null = null;
    const put = (prop: string, value: string) => {
      for (const [p, v] of expand(prop, value)) {
        if (v === 'revert-layer') {
          const back = (layered ?? own).get(p);
          if (back === undefined) own.delete(p);
          else own.set(p, back);
        } else if (v === 'inherit') {
          const got = parent?.get(p);
          if (got === undefined) own.delete(p);
          else own.set(p, got);
        } else if (v === 'initial' || v === 'unset') own.delete(p);
        else own.set(p, v);
      }
    };
    if (!pseudo) for (const d of uaOf(el.tag)) put(d.prop, d.value);
    for (const { decl, layer } of decls) {
      if (decl.prop.startsWith('--')) continue;
      if (layer === 1 && !layered) layered = new Map(own);
      const value = substituteVars(decl.value, (n) => vars.get(n));
      if (value !== null) put(decl.prop, value);
    }
    return settle(own, vars, parent);
  };

  /** The style with what is inherited read, and its type in px. */
  const settle = (
    own: Map<string, string>,
    vars: ReadonlyMap<string, string>,
    parent: Style | null,
  ): Style => {
    const get = (p: string): string | undefined =>
      own.get(p) ?? (INHERITED.has(p) ? parent?.get(p) : undefined);
    const parentSize = parent?.type.size ?? 16;
    const lengths = { page: pageWidth, ch: parentSize * 0.5 };
    const size =
      (own.has('font-size') &&
        lengthPx(own.get('font-size'), { ...lengths, em: parentSize, base: parentSize })) ||
      parentSize;
    own.set('font-size', `${size}px`);
    const weightWord = get('font-weight') ?? '400';
    const weight = weightWord === 'bold' ? 700 : Number(weightWord) || 400;
    const at = { ...lengths, em: size };
    // Both are inherited worked out, but a plain number of line heights is inherited as the number.
    const spacing = lengthPx(get('letter-spacing'), at) ?? 0;
    if (own.has('letter-spacing')) own.set('letter-spacing', `${spacing}px`);
    const type: TypeStyle = {
      family: get('font-family') ?? 'Inter',
      weight,
      size,
      spacing,
      italic: get('font-style') === 'italic',
    };
    const lineWord = get('line-height') ?? 'normal';
    const plain = /^[\d.]+$/.test(lineWord);
    const line =
      lineWord === 'normal'
        ? null
        : plain
          ? Number(lineWord) * size
          : (lengthPx(lineWord, { ...at, base: size }) ?? size * 1.2);
    if (own.has('line-height') && line !== null && !plain) own.set('line-height', `${line}px`);
    const inheritedColour = parent?.colour ?? BLACK;
    const colour = parseColour(own.get('color'), inheritedColour) ?? inheritedColour;
    const display = own.get('display') ?? 'inline';
    const drawn = own.get('text-decoration-line');
    const underline =
      drawn && drawn !== 'none'
        ? drawn
        : display.startsWith('inline-') || !parent
          ? 'none'
          : parent.underline;
    let ch = 0;
    return {
      get,
      px(prop, base) {
        const v = get(prop);
        if (v === undefined) return null;
        if (v.includes('ch')) ch ||= setter.width('0', { ...type, spacing: 0 });
        return lengthPx(v, { ...at, ch, ...(base === undefined ? {} : { base }) });
      },
      display,
      type,
      // A face's own line height is read once its file is in.
      get line() {
        if (line !== null) return line;
        const m = setter.metrics(type);
        return m.ascent + m.descent;
      },
      colour,
      colourOf: (prop) => parseColour(get(prop), colour),
      vars,
      underline,
    };
  };
  return { compute };
}
export type Styler = ReturnType<typeof createStyler>;
