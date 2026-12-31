// What an SVG may hold to be drawn (liveworkspace/docs/specs/021-mcp/mcp.md "An SVG logo"): a list of what is let through,
// never of what is kept out. The file is read into elements (./xml.ts), its styles written onto them (./css.ts), and a
// new drawing made of the elements, attributes and values named here; nothing else of the file reaches the renderer.
import { imageDimensions, sniffImageType } from '@liveworkspace/media';
import { numbersOf, pathOutline, transformOf } from './geometry';
import { applyStyles, rulesOf, type Declaration } from './css';
import { SVG_MAX_PICTURE_PIXELS, SVG_MAX_TEXT } from './limits';
import { SvgRefusal } from './refusal';
import type { SvgElement } from './xml';

/** An element let through. Its style wins over its attributes, as in SVG. */
export type Shape = {
  tag: string;
  attrs: Map<string, string>;
  style: Map<string, string>;
  children: (Shape | string)[];
  // An embedded picture's pixels.
  pixels?: number;
  // A filter step that is not drawn here: the drawing is refused if anything uses the filter.
  undrawn?: string;
};

export type Allowed = {
  root: Shape;
  byId: Map<string, Shape>;
  // What was in the file and is not in the drawing, in words.
  leftOut: Set<string>;
};

const words = (list: string) => new Set(list.split(' '));

const ELEMENTS = words(
  'svg g defs symbol use switch path rect circle ellipse line polyline polygon text tspan textPath linearGradient ' +
    'radialGradient stop pattern mask clipPath marker image filter',
);
// Filter steps whose cost is in line with their pixels. The others read outside the file (feImage) or cost far more
// than they show (turbulence, morphology, convolution, lighting, displacement).
const FILTER_STEPS = words(
  'feGaussianBlur feOffset feBlend feColorMatrix feComposite feFlood feMerge feMergeNode feDropShadow ' +
    'feComponentTransfer feFuncR feFuncG feFuncB feFuncA',
);
const TEXT = words('text tspan textPath');

const GEOMETRY = words(
  'id x y width height cx cy r rx ry x1 y1 x2 y2 fx fy fr d points transform viewBox preserveAspectRatio offset ' +
    'gradientUnits gradientTransform spreadMethod patternUnits patternContentUnits patternTransform maskUnits ' +
    'maskContentUnits clipPathUnits markerUnits markerWidth markerHeight refX refY orient dx dy rotate textLength ' +
    'lengthAdjust startOffset filterUnits primitiveUnits in in2 result type values stdDeviation edgeMode mode operator ' +
    'k1 k2 k3 k4 tableValues slope intercept amplitude exponent',
);
const PROPERTIES = words(
  'fill fill-opacity fill-rule stroke stroke-opacity stroke-width stroke-linecap stroke-linejoin stroke-miterlimit ' +
    'stroke-dasharray stroke-dashoffset opacity color stop-color stop-opacity display visibility overflow clip-rule ' +
    'clip-path mask filter marker-start marker-mid marker-end font font-family font-size font-style font-weight ' +
    'font-stretch font-variant letter-spacing word-spacing text-anchor text-decoration dominant-baseline ' +
    'alignment-baseline baseline-shift writing-mode text-rendering shape-rendering image-rendering paint-order ' +
    'mix-blend-mode isolation flood-color flood-opacity color-interpolation-filters transform',
);
// The properties that name another element of the file, with url(#id).
const LINKS = words('fill stroke clip-path mask filter marker-start marker-mid marker-end');
// The elements whose href names another element of the file.
const REFERS = words('use textPath linearGradient radialGradient pattern filter');

export const LEFT_OUT = {
  script: 'a script',
  html: 'HTML (a foreignObject)',
  outside: 'something kept outside the file',
  animation: 'its animation (it is drawn still)',
  media: 'sound or video',
  picture: 'an embedded picture that is not PNG, JPEG or GIF',
  effect: 'a CSS filter effect',
} as const;

const DROPPED: Readonly<Record<string, keyof typeof LEFT_OUT>> = {
  script: 'script',
  handler: 'script',
  listener: 'script',
  foreignObject: 'html',
  animate: 'animation',
  animateColor: 'animation',
  animateMotion: 'animation',
  animateTransform: 'animation',
  set: 'animation',
  audio: 'media',
  video: 'media',
  iframe: 'html',
};

/** The id a `url(#id)` names, with whatever follows it (a fallback colour); null for any other url. */
export function linkOf(value: string): { id: string; rest: string } | null {
  const text = value.trim();
  if (!/^url\(/i.test(text)) return null;
  const close = text.indexOf(')');
  if (close < 0) return null;
  let inner = text.slice(4, close).trim();
  const quote = inner[0];
  if (quote === '"' || quote === "'") {
    if (inner.length < 2 || !inner.endsWith(quote)) return null;
    inner = inner.slice(1, -1).trim();
  }
  return inner.length > 1 && inner[0] === '#'
    ? { id: inner.slice(1), rest: text.slice(close + 1).trim() }
    : null;
}

const hasUrl = (value: string) => /url\s*\(/i.test(value);

// An embedded picture as a data: URL of the type its bytes are; null for one not drawn, or over the pixels left.
function embedded(href: string, left: number): { href: string; pixels: number } | null {
  const comma = href.indexOf(',');
  if (comma < 0 || !/;base64$/i.test(href.slice(0, comma).trim())) return null;
  const base64 = href.slice(comma + 1).replace(/\s+/g, '');
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  const type = sniffImageType(bytes);
  if (!type || type === 'image/webp') return null;
  const size = imageDimensions(bytes, type);
  if (!size) return null;
  const pixels = size.width * size.height;
  if (pixels > left)
    throw new SvgRefusal(
      'svg_too_complex',
      `That SVG is too complex to draw: the pictures inside it are over ${SVG_MAX_PICTURE_PIXELS / 1_000_000} megapixels.`,
      'upload those pictures themselves, or send a PNG of it',
    );
  return { href: `data:${type};base64,${base64}`, pixels };
}

/** The drawing made of what `source` holds that may be drawn. */
export function allowed(source: SvgElement): Allowed {
  const leftOut = new Set<string>();
  const byId = new Map<string, Shape>();
  const leave = (what: keyof typeof LEFT_OUT) => leftOut.add(LEFT_OUT[what]);

  const styles = new Map<SvgElement, readonly Declaration[]>();
  const sheets: string[] = [];
  const findSheets = (el: SvgElement) => {
    for (const child of el.children) {
      if (typeof child === 'string') continue;
      if (child.name === 'style')
        sheets.push(child.children.filter((c) => typeof c === 'string').join(''));
      else findSheets(child);
    }
  };
  findSheets(source);
  if (sheets.some((css) => /@(?:import|font-face)/i.test(css))) leave('outside');
  applyStyles(source, rulesOf(sheets.join('\n')), (el, all) => styles.set(el, all));

  // A property's value, or null when it may not be drawn with.
  const checked = (name: string, value: string): string | null => {
    // Written as the one matrix it comes to, so the renderer places it where its cost was worked out.
    if (/transform$/i.test(name)) {
      const m = transformOf(value);
      return m ? `matrix(${m.join(' ')})` : null;
    }
    // An escape could spell a url that no check here would see.
    if (value.includes('\\') || /var\s*\(/i.test(value)) return null;
    if (hasUrl(value)) {
      const link = LINKS.has(name) ? linkOf(value) : null;
      if (!link || hasUrl(link.rest)) {
        leave('outside');
        return null;
      }
      return `url(#${link.id})${link.rest ? ` ${link.rest}` : ''}`;
    }
    if (name === 'filter' && value !== 'none') {
      leave('effect');
      return null;
    }
    return value;
  };

  let letters = 0;
  let pictures = 0;

  const shapeOf = (el: SvgElement, inText: boolean, inFilter: boolean): Shape | null => {
    const name = el.name;
    if (name === null) return null;
    const why = DROPPED[name];
    if (why) {
      leave(why);
      return null;
    }
    // A link draws what is inside it, and leads nowhere.
    const tag = name === 'a' ? (inText ? 'tspan' : 'g') : name;
    const shape: Shape = { tag, attrs: new Map(), style: new Map(), children: [] };
    if (inFilter ? !FILTER_STEPS.has(tag) : !ELEMENTS.has(tag)) {
      if (!inFilter || !/^fe[A-Z]/.test(tag)) return null;
      return { ...shape, undrawn: tag };
    }
    for (const [key, value] of el.attrs) {
      if (/^on/i.test(key)) leave('script');
      // A path is drawn as far as it is well formed, as SVG has it.
      else if (key === 'd') shape.attrs.set(key, value.slice(0, pathOutline(value).sound));
      else if (key === 'points') shape.attrs.set(key, numbersOf(value).join(' '));
      else if (GEOMETRY.has(key) && !/transform$/i.test(key)) shape.attrs.set(key, value);
      else if (GEOMETRY.has(key) || PROPERTIES.has(key)) {
        const kept = checked(key, value.trim());
        if (kept !== null) shape.attrs.set(key, kept);
      }
    }
    for (const { name: key, value } of styles.get(el) ?? []) {
      const names = key === 'marker' ? ['marker-start', 'marker-mid', 'marker-end'] : [key];
      for (const one of names) {
        const kept = PROPERTIES.has(one) ? checked(one, value) : null;
        if (kept === null) continue;
        // Set last, so it is written after what it overrides (`font`, then `font-size`).
        shape.style.delete(one);
        shape.style.set(one, kept);
      }
    }
    const href = el.attrs.get('href')?.trim();
    if (href !== undefined && tag === 'image') {
      const picture = /^data:/i.test(href)
        ? embedded(href, SVG_MAX_PICTURE_PIXELS - pictures)
        : null;
      if (!picture) {
        leave(/^data:/i.test(href) ? 'picture' : 'outside');
        return null;
      }
      pictures += picture.pixels;
      shape.attrs.set('href', picture.href);
      shape.pixels = picture.pixels;
    } else if (href !== undefined && REFERS.has(tag)) {
      if (href.length > 1 && href[0] === '#') shape.attrs.set('href', href);
      else {
        leave('outside');
        if (tag === 'use') return null;
      }
    }
    // The first of two with one id is the one it names, here and in what is written.
    const id = shape.attrs.get('id');
    if (id !== undefined) {
      if (byId.has(id)) shape.attrs.delete('id');
      else byId.set(id, shape);
    }
    const text = TEXT.has(tag);
    for (const child of el.children) {
      if (typeof child !== 'string') {
        const made = shapeOf(child, text, inFilter || tag === 'filter');
        if (made) shape.children.push(made);
      } else if (text) {
        letters += child.length;
        if (letters > SVG_MAX_TEXT)
          throw new SvgRefusal(
            'svg_too_complex',
            `That SVG is too complex to draw: it has more than ${SVG_MAX_TEXT.toLocaleString('en')} letters of text.`,
            'simplify it, or send a PNG of it',
          );
        shape.children.push(child);
      }
    }
    return shape;
  };
  return { root: shapeOf(source, false, false)!, byId, leftOut };
}

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\n': '&#10;',
  '\t': '&#9;',
  '\r': '&#13;',
};
const escaped = (value: string) => value.replace(/[&<>"\n\t\r]/g, (c) => ESCAPES[c]!);
// A style value that could end its declaration or open a rule is not one this reads; it is left out.
const plain = (value: string) => !/[;{}]/.test(value);

/** The drawing written out, from its own elements alone; those `unseen` as definitions, which are not drawn. */
export function serialised(shape: Shape, unseen: ReadonlySet<Shape> = new Set()): string {
  const style = Array.from(shape.style)
    .filter(([, value]) => plain(value))
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
  const attrs =
    Array.from(shape.attrs, ([name, value]) => ` ${name}="${escaped(value)}"`).join('') +
    (style ? ` style="${escaped(style)}"` : '');
  const inside = shape.children
    .map((c) => (typeof c === 'string' ? escaped(c) : c.undrawn ? '' : serialised(c, unseen)))
    .join('');
  const all = `<${shape.tag}${attrs}${inside ? `>${inside}</${shape.tag}>` : '/>'}`;
  return unseen.has(shape) ? `<defs>${all}</defs>` : all;
}
