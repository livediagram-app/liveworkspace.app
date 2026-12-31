// The laid-out page drawn as plain SVG (docs/specs/030-site/site-picture.md "How it draws"): grounds, borders, pictures
// cropped as the page crops them, and words as outlines, back to front. No script, no style sheet, no foreign content
// and no address to load, so every reader of an SVG draws the same thing.
import type { BoxNode } from './box-tree';
import { splitTop } from './css-parse';
import { hexOf, lengthPx, parseGradient, type Gradient, type Rgba } from './css-values';
import { bordersOf, padsOf, type Placed, type Run } from './layout-types';
import { escapeXml, inlineSvg, outlinedPicture } from './paint-svg';
import type { Style } from './style';
import type { Typesetter } from './type';

/** A picture ready to draw, or why it is not. */
export type PictureGiven = { href: string; width: number; height: number } | { missing: string };
export type Paint = ReturnType<typeof createPaint>;
type Area = { x: number; y: number; w: number; h: number };
type Corners = [number, number, number, number];

const n2 = (n: number) => Math.round(n * 100) / 100;
/** A field's placeholder, as browsers draw one. */
const PLACEHOLDER = '#757575';
/** How many rings stand for a soft shadow's blur. */
const SHADOW_RINGS = 5;
const NOTE_SIZE = 14;
// A labelled block's own colours: it has to read on whatever the section's are.
const NOTE_GROUND = '#f4f4f5';
const NOTE_INK = '#3f3f46';

const fillOf = (c: Rgba, attr = 'fill') =>
  `${attr}="${hexOf(c)}"${c.a < 1 ? ` ${attr}-opacity="${n2(c.a)}"` : ''}`;

function cornersOf(s: Style, a: Area): Corners {
  const parts = splitTop((s.get('border-radius') ?? '0').trim(), ' ').filter(Boolean);
  const all = [
    parts[0],
    parts[1] ?? parts[0],
    parts[2] ?? parts[0],
    parts[3] ?? parts[1] ?? parts[0],
  ];
  const most = Math.min(a.w, a.h) / 2;
  const at = { em: s.type.size, page: 0, ch: 0, base: Math.min(a.w, a.h) };
  return all.map((v) => Math.max(0, Math.min(most, lengthPx(v, at) ?? 0))) as Corners;
}
const inset = (c: Corners, by: number) => c.map((r) => Math.max(0, r - by)) as Corners;

/** A rounded box as one shape's opening, to add its paint to. */
function shape(a: Area, c: Corners): string {
  const [tl, tr, br, bl] = c;
  if (tl === tr && tr === br && br === bl)
    return `<rect x="${n2(a.x)}" y="${n2(a.y)}" width="${n2(a.w)}" height="${n2(a.h)}"${tl ? ` rx="${n2(tl)}"` : ''}`;
  const arc = (r: number, dx: number, dy: number) =>
    r ? `a${n2(r)} ${n2(r)} 0 0 1 ${n2(dx)} ${n2(dy)}` : '';
  return (
    `<path d="M${n2(a.x + tl)} ${n2(a.y)}h${n2(a.w - tl - tr)}${arc(tr, tr, tr)}v${n2(a.h - tr - br)}` +
    `${arc(br, -br, br)}h${n2(br + bl - a.w)}${arc(bl, -bl, -bl)}v${n2(tl + bl - a.h)}${arc(tl, tl, -tl)}z"`
  );
}

export function createPaint(
  setter: Typesetter,
  pictures: ReadonlyMap<string, PictureGiven>,
  /** The picture's size: nothing outside it is painted. */
  view: { width: number; height: number },
) {
  const defs: string[] = [];
  /** What was drawn in place of a picture, for the answer. */
  const missing: string[] = [];
  /** Pictures, words and drawings painted, so a section with none can be told from one with some. */
  let ink = 0;
  let ids = 0;
  const define = (make: (id: string) => string): string => {
    const id = `sp${++ids}`;
    defs.push(make(id));
    return id;
  };
  /** What can be seen where it is painting: the picture, then each box that cuts what it holds. */
  let seen: Area = { x: 0, y: 0, w: view.width, h: view.height };
  /** Whether an area shows nowhere. A row that scrolls sideways holds most of its cards out of sight, and resvg's wasm
   *  stops for good on a clipped or faded group far outside the box it is cut to. */
  const outside = (a: Area): boolean =>
    a.x > seen.x + seen.w - 1 ||
    a.y > seen.y + seen.h - 1 ||
    a.x + a.w < seen.x + 1 ||
    a.y + a.h < seen.y + 1;
  const clip = (body: string, a: Area, c: Corners): string => {
    if (!body || outside(a)) return '';
    const id = define((i) => `<clipPath id="${i}">${shape(a, c)}/></clipPath>`);
    return `<g clip-path="url(#${id})">${body}</g>`;
  };

  /** A gradient over `a`, its line as long as CSS makes it for its angle. */
  const gradient = (g: Gradient, a: Area, alphaOnly = false): string => {
    const turn = (g.angle * Math.PI) / 180;
    const [dx, dy] = [Math.sin(turn), -Math.cos(turn)];
    const length = Math.abs(a.w * dx) + Math.abs(a.h * dy);
    const [cx, cy] = [a.x + a.w / 2, a.y + a.h / 2];
    const stops = g.stops.map((s, i) => {
      const px = lengthPx(s.at ?? undefined, { em: 16, page: 0, ch: 0, base: length });
      const at = px === null || !length ? i / (g.stops.length - 1) : px / length;
      const colour = alphaOnly ? '#ffffff' : hexOf(s.colour);
      return `<stop offset="${n2(at)}" stop-color="${colour}"${s.colour.a < 1 ? ` stop-opacity="${n2(s.colour.a)}"` : ''}/>`;
    });
    const [hx, hy] = [(dx * length) / 2, (dy * length) / 2];
    return define(
      (id) =>
        `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n2(cx - hx)}" y1="${n2(cy - hy)}" x2="${n2(cx + hx)}" y2="${n2(cy + hy)}">${stops.join('')}</linearGradient>`,
    );
  };

  const shadow = (s: Style, a: Area, c: Corners): string => {
    const value = s.get('box-shadow');
    if (!value || value === 'none') return '';
    let out = '';
    for (const one of splitTop(value, ',').reverse()) {
      const parts = splitTop(one.trim(), ' ').filter(Boolean);
      const at = parts.map((p) => lengthPx(p, { em: s.type.size, page: 0, ch: 0 }));
      const [x = 0, y = 0, blur = 0, grow = 0] = at.filter((v) => v !== null);
      const ground = parts.find((_, i) => at[i] === null);
      const colour = ground ? colourIn(ground, s) : s.colour;
      if (!colour || colour.a === 0) continue;
      const rings = blur > 0 ? SHADOW_RINGS : 1;
      for (let i = 0; i < rings; i++) {
        const by = grow + (blur > 0 ? blur * (0.5 - (i + 0.5) / rings) : 0);
        const ring = { x: a.x + x - by, y: a.y + y - by, w: a.w + by * 2, h: a.h + by * 2 };
        if (ring.w <= 0 || ring.h <= 0) continue;
        const round = c.map((r) => (r || blur ? Math.max(0, r + by) : 0)) as Corners;
        out += `${shape(ring, round)} ${fillOf({ ...colour, a: colour.a / rings })}/>`;
      }
    }
    return out;
  };

  /** A repeated pattern's ink (fills.ts `PATTERN_TILES`): its tile drawn in the ink's colour. */
  const pattern = (s: Style, a: Area, c: Corners): string | null => {
    const tile = s.vars.get('--ls-pat');
    const ground = s.colourOf('background-color');
    if (!s.get('mask-image')?.startsWith('url(') || !tile || !ground) return null;
    const size = parseFloat(s.vars.get('--ls-pat-size') ?? '') || 22;
    const svg = decodeURIComponent(tile.slice(tile.indexOf(',') + 1, tile.lastIndexOf('"')));
    const body = svg
      .slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg'))
      .replace(/#000/g, hexOf(ground));
    const id = define(
      (i) =>
        `<pattern id="${i}" patternUnits="userSpaceOnUse" x="${n2(a.x)}" y="${n2(a.y)}" width="${size}" height="${size}"><g fill="${hexOf(ground)}">${body}</g></pattern>`,
    );
    return `${shape(a, c)} fill="url(#${id})"${ground.a < 1 ? ` opacity="${n2(ground.a)}"` : ''}/>`;
  };

  const ground = (s: Style, a: Area, c: Corners): string => {
    const tiled = pattern(s, a, c);
    if (tiled !== null) return tiled;
    let out = '';
    const colour = s.colourOf('background-color');
    if (colour && colour.a > 0) out += `${shape(a, c)} ${fillOf(colour)}/>`;
    const image = s.get('background-image');
    if (!image || image === 'none') return out;
    for (const layer of splitTop(image, ',').reverse()) {
      const g = parseGradient(layer, s.colour);
      if (g) out += `${shape(a, c)} fill="url(#${gradient(g, a)})"/>`;
      else if (/^url\(["']?data:image\//.test(layer)) {
        const href = layer.slice(4, -1).replace(/^["']|["']$/g, '');
        out += clip(
          `<image x="${n2(a.x)}" y="${n2(a.y)}" width="${n2(a.w)}" height="${n2(a.h)}" preserveAspectRatio="xMidYMid slice" href="${escapeXml(href)}"/>`,
          a,
          c,
        );
      }
    }
    return out;
  };

  const borders = (s: Style, a: Area, c: Corners): string => {
    const b = bordersOf(s);
    const sides = ['top', 'right', 'bottom', 'left'] as const;
    if (sides.every((k) => b[k] === 0)) return '';
    const look = (k: (typeof sides)[number]) => {
      const colour = s.colourOf(`border-${k}-color`) ?? s.colour;
      const style = s.get(`border-${k}-style`);
      const dash =
        style === 'dashed'
          ? ` stroke-dasharray="${b[k] * 3} ${b[k] * 2}"`
          : style === 'dotted'
            ? ` stroke-dasharray="${b[k]} ${b[k]}"`
            : '';
      return colour.a === 0
        ? null
        : `${fillOf(colour, 'stroke')} stroke-width="${n2(b[k])}"${dash}`;
    };
    const top = look('top');
    if (sides.every((k) => b[k] === b.top && look(k) === top)) {
      if (top === null) return '';
      const half = b.top / 2;
      const mid = { x: a.x + half, y: a.y + half, w: a.w - b.top, h: a.h - b.top };
      return mid.w > 0 && mid.h > 0 ? `${shape(mid, inset(c, half))} fill="none" ${top}/>` : '';
    }
    const lines = {
      top: [a.x, a.y + b.top / 2, a.x + a.w, a.y + b.top / 2],
      right: [a.x + a.w - b.right / 2, a.y, a.x + a.w - b.right / 2, a.y + a.h],
      bottom: [a.x, a.y + a.h - b.bottom / 2, a.x + a.w, a.y + a.h - b.bottom / 2],
      left: [a.x + b.left / 2, a.y, a.x + b.left / 2, a.y + a.h],
    };
    return sides
      .map((k) => {
        const paint = b[k] ? look(k) : null;
        const [x1, y1, x2, y2] = lines[k].map(n2);
        return paint ? `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" ${paint}/>` : '';
      })
      .join('');
  };

  /** Words at a place, in `colour`: as outlines, or as SVG text when no face came to outline them in. */
  const words = (text: string, x: number, y: number, s: Style, colour: string): string => {
    const d = setter.path(text, x, y, s.type);
    if (d === '') return '';
    ink++;
    if (d !== null) return `<path ${colour} d="${d}"/>`;
    const { family, size, weight, spacing, italic } = s.type;
    return (
      `<text x="${n2(x)}" y="${n2(y)}" font-family="${escapeXml(family)}" font-size="${n2(size)}" font-weight="${weight}"` +
      `${spacing ? ` letter-spacing="${n2(spacing)}"` : ''}${italic ? ' font-style="italic"' : ''} ${colour}>${escapeXml(text)}</text>`
    );
  };

  const run = (r: Run, dx: number, dy: number): string => {
    const { style: s } = r;
    if (s.get('visibility') === 'hidden') return '';
    const [x, y] = [r.x + dx, r.y + dy];
    if (outside({ x, y: y - s.type.size, w: r.width, h: s.type.size * 1.5 })) return '';
    let out = words(r.text, x, y, s, fillOf(s.colour));
    if (s.underline !== 'none' && out) {
      const strike = s.underline === 'line-through';
      const thick = s.px('text-decoration-thickness') ?? Math.max(1, s.type.size / 16);
      const under = (s.px('text-underline-offset') ?? s.type.size * 0.1) + thick / 2;
      const at = strike ? y - s.type.size * 0.3 : y + under;
      const colour = s.colourOf('text-decoration-color') ?? s.colour;
      out += `<rect x="${n2(x)}" y="${n2(at)}" width="${n2(r.width)}" height="${n2(thick)}" ${fillOf(colour)}/>`;
    }
    return out;
  };

  /** A block that says what stands there and why it is not drawn, never a gap. */
  const labelled = (a: Area, lines: readonly string[], s: Style): string => {
    if (a.w < 1 || a.h < 1 || outside(a)) return '';
    const type = { ...s.type, size: NOTE_SIZE, weight: 600, spacing: 0, italic: false };
    const note = { ...s, type } as Style;
    const colour = `fill="${NOTE_INK}"`;
    const out = [
      `<rect x="${n2(a.x + 1)}" y="${n2(a.y + 1)}" width="${n2(Math.max(0, a.w - 2))}" height="${n2(Math.max(0, a.h - 2))}" fill="${NOTE_GROUND}" stroke="${NOTE_INK}" stroke-width="2" stroke-dasharray="8 6"/>`,
    ];
    const line = NOTE_SIZE * 1.4;
    let y = a.y + a.h / 2 - ((lines.length - 1) * line) / 2 + NOTE_SIZE * 0.35;
    if (a.h >= line * lines.length)
      for (const text of lines) {
        let shown = text;
        while (shown.length > 4 && setter.width(shown, type) > a.w - 16)
          shown = `${shown.slice(0, -2).trimEnd()}\u2026`;
        out.push(words(shown, a.x + (a.w - setter.width(shown, type)) / 2, y, note, colour));
        y += line;
      }
    ink++;
    return out.join('');
  };

  const picture = (n: BoxNode, frame: Area, c: Corners): string => {
    const a = inner(n, frame);
    const src = n.el.attrs.get('src') ?? '';
    const given = pictures.get(src);
    if (!given || 'missing' in given) {
      const why = given?.missing ?? 'it could not be read';
      const alt = n.el.attrs.get('alt')?.trim();
      missing.push(`${alt ? `"${alt}"` : 'a picture'}: ${why}`);
      return labelled(a, [alt ? `Picture: ${alt}` : 'Picture', `Not drawn: ${why}`], n.style);
    }
    ink++;
    const fit = n.style.get('object-fit') ?? 'fill';
    let [w, h] = [a.w, a.h];
    if (fit === 'cover' || fit === 'contain') {
      const by = [a.w / given.width, a.h / given.height] as const;
      const k = fit === 'cover' ? Math.max(...by) : Math.min(...by);
      [w, h] = [given.width * k, given.height * k];
    }
    const at = placeOf(n.style.get('object-position'), a.w - w, a.h - h);
    const image = `<image x="${n2(a.x + at.x)}" y="${n2(a.y + at.y)}" width="${n2(w)}" height="${n2(h)}" preserveAspectRatio="none" href="${escapeXml(outlinedPicture(given.href, setter))}"/>`;
    const cut = w > a.w + 0.01 || h > a.h + 0.01 || c.some((r) => r > 0);
    return cut ? clip(image, a, c) : image;
  };

  /** The room inside a leaf's padding. */
  const inner = (n: BoxNode, a: Area): Area => {
    const p = padsOf(n.style, a.w);
    return {
      x: a.x + p.left,
      y: a.y + p.top,
      w: Math.max(0, a.w - p.left - p.right),
      h: Math.max(0, a.h - p.top - p.bottom),
    };
  };

  const field = (n: BoxNode, a: Area): string => {
    const text = n.el.attrs.get('placeholder') ?? n.el.attrs.get('value') ?? '';
    const type = n.el.attrs.get('type');
    ink++;
    if (!text || type === 'checkbox' || type === 'radio') return '';
    const pads = padsOf(n.style, a.w);
    const m = setter.metrics(n.style.type);
    const line = n.style.get('line-height') ? n.style.line : n.style.type.size * 1.2;
    const y = a.y + pads.top + (line - m.ascent - m.descent) / 2 + m.ascent;
    const colour = n.el.tag === 'select' ? fillOf(n.style.colour) : `fill="${PLACEHOLDER}"`;
    return clip(words(text, a.x + pads.left, y, n.style, colour), a, [0, 0, 0, 0]);
  };

  const leaf = (n: BoxNode, a: Area, c: Corners): string => {
    switch (n.el.tag) {
      case 'svg': {
        ink++;
        const drawn = inlineSvg(n, setter, inner(n, a));
        return c.some((r) => r > 0) ? clip(drawn, a, c) : drawn;
      }
      case 'img':
        return picture(n, a, c);
      case 'input':
      case 'textarea':
      case 'select':
        return field(n, a);
      case 'iframe':
        return labelled(a, [`Embed: ${n.el.attrs.get('title') ?? 'a live page'}`], n.style);
      default:
        // A video plays only for a visitor: its poster is the picture beside it.
        return '';
    }
  };

  /** A transform about the box's middle (or its own origin), as SVG writes it. */
  const transformOf = (s: Style, a: Area): string => {
    const value = s.get('transform');
    if (!value || value === 'none') return '';
    const at = { em: s.type.size, page: 0, ch: 0 };
    const steps = [...value.matchAll(/([a-zA-Z]+)\(((?:[^()]|\([^()]*\))*)\)/g)].map(
      ([, name, arg]) => {
        const p = splitTop(arg!, ',').map((v) => v.trim());
        const x = (v?: string) => n2(lengthPx(v, { ...at, base: a.w }) ?? 0);
        const y = (v?: string) => n2(lengthPx(v, { ...at, base: a.h }) ?? 0);
        if (name === 'translate') return `translate(${x(p[0])} ${y(p[1])})`;
        if (name === 'translateX') return `translate(${x(p[0])} 0)`;
        if (name === 'translateY') return `translate(0 ${y(p[0])})`;
        if (name === 'rotate') return `rotate(${parseFloat(p[0]!) || 0})`;
        if (name === 'scale') return `scale(${p.map(Number).join(' ')})`;
        return '';
      },
    );
    const origin =
      s.get('transform-origin') === '0 0' ? [a.x, a.y] : [a.x + a.w / 2, a.y + a.h / 2];
    const [ox, oy] = origin.map(n2);
    return ` transform="translate(${ox} ${oy}) ${steps.join(' ')} translate(${-ox!} ${-oy!})"`;
  };

  const box = ({ box: b, x, y }: Placed): string => {
    const s = b.node.style;
    const opacity = s.px('opacity') ?? 1;
    if (opacity === 0) return '';
    const a = { x, y, w: b.w, h: b.h };
    const off = outside(a);
    const shown = !off && s.get('visibility') !== 'hidden';
    const c = cornersOf(s, a);
    let out = '';
    if (shown && a.w > 0 && a.h > 0) out += shadow(s, a, c) + ground(s, a, c);
    const cuts =
      !b.node.leaf &&
      /hidden|clip|auto|scroll/.test(`${s.get('overflow-x') ?? ''}${s.get('overflow-y') ?? ''}`);
    // A box out of sight that cuts what it holds shows none of it.
    if (off && cuts) return '';
    const around = seen;
    if (cuts) seen = overlap(seen, a);
    let held = shown && b.node.leaf ? leaf(b.node, a, c) : '';
    const kids = ordered(b.kids);
    const draw = (list: readonly Placed[]) =>
      list.map((k) => box({ ...k, x: k.x + x, y: k.y + y })).join('');
    held += draw(kids.under);
    for (const f of b.fragments) {
      const at = { x: f.x + x, y: f.y + y, w: f.w, h: f.h };
      const round = cornersOf(f.style, at);
      held += ground(f.style, at, round) + borders(f.style, at, round);
    }
    held += draw(kids.flow) + b.runs.map((r) => run(r, x, y)).join('') + draw(kids.over);
    seen = around;
    if (cuts && held) held = clip(held, a, c);
    held = off ? held : faded(s, a, held);
    out += held;
    if (shown && a.w > 0) out += borders(s, a, c);
    const filter = /grayscale\([^)]*\)/.exec(s.get('filter') ?? '')?.[0];
    const move = transformOf(s, a);
    if (off && (opacity < 1 || filter || move)) return '';
    if (out && (opacity < 1 || filter || move))
      out = `<g${opacity < 1 ? ` opacity="${n2(opacity)}"` : ''}${filter ? ` filter="${filter}"` : ''}${move}>${out}</g>`;
    return out;
  };

  /** Edges that fade out (a row that runs past its box), from a gradient mask. */
  const faded = (s: Style, a: Area, inner: string): string => {
    const g = inner ? parseGradient(s.get('mask-image') ?? '', s.colour) : null;
    if (!g) return inner;
    const fill = gradient(g, a, true);
    const id = define(
      (i) =>
        `<mask id="${i}" maskUnits="userSpaceOnUse" x="${n2(a.x)}" y="${n2(a.y)}" width="${n2(a.w)}" height="${n2(a.h)}">${shape(a, [0, 0, 0, 0])} fill="url(#${fill})"/></mask>`,
    );
    return `<g mask="url(#${id})">${inner}</g>`;
  };

  return {
    box,
    labelled,
    defs,
    missing,
    inked: () => ink,
  };
}

const colourIn = (word: string, s: Style): Rgba | null =>
  parseGradient(`linear-gradient(${word},${word})`, s.colour)?.stops[0]!.colour ?? null;

const overlap = (a: Area, b: Area): Area => {
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)];
  return {
    x,
    y,
    w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x),
    h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y),
  };
};

/** An `object-position` for the room over: a share of it across and down. */
function placeOf(value: string | undefined, dx: number, dy: number): { x: number; y: number } {
  const words = (value ?? '50% 50%').split(/\s+/);
  if (words.length === 1 && words[0] === 'top') return { x: dx / 2, y: 0 };
  const share = (w: string | undefined) => (w?.endsWith('%') ? parseFloat(w) / 100 : 0.5);
  return { x: dx * share(words[0]), y: dy * share(words[1]) };
}

/** What a box holds, back to front: under its words, in the flow, and over it. */
function ordered(kids: readonly Placed[]): { under: Placed[]; flow: Placed[]; over: Placed[] } {
  const z = (k: Placed) => Number(k.box.node.style.get('z-index') ?? 0) || 0;
  const lifted = (k: Placed) => {
    const p = k.box.node.style.get('position');
    return (!!p && p !== 'static') || z(k) !== 0;
  };
  const up = kids.filter(lifted).sort((a, b) => z(a) - z(b));
  return {
    under: up.filter((k) => z(k) < 0),
    flow: kids.filter((k) => !lifted(k)),
    over: up.filter((k) => z(k) >= 0),
  };
}
