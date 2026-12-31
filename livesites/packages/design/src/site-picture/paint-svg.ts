// An inline drawing (an icon, a built-in picture, a logo mark, a Concept Graphic) put into the picture as it is
// (docs/specs/030-site/site-picture.md "How it draws"): its theme colours read, its words outlined in the site's face,
// and what the stylesheet gives it written on it.
import type { BoxNode } from './box-tree';
import { hexOf, substituteVars } from './css-values';
import { decodeEntities } from './html-tree';
import type { Typesetter } from './type';

const n2 = (n: number) => Math.round(n * 100) / 100;
const DROPPED = new Set([
  'class',
  'width',
  'height',
  'role',
  'aria-hidden',
  'aria-label',
  'xmlns',
  'focusable',
]);
/** What a stylesheet may paint an inline drawing with. */
const PAINTED = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'] as const;

export const escapeXml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A drawing's own size: its width and height, else its view box's. */
export function svgSize(n: BoxNode): { width: number; height: number } | null {
  const own = [n.el.attrs.get('width'), n.el.attrs.get('height')].map((v) => parseFloat(v ?? ''));
  const box = (n.el.attrs.get('viewbox') ?? '').split(/[\s,]+/).map(Number);
  const [w, h] = [own[0]! || box[2], own[1]! || box[3]];
  return w && h && w > 0 && h > 0 ? { width: w, height: h } : null;
}

const attrOf = (attrs: string, name: string): string | undefined =>
  new RegExp(`\\s${name}="([^"]*)"`).exec(attrs)?.[1];

/** The words of a drawing as outlines, so they need no font: each `<text>` of plain words, or of `<tspan>` lines, that
 *  says its own size. Any other is left as text. `family` is the face of words that name none. */
export function outlined(svg: string, family: string, setter: Typesetter): string {
  return svg.replace(
    /<text\b([^<>]*)>((?:[^<]|<\/?tspan\b[^<>]*>)*)<\/text>/g,
    (whole, attrs, body) => {
      const at = (name: string, own = '') => attrOf(own, name) ?? attrOf(attrs as string, name);
      let [x, y] = [Number(at('x') ?? 0), Number(at('y') ?? 0)];
      let d = '';
      // The words in turn, each `<tspan>` moving the pen as it says; `own` is the one they are in.
      let own = '';
      for (const part of (body as string).match(/<[^<>]*>|[^<]+/g) ?? []) {
        if (part[0] === '<') {
          own = part[1] === '/' ? '' : part.slice(0, -1);
          const [nx, ny] = [attrOf(own, 'x'), attrOf(own, 'y')];
          const dy = attrOf(own, 'dy');
          const size = parseFloat(at('font-size', own) ?? '');
          if (nx) x = Number(nx);
          if (ny) y = Number(ny);
          if (dy) y += parseFloat(dy) * (dy.endsWith('em') ? size : 1);
          continue;
        }
        const text = decodeEntities(part);
        const size = parseFloat(at('font-size', own) ?? '');
        // Colours that change part way, or a size it does not say, are the browser's to draw.
        if (!size || !Number.isFinite(x + y) || attrOf(own, 'fill')) return whole as string;
        if (!text.trim()) continue;
        const weight = at('font-weight', own);
        const type = {
          family: decodeEntities(at('font-family', own) ?? family),
          weight: weight === 'bold' ? 700 : Number(weight ?? 400) || 400,
          size,
          spacing: parseFloat(at('letter-spacing', own) ?? '0') || 0,
          italic: at('font-style', own) === 'italic',
        };
        const w = setter.width(text, type);
        const anchor = at('text-anchor', own);
        const m = setter.metrics(type);
        const middle = /central|middle/.test(at('dominant-baseline', own) ?? '');
        const from = x - (anchor === 'middle' ? w / 2 : anchor === 'end' ? w : 0);
        const drawn = setter.path(text, from, y + (middle ? (m.ascent - m.descent) / 2 : 0), type);
        if (drawn === null) return whole as string;
        d += drawn;
        if (!anchor || anchor === 'start') x += w;
      }
      const kept =
        (attrs as string).match(/\s(?:fill|opacity|fill-opacity|transform|clip-path)="[^"]*"/g) ??
        [];
      return d ? `<path${kept.join('')} d="${d}"/>` : '';
    },
  );
}

/** A drawing with each single shape's opacity written as its paint's: the same look with no layer of its own. resvg's
 *  wasm stops for good on a see-through shape far outside the box it is cut to, as a built-in picture's edges are. */
export function flatOpacity(svg: string): string {
  return svg.replace(
    /<(?:path|rect|circle|ellipse|line|polygon|polyline)\b[^<>]*\sopacity="[^<>]*>/g,
    (shape) => {
      const by = Number(attrOf(shape, 'opacity'));
      if (!Number.isFinite(by)) return shape;
      const own = (name: string) => Number(attrOf(shape, name) ?? 1);
      const paints = ['fill-opacity', 'stroke-opacity'].map((n) => ` ${n}="${n2(own(n) * by)}"`);
      return shape
        .replace(/\s(?:fill-opacity|stroke-opacity|opacity)="[^"]*"/g, '')
        .replace(
          /\s*\/?>$/,
          (end) => (by === 1 && !/-opacity/.test(shape) ? '' : paints.join('')) + end,
        );
    },
  );
}

const SVG_DATA = 'data:image/svg+xml';

/** An SVG picture's address with its words outlined and its shapes' opacity flat: resvg gives a picture in a picture no fonts, so a diagram's or a
 *  slide's words would not be drawn. It stays a picture, never part of the page, whatever it holds. */
export function outlinedPicture(href: string, setter: Typesetter): string {
  if (!href.startsWith(SVG_DATA)) return href;
  const comma = href.indexOf(',');
  try {
    const raw = href.slice(comma + 1);
    const svg = href.slice(0, comma).endsWith(';base64')
      ? new TextDecoder().decode(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)))
      : decodeURIComponent(raw);
    return `${SVG_DATA},${encodeURIComponent(flatOpacity(outlined(svg, 'Inter', setter)))}`;
  } catch {
    return href;
  }
}

export function inlineSvg(
  n: BoxNode,
  setter: Typesetter,
  at: { x: number; y: number; w: number; h: number },
): string {
  const { svg } = n.el;
  if (!svg || at.w <= 0 || at.h <= 0) return '';
  const open = svg.indexOf('>') + 1;
  const close = svg.lastIndexOf('</svg');
  const current = hexOf(n.style.colour);
  const read = (s: string) =>
    (substituteVars(s, (name) => n.style.vars.get(name)) ?? s).replace(/currentcolor/gi, current);
  const attrs = new Map<string, string>();
  for (const [k, v] of n.el.attrs) if (!DROPPED.has(k)) attrs.set(k, v);
  // The reader lower-cases attribute names; the two of these an SVG needs in its own case are put back.
  const size = svgSize(n);
  const box = attrs.get('viewbox') ?? (size ? `0 0 ${size.width} ${size.height}` : null);
  const aspect = attrs.get('preserveaspectratio');
  attrs.delete('viewbox');
  attrs.delete('preserveaspectratio');
  for (const p of PAINTED) {
    const v = n.style.get(p);
    if (v) attrs.set(p, v);
  }
  const written = [...attrs]
    .filter(([k]) => k !== 'style')
    .map(([k, v]) => ` ${k}="${escapeXml(read(v))}"`)
    .join('');
  const body = flatOpacity(
    outlined(read(close > open ? svg.slice(open, close) : ''), n.style.type.family, setter),
  );
  return (
    `<svg x="${n2(at.x)}" y="${n2(at.y)}" width="${n2(at.w)}" height="${n2(at.h)}"` +
    `${box ? ` viewBox="${escapeXml(box)}"` : ''}${aspect ? ` preserveAspectRatio="${escapeXml(aspect)}"` : ''}` +
    `${written}>${body}</svg>`
  );
}
