// An SVG drawn as a PNG for the image gallery (liveworkspace/docs/specs/021-mcp/mcp.md "An SVG logo"). The gallery never
// stores an SVG: it can carry a script. So one an assistant uploads is read, a new drawing made of only what may be
// drawn (./allow.ts), its cost worked out at the size it will have (./cost.ts), and that drawing, never the file,
// handed to the renderer.
import { shrinkPng } from '../shrink/png';
import { allowed, serialised, type Allowed, type Shape } from './allow';
import { costOf, type View } from './cost';
import { familiesIn, type FontSource } from './fonts';
import { lengthOf, numbersOf } from './geometry';
import {
  SVG_DEFAULT_SIZE,
  SVG_MAX_BYTES,
  SVG_MAX_CPU_MS,
  SVG_MAX_MEMORY_BYTES,
  SVG_MAX_SIZE,
  SVG_MIN_SIZE,
} from './limits';
import { SvgRefusal } from './refusal';
import { parseSvg } from './xml';

export { SvgRefusal } from './refusal';
export type { FontSource } from './fonts';
export { SVG_DEFAULT_SIZE, SVG_MAX_BYTES, SVG_MAX_SIZE, SVG_MIN_SIZE } from './limits';

export type SvgTools = {
  renderPng: (
    svg: string,
    fonts: readonly Uint8Array[],
  ) => Promise<{ png: Uint8Array; width: number; height: number }>;
  drawnBox: (
    svg: string,
    fonts: readonly Uint8Array[],
  ) => Promise<{ x: number; y: number; width: number; height: number } | null>;
  fonts?: FontSource;
};

export type DrawnSvg = {
  png: Uint8Array;
  width: number;
  height: number;
  // What the person should know of it, in sentences: a font it was not drawn in, a part left out, a smaller size.
  notes: string[];
};

// The sizes tried, largest first, when nobody asked for one and the drawing is too much at the first.
const SMALLER = [SVG_DEFAULT_SIZE, 768, 512, 384, 256] as const;
// Coordinates past this are not a drawing's, and lose the renderer's single precision.
const UNITS_MAX = 10_000_000;

function textOf(bytes: Uint8Array): string {
  if (bytes.byteLength > SVG_MAX_BYTES)
    throw new SvgRefusal(
      'svg_too_large',
      `That SVG is ${(bytes.byteLength / (1024 * 1024)).toFixed(1)} MB; one is drawn up to ${SVG_MAX_BYTES / (1024 * 1024)} MB.`,
      'simplify it, or send a PNG of it',
    );
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new SvgRefusal(
      'svg_malformed',
      'That SVG can’t be read: it is not UTF-8 text.',
      'save it as UTF-8, or send a PNG of it',
    );
  }
  // oxlint-disable-next-line no-control-regex -- finding the characters XML does not allow is what this is for
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(text))
    throw new SvgRefusal(
      'svg_malformed',
      'That SVG can’t be read: it has characters XML does not allow.',
      'export the SVG again, or send a PNG of it',
    );
  return text;
}

type Frame = { x: number; y: number; width: number; height: number };

// The namespace is written here, whatever the file said: SVG's, and no other.
const written = (root: Shape, unseen?: ReadonlySet<Shape>) =>
  serialised(root, unseen).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');

// Whether a PNG shows nothing at all.
async function isBlank(png: Uint8Array): Promise<boolean> {
  const small = await shrinkPng(png, { width: 128, height: 128 }, 1);
  return !small || small.data.every((v, i) => (i & 3) !== 3 || v === 0);
}

const blank = (left: readonly string[]): never => {
  throw new SvgRefusal(
    'svg_blank',
    left.length > 0
      ? `That SVG draws nothing without what may not be drawn: ${left.join(', ')}.`
      : 'That SVG draws nothing: the picture came out empty.',
    'send a PNG of it',
  );
};

const badSize = (what: string): never => {
  throw new SvgRefusal(
    'svg_no_size',
    `That SVG can’t be drawn: ${what}.`,
    'give it a viewBox with a width and a height above zero',
  );
};

// The box of its own units the drawing shows, and the shape of the picture it asks to be; null when it says neither.
function framed(drawing: Allowed): { view: Frame; width: number; height: number } | null {
  const { attrs } = drawing.root;
  const given = attrs.get('viewBox');
  let view: Frame | null = null;
  if (given !== undefined) {
    const v = numbersOf(given);
    if (v.length !== 4) badSize('its viewBox is not four numbers');
    const [x, y, width, height] = v as [number, number, number, number];
    if (!(width > 0) || !(height > 0)) badSize('its viewBox has no width or height');
    if (v.some((n) => !Number.isFinite(n) || Math.abs(n) > UNITS_MAX))
      badSize('its viewBox is too large');
    view = { x, y, width, height };
  }
  const side = (name: 'width' | 'height'): number | null => {
    const value = attrs.get(name);
    if (value === undefined) return null;
    const n = lengthOf(value);
    // A percentage is of a page it is not on.
    if (n === null) return null;
    if (!(n > 0)) badSize(`its ${name} is not above zero`);
    if (n > UNITS_MAX) badSize(`its ${name} is too large`);
    return n;
  };
  const [w, h] = [side('width'), side('height')];
  if (view) {
    const width = w ?? (h === null ? view.width : (h * view.width) / view.height);
    const height = h ?? (w === null ? view.height : (w * view.height) / view.width);
    return { view, width, height };
  }
  return w !== null && h !== null
    ? { view: { x: 0, y: 0, width: w, height: h }, width: w, height: h }
    : null;
}

// Where the view lands on a picture of these pixels, by its preserveAspectRatio.
function placed(view: Frame, width: number, height: number, aspect: string | undefined): View {
  const [sx, sy] = [width / view.width, height / view.height];
  if (aspect?.trim().startsWith('none'))
    return { width, height, matrix: [sx, 0, 0, sy, -view.x * sx, -view.y * sy] };
  const scale = aspect?.includes('slice') ? Math.max(sx, sy) : Math.min(sx, sy);
  const share = (axis: 'x' | 'Y') =>
    aspect?.includes(`${axis}Min`) ? 0 : aspect?.includes(`${axis}Max`) ? 1 : 0.5;
  const x = (width - view.width * scale) * share('x') - view.x * scale;
  const y = (height - view.height * scale) * share('Y') - view.y * scale;
  return { width, height, matrix: [scale, 0, 0, scale, x, y] };
}

/** The drawing at `size` pixels on its longest side (1024 when not given), or an SvgRefusal saying why not. */
export async function drawSvg(
  bytes: Uint8Array,
  tools: SvgTools,
  size?: number,
): Promise<DrawnSvg> {
  if (
    size !== undefined &&
    !(Number.isInteger(size) && size >= SVG_MIN_SIZE && size <= SVG_MAX_SIZE)
  )
    throw new SvgRefusal(
      'svg_bad_size',
      `size is the longest side in pixels, a whole number from ${SVG_MIN_SIZE} to ${SVG_MAX_SIZE}.`,
      `leave size out for ${SVG_DEFAULT_SIZE}`,
    );
  const drawing = allowed(parseSvg(textOf(bytes)));
  const { root, leftOut } = drawing;
  const notes: string[] = [];

  const families = familiesIn(root);
  const faces =
    (families.length > 0 && (await tools.fonts?.(families))) || new Map<string, Uint8Array[]>();
  const fonts = [...faces.values()].flat();
  const swapped = families.filter((f) => !faces.get(f)?.length);

  let frame = framed(drawing);
  if (!frame) {
    // It states no size: what it draws is its size, found by a parse whose cost is bounded at the smallest first.
    fitting(
      drawing,
      { x: 0, y: 0, width: 100, height: 100 },
      [SMALLER[0]],
      undefined,
      SVG_DEFAULT_SIZE,
    );
    const box = await tools.drawnBox(written(root), fonts);
    if (
      !box ||
      !(box.width > 0) ||
      !(box.height > 0) ||
      Math.max(box.width, box.height) > UNITS_MAX
    )
      return badSize('it states no size, and draws nothing to take one from');
    frame = { view: box, width: box.width, height: box.height };
  }
  const { view, width, height } = frame;
  const aspect = root.attrs.get('preserveAspectRatio');
  const picked = fitting(drawing, view, size === undefined ? SMALLER : [size], aspect, size, {
    width,
    height,
  });

  root.attrs.set('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`);
  root.attrs.set('width', String(picked.width));
  root.attrs.set('height', String(picked.height));
  for (const name of ['x', 'y', 'transform']) root.attrs.delete(name);
  root.attrs.delete('id');
  const left = [...leftOut];
  // The whole of it lies off the picture.
  if (picked.unseen.has(root)) return blank(left);
  let drawn: Awaited<ReturnType<SvgTools['renderPng']>>;
  try {
    drawn = await tools.renderPng(written(root, picked.unseen), fonts);
  } catch (err) {
    console.warn('[pictures] svg render failed', { err: String(err) });
    throw new SvgRefusal(
      'svg_not_drawn',
      'That SVG could not be drawn: the renderer refused it.',
      'export the SVG again, or send a PNG of it',
    );
  }
  if (await isBlank(drawn.png)) return blank(left);

  notes.push(`Drawn from the SVG as a PNG of ${drawn.width} x ${drawn.height} pixels.`);
  if (size === undefined && picked.size < SVG_DEFAULT_SIZE)
    notes.push(`It is too complex to draw larger than ${picked.size} pixels a side.`);
  if (swapped.length > 0)
    notes.push(
      `Its text is set in ${swapped.join(', ')}, which is not a font this server has, so it was drawn in Inter: turn the text to outlines and upload it again to keep its letters.`,
    );
  if (left.length > 0) notes.push(`Left out of the drawing: ${left.join(', ')}.`);
  return { png: drawn.png, width: drawn.width, height: drawn.height, notes };
}

// The first of `sizes` the drawing is within its limits at, as whole pixels; refused when none is.
function fitting(
  drawing: Allowed,
  view: Frame,
  sizes: readonly number[],
  aspect: string | undefined,
  asked: number | undefined,
  shape: { width: number; height: number } = view,
): { size: number; width: number; height: number; unseen: Set<Shape> } {
  const longest = Math.max(shape.width, shape.height);
  for (const size of sizes) {
    const width = Math.max(1, Math.round((shape.width / longest) * size));
    const height = Math.max(1, Math.round((shape.height / longest) * size));
    const cost = costOf(drawing, placed(view, width, height, aspect));
    if (cost.ms <= SVG_MAX_CPU_MS && cost.bytes <= SVG_MAX_MEMORY_BYTES)
      return { size, width, height, unseen: cost.unseen };
  }
  const smaller = asked !== undefined && asked > SVG_MIN_SIZE * 2;
  throw new SvgRefusal(
    'svg_too_complex',
    `That SVG is too complex to draw${asked === undefined ? '' : ` at ${asked} pixels`}: its layers, filters and overlapping shapes would take too long or too much memory.`,
    smaller
      ? 'ask for a smaller size, simplify it, or send a PNG of it'
      : 'simplify it, or send a PNG of it',
  );
}
