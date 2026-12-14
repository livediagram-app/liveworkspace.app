// The Media infographic layouts, part three (Work Tracker 1743; docs/specs/007-editor/pages-mode.md "Media
// infographics"): Watch the Video, and the set's ids and catalogue entries, each with the whenToUse an assistant reads.
import type { Element } from '@livedocuments/document';
import { kit, type Kit } from './page-layout-kit';
import { hairline, muted } from './slide-layout-kit';
import { bold, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, fitRows, footBlock } from './page-layouts-set-content';
import { eventPage, photo, photoStoryPage, playButton, posterPage } from './page-layouts-set-media';
import { captionedPhotoPage, photoGalleryPage, productShotPage } from './page-layouts-set-media-2';
import type { PageLayout } from './page-layouts';

// ---------- Watch the Video: sends people to a video.

export const VIDEO = {
  header: ['Riverside Cycle Club · Workshop', '5 minute video'] as const,
  title: 'Fix a roadside puncture',
  lead: 'No workshop and no stand: just tyre levers, a patch and five minutes.',
  kicker: 'In this video',
  chapters: [
    ['0:00', 'Take the wheel off'],
    ['1:10', 'Find the hole'],
    ['2:40', 'Patch the tube'],
    ['4:05', 'Back on the road'],
  ] as const,
  watch: 'Watch free: riverside.cc/puncture',
};

/** The still, 16:9 where the room allows, with the play button in its middle. */
function still(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  const d = Math.min(k.u * 16, h * 0.34);
  const cx = x + w / 2;
  const cy = y + h / 2;
  return [photo(k, x, y, w, h, [x, y + h * 0.7, w, h * 0.3]), ...playButton(k, cx, cy, d)];
}

/** The chapters from `y` to `end`: a kicker, then each under a hairline, its time in bold and what happens. */
function chapters(k: Kit, x: number, y: number, w: number, end: number, units: number): Element[] {
  const { u } = k;
  const rowsTop = y + u * 6.5;
  const rowH = Math.min(u * 11, (end - rowsTop) / VIDEO.chapters.length);
  const timeW = u * units * 4.2;
  return [
    kicker(k, x, y, w, VIDEO.kicker),
    ...fitRows(k, rowsTop, rowH, units, (at) =>
      VIDEO.chapters.map(([time, what], i) => {
        const ry = rowsTop + i * rowH;
        const pad = Math.min(u * 2.5, rowH * 0.2);
        return [
          hairline(k, x, ry, w),
          block(k, x, ry + pad, timeW, time, bold(k, at)),
          block(k, x + timeW + u * 2, ry + pad, w - timeW - u * 2, what, type(k, at)),
        ];
      }),
    ),
  ];
}

/** Where to watch at the foot of a column, over a hairline. */
function watch(k: Kit, x: number, w: number, units: number): Element[] {
  const el = footBlock(k, x, w, VIDEO.watch, bold(k, units));
  return [hairline(k, x, el.y - k.box.y - k.u * 3, w), el];
}

/** Watch the Video: a header line, the still with a play button, the title, a lead, the chapters and where to watch. */
export function videoPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...VIDEO.header);
  if (shape === 'square') {
    // The still across the top; the title under it on the left, the chapters on the right; the lead gives way.
    const sh = H * 0.36;
    const colW = W * 0.46;
    const rx = colW + u * 6;
    const y = u * 11 + sh + u * 5;
    return [
      ...top,
      ...still(k, 0, u * 11, W, sh),
      block(k, 0, y, colW, VIDEO.title, bold(k, 5.4)),
      ...chapters(k, rx, y, W - rx, H, 3),
      ...watch(k, 0, colW, 2.8),
    ];
  }
  if (shape === 'wide') {
    // The still, title and lead down the left; the chapters and where to watch down the right.
    const colW = W * 0.58;
    const rx = colW + u * 6;
    const rw = W - rx;
    const sh = Math.min(colW * 0.5625, H * 0.5);
    const title = block(k, 0, u * 11 + sh + u * 4, colW, VIDEO.title, bold(k, 5.6));
    const lead = muted(
      block(k, 0, below(k, title) + u * 2.5, colW * 0.95, VIDEO.lead, type(k, 3.2)),
    );
    return [
      ...top,
      ...still(k, 0, u * 11, colW, sh),
      title,
      lead,
      ...chapters(k, rx, u * 11, rw, H - u * 12, 3.2),
      ...watch(k, rx, rw, 2.8),
    ];
  }
  const roomy = H / u >= 140;
  const units = roomy ? 3.4 : 3.2;
  const foot = watch(k, 0, W, 3);
  const chapH = u * 6.5 + VIDEO.chapters.length * u * (roomy ? 9 : 8.5);
  const chapY = H - u * 12 - chapH;
  const lead = muted(block(k, 0, 0, W * 0.92, VIDEO.lead, type(k, roomy ? 3.5 : 3.3)));
  const leadY = chapY - u * 7 - lead.height;
  const title = block(k, 0, 0, W, VIDEO.title, bold(k, roomy ? 7 : 6.4));
  const titleY = leadY - u * 2.5 - title.height;
  // The still 16:9, or shorter where the room above the title is less; any spare room sits under the header.
  const room = titleY - u * 5 - u * 11;
  const sh = Math.min(W * 0.5625, room);
  return [
    ...top,
    ...still(k, 0, titleY - u * 5 - sh, W, sh),
    { ...title, y: Math.round(k.box.y + titleY) },
    { ...lead, y: Math.round(k.box.y + leadY) },
    ...chapters(k, 0, chapY, W, chapY + chapH, units),
    ...foot,
  ];
}

// ---------- The set.

export type MediaSetLayoutId =
  | 'poster'
  | 'behind-the-scenes'
  | 'event'
  | 'product-shot'
  | 'photo-gallery'
  | 'captioned-photo'
  | 'video-feature';

export const MEDIA_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'poster',
    category: 'media',
    label: 'Poster',
    description:
      'A photo to the page’s edges, a headline set huge on a scrim, a line and a web address',
    whenToUse:
      'One photo, one message. Not an event (Event). Fill kicker, headline (under 5 words), line, web address.',
    build: (b) => posterPage(kit(b)),
  },
  {
    id: 'behind-the-scenes',
    category: 'media',
    label: 'Photo Story',
    description: 'The opening photo large, then three more steps in a row, each numbered and named',
    whenToUse:
      'Steps shown in photos, in order. Not photos of equal standing (Gallery). Fill title, lead, 4 step names.',
    build: (b) => photoStoryPage(kit(b)),
  },
  {
    id: 'event',
    category: 'media',
    label: 'Event',
    description:
      'An invitation: a picture, the date in an accent tile, the title, when, where and how to reply',
    whenToUse:
      'An invitation to one event. Not a timed programme (Agenda). Fill date, title, lead, when, where, tickets, reply.',
    build: (b) => eventPage(kit(b)),
  },
  {
    id: 'product-shot',
    category: 'media',
    label: 'Product Shot',
    description:
      'A product shown whole on a soft panel, its name and price, three specs and where to buy',
    whenToUse:
      'One product for sale. Not a shop-wide sale or a range. Fill name, price, a line, 3 specs, where to buy.',
    build: (b) => productShotPage(kit(b)),
  },
  {
    id: 'photo-gallery',
    category: 'media',
    label: 'Photo Gallery',
    description:
      'One picked photo large with an accent pill, then three more, each with its category and caption',
    whenToUse:
      'Winners, a portfolio, a year in pictures. Not photos in order (Photo Story). Fill title, 4 captions, credits.',
    build: (b) => photoGalleryPage(kit(b)),
  },
  {
    id: 'captioned-photo',
    category: 'media',
    label: 'Captioned Photo',
    description: 'One photo with three numbered markers, its credit, a title, a caption and a key',
    whenToUse:
      'One photo explained up close, its parts marked. Not a poster (Poster). Fill title, caption, 3 parts, credit.',
    build: (b) => captionedPhotoPage(kit(b)),
  },
  {
    id: 'video-feature',
    category: 'media',
    label: 'Watch the Video',
    description:
      'A video still with a play button, the title, four chapters with times and where to watch',
    whenToUse:
      'Sends people to a video. Not a still photo (Poster). Fill title, lead, 4 chapter times and names, where.',
    build: (b) => videoPage(kit(b)),
  },
];
