// Start a Site's From a livedesign Wireframe, as data (docs/specs/004-interface-design/site-editor.md "Started From"):
// one wireframe page's elements made into a site's home page, roughly. Elements are grouped into sections by the
// vertical bands they share (an element starts a new band once it is clear of everything above it); inside a band,
// elements side by side become columns. Words become text in the text style their size suggests, pictures become
// images, and anything else becomes a stack, holding its words if it has any. Pure: reading the wireframe is the
// caller's.
import {
  SITE_FOOTER,
  SITE_HEADER,
  siteNodeId,
  type Site,
  type SiteNode,
  type SiteSection,
  type TextStyleId,
} from '@livesites/design/site';
import { blankSite, image, row, section, stack, text } from '@livesites/templates/site';

/** What the conversion reads of a wireframe element: its box, and its words or picture. */
export type WireframeElement = {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fontSize?: number;
  src?: string;
  alt?: string;
};

/** How far apart, in canvas px, two elements may be and still share a band. */
export const BAND_GAP = 24;

const TEXT_TYPES = new Set(['text', 'heading', 'paragraph', 'label']);
const IMAGE_TYPES = new Set(['image', 'photo', 'picture', 'placeholder-image']);

/** The site text style a font size suggests. */
export function textStyleFor(fontSize: number | undefined): TextStyleId {
  const s = fontSize ?? 16;
  if (s >= 56) return 'display';
  if (s >= 40) return 'h1';
  if (s >= 30) return 'h2';
  if (s >= 22) return 'h3';
  if (s >= 18) return 'lead';
  if (s >= 13) return 'body';
  return 'small';
}

/** Elements grouped into bands, top to bottom, each band's elements left to right. */
export function bands(elements: readonly WireframeElement[]): WireframeElement[][] {
  const sorted = [...elements]
    .filter((e) => e.width > 0 && e.height > 0)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const out: { bottom: number; items: WireframeElement[] }[] = [];
  for (const e of sorted) {
    const last = out[out.length - 1];
    if (last && e.y < last.bottom + BAND_GAP) {
      last.items.push(e);
      last.bottom = Math.max(last.bottom, e.y + e.height);
    } else out.push({ bottom: e.y + e.height, items: [e] });
  }
  return out.map((b) => b.items);
}

/** A band's elements split into columns: runs whose horizontal extents overlap, left to right. */
export function columns(band: readonly WireframeElement[]): WireframeElement[][] {
  const sorted = [...band].sort((a, b) => a.x - b.x || a.y - b.y);
  const out: { right: number; items: WireframeElement[] }[] = [];
  for (const e of sorted) {
    const last = out[out.length - 1];
    if (last && e.x < last.right) {
      last.items.push(e);
      last.right = Math.max(last.right, e.x + e.width);
    } else out.push({ right: e.x + e.width, items: [e] });
  }
  return out.map((c) => c.items.sort((a, b) => a.y - b.y));
}

/** One element as a node. */
export function nodeFor(e: WireframeElement): SiteNode | null {
  const words = e.text?.trim();
  if (TEXT_TYPES.has(e.type)) return text('Text', words, textStyleFor(e.fontSize));
  if (IMAGE_TYPES.has(e.type) || e.src) {
    return image(
      { ...(e.src ? { src: e.src } : {}), ...(e.alt ? { alt: e.alt } : {}) },
      { aspect: aspectOf(e.width, e.height) },
    );
  }
  return stack(
    { padding: 'md', gap: 'sm', background: { token: 'surface' }, radius: 'theme' },
    [words ? text('Text', words, textStyleFor(e.fontSize)) : null],
    'Box',
  );
}

const ASPECTS = [
  ['21/9', 21 / 9],
  ['16/9', 16 / 9],
  ['4/3', 4 / 3],
  ['1/1', 1],
  ['3/4', 3 / 4],
] as const;

/** The nearest of the aspects an image may take. */
export function aspectOf(width: number, height: number): string {
  const r = width / Math.max(1, height);
  let best: string = ASPECTS[0][0];
  let gap = Infinity;
  for (const [name, value] of ASPECTS) {
    const d = Math.abs(Math.log(r / value));
    if (d < gap) {
      gap = d;
      best = name;
    }
  }
  return best;
}

/** One band as a section: its columns side by side, or its elements one under another. */
export function sectionFor(band: readonly WireframeElement[]): Omit<SiteSection, 'pageId'> | null {
  const cols = columns(band)
    .map((col) => col.map(nodeFor).filter((n): n is SiteNode => !!n))
    .filter((col) => col.length);
  if (!cols.length) return null;
  const body =
    cols.length === 1
      ? stack({ gap: 'md' }, cols[0]!, 'Content')
      : row(
          { gap: 'lg', align: 'start' },
          cols.map((col) => stack({ gap: 'md', grow: 1 }, col, 'Column')),
          'Columns',
        );
  return { id: siteNodeId('s'), kind: 'custom', root: section({}, [body]) };
}

/** A site whose home page is the wireframe page's elements, one section per band. */
export function siteFromWireframe(
  name: string,
  elements: readonly WireframeElement[],
  startedFrom?: { designId: string; name: string },
): Site {
  const site = blankSite(name);
  const home = site.pages[0]!;
  const made = bands(elements)
    .map(sectionFor)
    .filter((s): s is Omit<SiteSection, 'pageId'> => !!s)
    .map((s) => ({ ...s, pageId: home.id }));
  const header = site.sections.filter((s) => s.pageId === SITE_HEADER);
  const footer = site.sections.filter((s) => s.pageId === SITE_FOOTER);
  return {
    ...site,
    settings: { ...site.settings, ...(startedFrom ? { startedFrom } : {}) },
    sections: [...header, ...made, ...footer],
  };
}
