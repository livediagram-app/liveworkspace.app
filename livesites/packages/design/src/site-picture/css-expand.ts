// Shorthands written as their longhands (docs/specs/030-site/site-picture.md "How it draws"), so the cascade settles each
// longhand on its own, as a browser's does.
import { splitTop } from './css-parse';

type Pair = [prop: string, value: string];
const SIDES = ['top', 'right', 'bottom', 'left'] as const;
const WIDE = new Set(['inherit', 'initial', 'unset', 'revert-layer', 'revert']);
const BORDER_STYLES = new Set(['solid', 'dashed', 'dotted', 'double', 'none', 'hidden']);

export const words = (v: string): string[] => splitTop(v.trim(), ' ').filter(Boolean);

/** One to four values as top, right, bottom and left. */
export function four(v: string): [string, string, string, string] {
  const p = words(v);
  return [p[0]!, p[1] ?? p[0]!, p[2] ?? p[0]!, p[3] ?? p[1] ?? p[0]!];
}

const onSides = (name: (side: string) => string) => (v: string) => {
  const f = four(v);
  return SIDES.map((s, i): Pair => [name(s), f[i]!]);
};
const pairOf = (a: string, b: string) => (v: string) => {
  const p = words(v);
  return [
    [a, p[0]!],
    [b, p[1] ?? p[0]!],
  ] as Pair[];
};

function borderSide(side: string, v: string): Pair[] {
  let [width, style, colour] = ['3px', 'none', 'currentcolor'];
  for (const w of words(v)) {
    if (BORDER_STYLES.has(w)) style = w;
    else if (/^[\d.]/.test(w) || w === 'thin') width = w === 'thin' ? '1px' : w;
    else colour = w;
  }
  return [
    [`border-${side}-width`, width],
    [`border-${side}-style`, style],
    [`border-${side}-color`, colour],
  ];
}

function flex(v: string): Pair[] {
  const p = words(v);
  if (v === 'none') return flexOf('0', '0', 'auto');
  if (v === 'auto') return flexOf('1', '1', 'auto');
  if (p.length === 1 && !/^[\d.]+$/.test(p[0]!)) return flexOf('1', '1', p[0]!);
  if (p.length === 2 && !/^[\d.]+$/.test(p[1]!)) return flexOf(p[0]!, '1', p[1]!);
  return flexOf(p[0]!, p[1] ?? '1', p[2] ?? '0%');
}
const flexOf = (g: string, s: string, b: string): Pair[] => [
  ['flex-grow', g],
  ['flex-shrink', s],
  ['flex-basis', b],
];

function font(v: string): Pair[] {
  const p = words(v);
  const at = p.findIndex((w) => /^(?:[\d.]+(?:px|em|rem)|clamp\(|calc\(|min\(|max\()/.test(w));
  if (at < 0) return [];
  const [size, line] = splitTop(p[at]!, '/') as [string, string?];
  const before = p.slice(0, at);
  return [
    ['font-size', size],
    ['line-height', line ?? 'normal'],
    ['font-weight', before.find((w) => /^\d{3}$|^bold$/.test(w)) ?? '400'],
    ['font-style', before.includes('italic') ? 'italic' : 'normal'],
    ['font-family', p.slice(at + 1).join(' ')],
  ];
}

/** `background`: its colour (the last layer's) and its layers' pictures. */
function background(v: string): Pair[] {
  let colour = 'transparent';
  const images: string[] = [];
  for (const layer of splitTop(v, ','))
    for (const w of splitTop(layer.trim(), ' ')) {
      if (w.startsWith('url(') || w.includes('gradient(')) images.push(w);
      else if (/^(?:#|rgb|color-mix\(|transparent$|currentcolor$|white$|black$)/i.test(w))
        colour = w;
    }
  return [
    ['background-color', colour],
    ['background-image', images.join(',') || 'none'],
  ];
}

const EXPAND: Record<string, (v: string) => Pair[]> = {
  margin: onSides((s) => `margin-${s}`),
  padding: onSides((s) => `padding-${s}`),
  inset: onSides((s) => s),
  'border-width': onSides((s) => `border-${s}-width`),
  'border-color': onSides((s) => `border-${s}-color`),
  'border-style': onSides((s) => `border-${s}-style`),
  'margin-inline': pairOf('margin-left', 'margin-right'),
  'margin-block': pairOf('margin-top', 'margin-bottom'),
  'padding-inline': pairOf('padding-left', 'padding-right'),
  'padding-block': pairOf('padding-top', 'padding-bottom'),
  'margin-inline-start': (v) => [['margin-left', v]],
  'margin-inline-end': (v) => [['margin-right', v]],
  'padding-inline-start': (v) => [['padding-left', v]],
  'padding-inline-end': (v) => [['padding-right', v]],
  border: (v) => SIDES.flatMap((s) => borderSide(s, v)),
  'border-top': (v) => borderSide('top', v),
  'border-right': (v) => borderSide('right', v),
  'border-bottom': (v) => borderSide('bottom', v),
  'border-left': (v) => borderSide('left', v),
  'border-inline-start': (v) => borderSide('left', v),
  gap: pairOf('row-gap', 'column-gap'),
  'place-items': pairOf('align-items', 'justify-items'),
  'place-content': pairOf('align-content', 'justify-content'),
  overflow: pairOf('overflow-x', 'overflow-y'),
  flex,
  font,
  background,
  'text-decoration': (v) => [
    ['text-decoration-line', /underline|line-through|none/.exec(v)?.[0] ?? 'none'],
  ],
  'list-style': (v) => [['list-style-type', v]],
  'block-size': (v) => [['height', v]],
  columns: (v) => [['column-count', v]],
  mask: (v) => [['mask-image', splitTop(v, ' ')[0]!]],
  '-webkit-mask-image': (v) => [['mask-image', v]],
};

/** A declaration as its longhands. A keyword of the whole cascade (`inherit`, `revert-layer`) goes to each. */
export function expand(prop: string, value: string): Pair[] {
  const to = EXPAND[prop];
  if (!to) return [[prop, value]];
  if (!WIDE.has(value)) return to(value);
  // The longhands a shorthand has do not depend on its value; `solid` and a length read as each kind of part.
  return to(prop === 'font' ? '400 1px/1 x' : '0').map(([p]) => [p, value]);
}
