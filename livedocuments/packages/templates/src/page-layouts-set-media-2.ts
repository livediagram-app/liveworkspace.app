// The Media infographic layouts, part two (Work Tracker 1743; docs/specs/007-editor/pages-mode.md "Media
// infographics"): Product Shot, Photo Gallery and Captioned Photo, on the parts in page-layouts-set-media.ts.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { accentNumber, hairline, labelledFact, labelPx, muted, tagPill } from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, footBlock } from './page-layouts-set-content';
import { accentPill } from './page-layouts-set-highlights';
import { at, marker, photo, scrimChip } from './page-layouts-set-media';

// ---------- Product Shot: one product sold by its picture.

export const PRODUCT = {
  header: ['Halden Kitchen · Spring range', 'New in'] as const,
  name: 'Pour-Over Kettle',
  price: '£64',
  line: 'A gooseneck spout for a slow, even pour. Brushed steel, made to last.',
  specs: [
    ['Holds', '1 litre'],
    ['Boils in', '3 minutes'],
    ['Guarantee', '10 years'],
  ] as const,
  buy: 'halden.co/kettle · Free delivery over £40',
};

/** The product's photo, filling a frame shaped to a product photo (about square, `cover`, the kit's frame): a normal photo
 *  fills it edge to edge with no bands, and a cut-out (Remove Background) shows on the page's own surface, as close to
 *  whole as a frame that shape allows. Never `contain`: the canvas draws white under a picture that is not a cut-out, so
 *  `contain` puts white bands round a normal photo, which read as broken on a dark page. */
function productPhoto(k: Kit, x: number, y: number, w: number, h: number): Element {
  return photo(k, x, y, w, h);
}

/** The price in an accent pill at (x, y), `units` tall type, wide enough for it. */
function pricePill(k: Kit, x: number, y: number, units: number) {
  const px = labelPx(k, units);
  const w = Math.ceil(PRODUCT.price.length * px * 0.66 + k.u * 7);
  return tagPill(k, 'accent', x, y, w, px * 1.9, PRODUCT.price, { textSize: px });
}

/** Product Shot: a header line, the product's photo, its name set large beside its price in an accent pill, a line on
 *  it, three labelled specs and where to buy. */
export function productShotPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...PRODUCT.header);
  const photoTop = u * 12;
  if (shape === 'wide') {
    // The photo down the left, about square; the name, price, line, specs and where to buy down the right.
    const side = Math.min(H - photoTop, W * 0.5);
    const rx = side + u * 6;
    const rw = W - rx;
    const name = block(k, rx, photoTop, rw, PRODUCT.name, bold(k, 6.6));
    const price = pricePill(k, rx, below(k, name) + u * 3, 4);
    const line = muted(
      block(k, rx, below(k, name) + u * 6 + price.height, rw, PRODUCT.line, type(k, 3.1)),
    );
    const buy = footBlock(k, rx, rw, PRODUCT.buy, bold(k, 2.8));
    const pitch = u * 11.5;
    const specsY = buy.y - k.box.y - u * 5 - pitch * PRODUCT.specs.length + u * 1;
    return [
      ...top,
      productPhoto(k, 0, photoTop, side, H - photoTop),
      name,
      price,
      // The line only where it ends clear of the specs.
      ...(below(k, line) + u * 3 <= specsY - u * 3.5 ? [line] : []),
      hairline(k, rx, specsY - u * 3.5, rw),
      ...PRODUCT.specs.flatMap(([label, value], i) =>
        labelledFact(k, rx, specsY + i * pitch, rw, label, value),
      ),
      buy,
    ];
  }
  if (shape === 'square') {
    // The photo square at the top left with the name, price and line beside it; the specs across the page under them
    // and where to buy at the foot.
    const buy = footBlock(k, 0, W, PRODUCT.buy, bold(k, 2.8));
    const specsY = buy.y - k.box.y - u * 13;
    const side = Math.min(W * 0.56, specsY - u * 8 - photoTop);
    const rx = side + u * 6;
    const rw = W - rx;
    const name = block(k, rx, photoTop, rw, PRODUCT.name, bold(k, 6));
    const price = pricePill(k, rx, below(k, name) + u * 3, 3.8);
    const lineY = below(k, name) + u * 6 + price.height;
    const line = muted(block(k, rx, lineY, rw, PRODUCT.line, type(k, 3)));
    // The line only where it ends beside the photo.
    const fits = below(k, line) <= photoTop + side;
    return [
      ...top,
      productPhoto(k, 0, photoTop, side, side),
      name,
      price,
      ...(fits ? [line] : []),
      ...facts(k, 0, specsY, W, PRODUCT.specs, 2.9),
      buy,
    ];
  }
  const roomy = H / u >= 140;
  const buy = footBlock(k, 0, W, PRODUCT.buy, bold(k, 3));
  const specsY = H - buy.height - u * 15;
  const line = muted(block(k, 0, 0, W * 0.9, PRODUCT.line, type(k, roomy ? 3.5 : 3.3)));
  const lineY = specsY - u * 9 - line.height;
  const pill = pricePill(k, 0, 0, 4.6);
  const name = block(k, 0, 0, W - pill.width - u * 6, PRODUCT.name, bold(k, roomy ? 7.6 : 7));
  const nameY = lineY - u * 3 - name.height;
  // The photo about square: across the page where the room is that shape, else centred in it, no wider than 4:3 and
  // no taller than square.
  const room = nameY - u * 6 - photoTop;
  const ph = Math.min(room, W);
  const pw = Math.min(W, ph * (4 / 3));
  return [
    ...top,
    productPhoto(k, (W - pw) / 2, photoTop + (room - ph) / 2, pw, ph),
    at(k, name, nameY),
    {
      ...pill,
      x: Math.round(k.box.x + W - pill.width),
      y: Math.round(k.box.y + nameY + (name.height - pill.height) / 2),
    },
    at(k, line, lineY),
    ...facts(k, 0, specsY, W, PRODUCT.specs),
    buy,
  ];
}

// ---------- Photo Gallery: photos of equal standing, one picked.

export const GALLERY = {
  header: ['Wild Bristol Photo Prize', '2026 winners'] as const,
  title: 'The winners',
  pick: 'Overall winner',
  top: ['Fox at Temple Meads', 'Ellie Shaw'] as const,
  more: [
    ['Birds', 'Kingfisher, Snuff Mills', 'Tom Reid'],
    ['City', 'Gulls over the harbour', 'Asha Patel'],
    ['Under 16', 'Frogspawn', 'Leo Grant, aged 12'],
  ] as const,
};

/** A photo's caption: its title in bold and who took it, quieter, from (x, y). Returns them and where they end. */
function credit(
  k: Kit,
  x: number,
  y: number,
  w: number,
  title: string,
  who: string,
  units: number,
  lines = 1,
) {
  // `lines`: room for a title this many lines long, where a narrow caption's longer title would wrap.
  const t = block(k, x, y, w, title, bold(k, units), lines);
  const p = muted(block(k, x, below(k, t), w, who, type(k, units * 0.85)));
  return { els: [t, p], end: below(k, p) };
}

/** The three more photos in a row from `y`, each `ph` tall with its category on a scrim chip, its title and who took
 *  it under it. Returns them and where they end. */
function galleryRow(k: Kit, y: number, w: number, ph: number, units: number) {
  const { u } = k;
  const gap = u * 4;
  const cw = (w - gap * 2) / 3;
  let end = y;
  const els = GALLERY.more.flatMap(([cat, title, who], i) => {
    const cx = i * (cw + gap);
    const cap = credit(k, cx, y + ph + u * 2, cw, title, who, units, 2);
    end = Math.max(end, cap.end);
    return [photo(k, cx, y, cw, ph), ...scrimChip(k, cx + u * 2, y + u * 2, cat, 2.3), ...cap.els];
  });
  return { els, end };
}

/** The three more photos down a column from `y` to `end`, each a photo with its category, title and who took it
 *  beside it. */
function galleryColumn(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  units: number,
): Element[] {
  const { u } = k;
  const gap = u * 4;
  const rowH = (end - y - gap * 2) / 3;
  const phW = w * 0.5;
  const tx = x + phW + u * 4;
  return GALLERY.more.flatMap(([cat, title, who], i) => {
    const ry = y + i * (rowH + gap);
    return [
      photo(k, x, ry, phW, rowH),
      kicker(k, tx, ry, x + w - tx, cat),
      ...credit(k, tx, ry + u * 6, x + w - tx, title, who, units, 2).els,
    ];
  });
}

/** The picked photo with its accent pill. */
function pickedPhoto(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  const { u } = k;
  const pill = accentPill(k, x + u * 3, y + u * 3, GALLERY.pick);
  return [photo(k, x, y, w, h, [x, y + u * 3 + pill.height, w, h - u * 3 - pill.height]), pill];
}

/** Photo Gallery: a header line, the title, the picked photo large with an accent pill and its caption, and three
 *  more photos, each with its category, title and who took it. */
export function photoGalleryPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...GALLERY.header);
  if (shape !== 'tall') {
    // The title and picked photo down the left; the three down the right, each beside its caption.
    const square = shape === 'square';
    const colW = W * (square ? 0.5 : 0.46);
    const rx = colW + u * 5;
    const title = block(k, 0, u * 11, colW, GALLERY.title, bold(k, square ? 6 : 6.6));
    const cap = credit(k, 0, 0, colW, ...GALLERY.top, square ? 3.4 : 3.6);
    const capY = H - cap.end;
    const py = below(k, title) + u * 4;
    return [
      ...top,
      title,
      ...pickedPhoto(k, 0, py, colW, capY - u * 2.5 - py),
      ...cap.els.map((el) => at(k, el, capY + el.y - k.box.y)),
      ...galleryColumn(k, rx, u * 11, W - rx, H, square ? 2.8 : 3.2),
    ];
  }
  const roomy = H / u >= 140;
  const title = block(k, 0, u * 11, W, GALLERY.title, bold(k, roomy ? 8 : 7.2));
  const py = below(k, title) + u * 4;
  const units = roomy ? 3.3 : 3.1;
  const ph = ((W - u * 8) / 3) * 0.8;
  const rowY = H - galleryRow(k, 0, W, ph, units).end;
  const cap = credit(k, 0, 0, W, ...GALLERY.top, roomy ? 4.2 : 3.9);
  const capY = rowY - u * 6 - cap.end;
  return [
    ...top,
    title,
    ...pickedPhoto(k, 0, py, W, capY - u * 2.5 - py),
    ...cap.els.map((el) => at(k, el, capY + el.y - k.box.y)),
    ...galleryRow(k, rowY, W, ph, units).els,
  ];
}

// ---------- Captioned Photo: one photo explained up close.

export const CAPTIONED = {
  header: ['Ashby Botanic Garden · Temperate House', 'Reopened 2026'] as const,
  credit: 'Photo: Kit Morgan, March 2026',
  title: '15,000 panes later',
  caption:
    'The largest Victorian glasshouse in the county, taken down to its iron frame and rebuilt by hand.',
  kicker: 'What you are looking at',
  parts: [
    ['The 1862 iron frame', 'Every rib cleaned back to bare metal.'],
    ['15,000 new panes', 'Each one cut to fit its own frame.'],
    ['The Chilean wine palm', 'Planted in 1846: older than the house.'],
  ] as const,
  // Where each marker sits on the photo, as shares of its width and height.
  spots: [
    [0.22, 0.24],
    [0.62, 0.42],
    [0.38, 0.72],
  ] as const,
};

// The room between the caption and the key under it, and the smallest type the key is set in, in units.
const KEY_GAP = 3;
const KEY_MIN_UNITS = 2.4;

/** The photo with its three markers on it, and the credit under it. Returns them and where they end. */
function markedPhoto(k: Kit, x: number, y: number, w: number, h: number) {
  const { u } = k;
  const d = u * 6.5;
  const cr = muted(block(k, x, 0, w, CAPTIONED.credit, type(k, 2.4)));
  const ph = h - cr.height - u * 1.5;
  return [
    photo(k, x, y, w, ph, [x, y + ph * 0.5 - u * 6, w, u * 12]),
    ...CAPTIONED.spots.map(([sx, sy], i) => marker(k, x + w * sx, y + ph * sy, d, String(i + 1))),
    at(k, cr, y + ph + u * 1.5),
  ];
}

/** The key: a kicker over three rows under hairlines, each its marker's number in an accent disc, the part in bold and
 *  a quiet line, from `y`, `pitch` apart. */
function key(k: Kit, x: number, y: number, w: number, pitch: number, units: number): Element[] {
  const { u } = k;
  const d = u * units * 1.9;
  return [
    kicker(k, x, y, w, CAPTIONED.kicker),
    ...CAPTIONED.parts.flatMap(([part, line], i) => {
      const ry = y + u * 6.5 + i * pitch;
      const tx = x + d + u * 3.5;
      const p = block(k, tx, ry + u * 2, x + w - tx, part, bold(k, units));
      return [
        hairline(k, x, ry, w),
        accentNumber(k, x, ry + u * 2, d, String(i + 1)),
        p,
        muted(block(k, tx, below(k, p), x + w - tx, line, type(k, units * 0.88))),
      ];
    }),
  ];
}

/** The key's row pitch at `units` in a column `w` wide (its tallest row and a gap, at least `min`), and how tall the key
 *  is, so it can be set to end at the page's foot. */
function keyFit(k: Kit, w: number, units: number, min: number) {
  const { u } = k;
  const tx = units * 1.9 * u + u * 3.5;
  const rowH = Math.max(
    ...CAPTIONED.parts.map(([part, line]) => {
      const p = block(k, tx, 0, w - tx, part, bold(k, units));
      return u * 2 + p.height + block(k, tx, 0, w - tx, line, type(k, units * 0.88)).height;
    }),
  );
  const pitch = Math.max(min, rowH + u * 2.5);
  return { pitch, h: u * 6.5 + pitch * (CAPTIONED.parts.length - 1) + rowH };
}

/** Captioned Photo: a header line, the photo large with three numbered markers, its credit, the title, a caption and
 *  the key to the markers. */
export function captionedPhotoPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...CAPTIONED.header);
  if (shape !== 'tall') {
    // The photo down the left; the title, caption and key down the right.
    const square = shape === 'square';
    const picW = W * (square ? 0.46 : 0.55);
    const rx = picW + u * 6;
    const rw = W - rx;
    const title = block(k, rx, u * 11, rw, CAPTIONED.title, bold(k, square ? 5.6 : 6.2));
    // A square drops the caption, so the key keeps its quiet lines.
    const cap = square
      ? []
      : [muted(block(k, rx, below(k, title) + u * 2.5, rw, CAPTIONED.caption, type(k, 3)))];
    const end = below(k, cap[0] ?? title);
    // The key spread over the room under the title, held to the foot: on a square, with no caption, its rows take the
    // room the caption leaves (up to a looser pitch) so no gap opens between the title and the key.
    const keyTop = end + u * 7;
    const spread = (H - keyTop - u * 6.5 - u * 10) / 2;
    const pitch = Math.min(u * (square ? 20 : 15), spread);
    // A shorter page (a 5:4 post) sets the key a step smaller rather than up into the caption.
    let units = square ? 2.9 : 3.1;
    let fit = keyFit(k, rw, units, pitch);
    while (H - fit.h < end + u * KEY_GAP && units > KEY_MIN_UNITS) {
      units -= 0.1;
      fit = keyFit(k, rw, units, pitch);
    }
    return [
      ...top,
      ...markedPhoto(k, 0, u * 11, picW, H - u * 11),
      title,
      ...cap,
      ...key(k, rx, H - fit.h, rw, fit.pitch, units),
    ];
  }
  const roomy = H / u >= 140;
  const units = roomy ? 3.3 : 3.1;
  const fit = keyFit(k, W, units, u * (roomy ? 11 : 10));
  const keyY = H - fit.h;
  const cap = muted(block(k, 0, 0, W * 0.94, CAPTIONED.caption, type(k, roomy ? 3.4 : 3.2)));
  const capY = keyY - u * 6 - cap.height;
  const title = block(k, 0, 0, W, CAPTIONED.title, bold(k, roomy ? 7.4 : 6.8));
  const titleY = capY - u * 2.5 - title.height;
  return [
    ...top,
    ...markedPhoto(k, 0, u * 11, W, titleY - u * 5 - u * 11),
    at(k, title, titleY),
    at(k, cap, capY),
    ...key(k, 0, keyY, W, fit.pitch, units),
  ];
}
