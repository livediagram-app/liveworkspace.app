// What the picture's tests share: the one face the repo holds a file of, and a page laid out from HTML and CSS.
import { readFileSync } from 'node:fs';
import { buildBoxes } from './box-tree';
import { parseCss } from './css-parse';
import { readFont, type FontFace } from './font-file';
import { parseHtml } from './html-tree';
import { createLayout } from './layout';
import type { Box } from './layout-types';
import { createPaint } from './paint';
import { createStyler } from './style';
import { createTypesetter } from './type';

export const interFile = (): Uint8Array =>
  new Uint8Array(
    readFileSync(
      new URL('../../../../../packages/render-png/fonts/Inter-Regular.ttf', import.meta.url),
    ),
  );
export const inter = (): FontFace => readFont(interFile())!;

export type Rect = [x: number, y: number, w: number, h: number];

/** The page laid out at `width`: each element with an `id` as its rounded box, and the page drawn. */
export function layOut(html: string, css: string, width = 400) {
  const setter = createTypesetter();
  setter.load([inter()]);
  const base = '*{box-sizing:border-box}body{font:400 16px/20px Inter}';
  const tree = buildBoxes(
    parseHtml(html),
    createStyler(parseCss(`${base}${css}`, width), width, setter),
  );
  const root = createLayout(setter, () => ({ width: 200, height: 100 })).layout(
    tree,
    width,
    null,
    null,
  );
  const at: Record<string, Rect> = {};
  const lines: Record<string, string[]> = {};
  const walk = (b: Box, x: number, y: number) => {
    const id = b.node.el.attrs.get('id');
    if (id) {
      at[id] = [x, y, b.w, b.h].map((n) => Math.round(n * 10) / 10) as Rect;
      lines[id] = b.runs.map((r) => r.text);
    }
    for (const k of b.kids) walk(k.box, x + k.x, y + k.y);
  };
  walk(root, 0, 0);
  const paint = createPaint(setter, new Map(), { width, height: 1000 });
  const body = paint.box({ box: root, x: 0, y: 0 });
  return { at, lines, svg: `${paint.defs.join('')}${body}` };
}
