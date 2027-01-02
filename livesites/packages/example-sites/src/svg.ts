// Small helpers for the pictures the example sites draw (pictures/*.ts): plain SVG with attributes alone, since a
// published site's policy lets no inline style run, in a picture either.

export type Drawing = { width: number; height: number; svg: string };

/** A drawing `width` by `height`, its `defs` first. */
export const drawing = (width: number, height: number, body: string, defs = ''): Drawing => ({
  width,
  height,
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`,
});

/** A repeatable run of numbers from 0 to 1: a drawing with scatter in it is the same on every build. */
export function scatter(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const r1 = (n: number) => String(Math.round(n * 10) / 10);

/** Attributes, numbers to one decimal place; nothing for one left undefined. */
const attrs = (a: Record<string, string | number | undefined>) =>
  Object.entries(a)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => ` ${k}="${typeof v === 'number' ? r1(v) : v}"`)
    .join('');

type More = Record<string, string | number | undefined>;
export const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  more: More = {},
) => `<rect${attrs({ x, y, width, height, fill, ...more })}/>`;
export const circle = (cx: number, cy: number, r: number, fill: string, more: More = {}) =>
  `<circle${attrs({ cx, cy, r, fill, ...more })}/>`;
export const ellipse = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  more: More = {},
) => `<ellipse${attrs({ cx, cy, rx, ry, fill, ...more })}/>`;
export const path = (d: string, fill: string, more: More = {}) =>
  `<path${attrs({ d, fill, ...more })}/>`;
export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: string,
  width = 2,
  more: More = {},
) => `<line${attrs({ x1, y1, x2, y2, stroke, 'stroke-width': width, ...more })}/>`;
export const group = (body: string, more: More = {}) => `<g${attrs(more)}>${body}</g>`;
export const at = (x: number, y: number, body: string, turn = 0, scale = 1) =>
  `<g transform="translate(${r1(x)} ${r1(y)})${turn ? ` rotate(${r1(turn)})` : ''}${scale === 1 ? '' : ` scale(${Math.round(scale * 1000) / 1000})`}">${body}</g>`;
export const words = (
  x: number,
  y: number,
  s: string,
  size: number,
  fill: string,
  more: More = {},
) =>
  `<text${attrs({ x, y, 'font-size': size, fill, 'font-family': 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif', ...more })}>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
export const gradient = (id: string, from: string, to: string, more: More = {}) =>
  `<linearGradient${attrs({ id, x1: 0, y1: 0, x2: 0, y2: 1, ...more })}><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
export const glow = (id: string, from: string, to: string, more: More = {}) =>
  `<radialGradient${attrs({ id, ...more })}><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></radialGradient>`;
export const times = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join('');
