// A page of a site as a picture (docs/specs/030-site/site-picture.md), as `@livesites/design/site-picture`: the page the
// site's one renderer writes, laid out and drawn as plain SVG at a breakpoint's width. Pure and DOM-free, for the api's
// Worker. In two steps, since the caller fetches: what the page needs (its pictures and its faces), then the drawing.
import { DARK_CLASS } from '../site/dark-scope';
import type { ConnectedState } from '../site/connected-html';
import { ROOT_CLASS } from '../site/render-css';
import { pageSections, renderSitePage } from '../site/render-page';
import {
  BREAKPOINT_WIDTHS,
  isChromeSlot,
  SITE_FOOTER,
  SITE_HEADER,
  type Breakpoint,
  type Site,
  type SitePage,
  type SiteSection,
} from '../site/types';
import { buildBoxes, type BoxNode } from './box-tree';
import { parseCss } from './css-parse';
import { hexOf } from './css-values';
import type { FontFace } from './font-file';
import { parseHtml } from './html-tree';
import { createLayout } from './layout';
import type { Placed } from './layout-types';
import { createPaint, type PictureGiven } from './paint';
import { svgSize } from './paint-svg';
import { createStyler } from './style';
import { createTypesetter, drawnFont, matchWeight } from './type';

export { readFont, type FontFace } from './font-file';
export type { PictureGiven } from './paint';

/** The most of a page one picture shows, in CSS px at each width (site-picture.md "Limits"). */
export const PICTURE_HEIGHT_MAX: Readonly<Record<Breakpoint, number>> = {
  desktop: 2800,
  tablet: 2400,
  phone: 2400,
};
/** The most boxes one picture lays out: a page past it is refused in words rather than left to run. */
export const PICTURE_BOXES_MAX = 60_000;

/** The weights the canvas's own drawings set words in. */
const DRAWING_WEIGHTS = [400, 600, 700];

export class PictureTooBig extends Error {}

export type PictureSection = { id: string; kind: SiteSection['kind']; name?: string };
export type SitePicture = {
  svg: string;
  width: number;
  /** The picture's height, and the whole page's. */
  height: number;
  pageHeight: number;
  /** The sections the picture shows whole or in part, and those under its foot. */
  shown: PictureSection[];
  below: PictureSection[];
  /** What a labelled block stands for: a picture and why, or a section that could not be drawn. */
  notDrawn: string[];
  /** Characters no face held. */
  letters: string[];
  /** Whether the site's own faces came: without any, words are at rough widths in the reader's own. */
  ownType: boolean;
};

export type PictureAsked = {
  pageId: string;
  /** One section alone, in place of the whole page. */
  sectionId?: string;
  breakpoint?: Breakpoint;
  connected?: Readonly<Record<string, ConnectedState>>;
  maxHeight?: number;
  /** The least height, the page's ground filling what the page does not. */
  minHeight?: number;
};
export type PreparedPicture = {
  /** The addresses its `<img>`s name, in the page's order. */
  pictures: string[];
  /** The site fonts it sets words in, each with the weights it uses. */
  fonts: { id: string; family: string; weights: number[] }[];
  draw(given: {
    faces: readonly FontFace[];
    pictures: ReadonlyMap<string, PictureGiven>;
  }): SitePicture;
};

function* everyBox(n: BoxNode): Generator<BoxNode> {
  yield n;
  for (const k of n.kids) yield* everyBox(k);
}

/** The page a reference names: its id, its route, its place counted from 1, or its title. */
export function namedSitePage(site: Site, ref: string | number): SitePage | undefined {
  const name = String(ref).trim();
  return (
    site.pages.find((p) => p.id === name) ??
    site.pages.find((p) => p.route === name) ??
    (/^\d+$/.test(name) ? site.pages[Number(name) - 1] : undefined) ??
    site.pages.find((p) => p.title.trim().toLowerCase() === name.toLowerCase())
  );
}

/** The section a reference names: its id, `header` or `footer`. */
export function namedSiteSection(site: Site, ref: string): SiteSection | undefined {
  const name = ref.trim();
  const slot = { header: SITE_HEADER, footer: SITE_FOOTER }[name.toLowerCase()];
  return (
    site.sections.find((s) => s.id === name) ??
    (slot ? site.sections.find((s) => s.pageId === slot) : undefined)
  );
}

/** What the page (or the section) needs before it is drawn, or null for one the site does not have. */
export function prepareSitePicture(given: Site, asked: PictureAsked): PreparedPicture | null {
  const breakpoint = asked.breakpoint ?? 'desktop';
  const width = BREAKPOINT_WIDTHS[breakpoint];
  const page = given.pages.find((p) => p.id === asked.pageId) ?? given.pages[0];
  if (!page) return null;
  const only = asked.sectionId;
  const site = only ? { ...given, sections: given.sections.filter((s) => s.id === only) } : given;
  // A section alone is drawn on its own page, a header's or a footer's on the page asked for.
  const alone = only ? site.sections[0] : undefined;
  if (only && !alone) return null;
  const pageId = alone && !isChromeSlot(alone.pageId) ? alone.pageId : page.id;
  const sections = pageSections(site, pageId);
  // Drawn as the editor draws it: nothing waits to reveal and an unconnected section says so.
  const rendered = renderSitePage(site, pageId, {
    editor: true,
    ...(asked.connected ? { connected: asked.connected } : {}),
  });
  // A site always dark for its visitors is drawn dark.
  const dark = given.theme.darkMode === 'always';
  const html = dark
    ? rendered.html.replace(`class="${ROOT_CLASS}`, `class="${ROOT_CLASS} ${DARK_CLASS}`)
    : rendered.html;

  const setter = createTypesetter();
  const styler = createStyler(parseCss(rendered.css, width), width, setter);
  const tree = buildBoxes(parseHtml(html), styler);
  const boxes = [...everyBox(tree)];
  const pictures = [
    ...new Set(
      boxes.flatMap((b) => {
        const src = b.el.tag === 'img' ? b.el.attrs.get('src') : undefined;
        return src ? [src] : [];
      }),
    ),
  ];
  const fonts = new Map<string, { id: string; family: string; weights: Set<number> }>();
  const want = (family: string, ...weights: number[]) => {
    const font = drawnFont(family);
    const held = fonts.get(font.id) ?? { id: font.id, family: font.family, weights: new Set() };
    for (const w of weights) held.weights.add(matchWeight(font.weights, w));
    fonts.set(font.id, held);
  };
  for (const b of boxes) {
    if (b.text !== undefined || b.leaf) want(b.style.type.family, b.style.type.weight);
    // A drawing's own words: a Concept Graphic's in the site's face, a diagram's or a slide's in Inter.
    if (b.el.svg?.includes('<text')) want(b.style.type.family, ...DRAWING_WEIGHTS);
    if (b.el.attrs.get('src')?.startsWith('data:image/svg')) want('Inter', ...DRAWING_WEIGHTS);
  }

  return {
    pictures,
    fonts: [...fonts.values()].map((f) => ({
      ...f,
      weights: [...f.weights].sort((a, b) => a - b),
    })),
    draw({ faces, pictures: read }) {
      setter.load(faces);
      let laid = 0;
      const engine = createLayout(
        setter,
        (n) => {
          if (n.el.tag === 'svg') return svgSize(n);
          const got = read.get(n.el.attrs.get('src') ?? '');
          return got && 'href' in got ? got : null;
        },
        () => {
          if (++laid > PICTURE_BOXES_MAX) throw new PictureTooBig('This page is too big to draw.');
        },
      );
      const root = boxes.find((b) => b.el.classes.has(ROOT_CLASS))!;
      const box = engine.layout(root, width, null, null);
      const pageHeight = Math.max(1, Math.round(box.h));
      const height = Math.max(
        asked.minHeight ?? 0,
        Math.min(pageHeight, asked.maxHeight ?? PICTURE_HEIGHT_MAX[breakpoint]),
      );
      const paint = createPaint(setter, read, { width, height });
      const about = new Map(
        sections.map((s): [string, PictureSection] => [
          s.id,
          { id: s.id, kind: s.kind, ...(s.root.name ? { name: s.root.name } : {}) },
        ]),
      );
      const shown: PictureSection[] = [];
      const below: PictureSection[] = [];
      const notDrawn: string[] = [];
      const drawn = (k: Placed): string => {
        const section = about.get(k.box.node.el.attrs.get('data-section') ?? '');
        if (k.y >= height) {
          if (section) below.push(section);
          return '';
        }
        const before = paint.inked();
        const body = paint.box(k);
        const inked = paint.inked() > before;
        // One whose room alone reaches over the foot is still to be seen.
        const cut = k.y + k.box.h > height;
        if (section) (cut && !inked ? below : shown).push(section);
        // A section with room but nothing in it is named, never left as a gap.
        if (!section || inked || cut || k.box.h < 1) return body;
        notDrawn.push(`the ${section.kind} section (${section.id}) draws nothing`);
        const at = { x: k.x + 16, y: k.y + 8, w: k.box.w - 32, h: Math.max(0, k.box.h - 16) };
        return (
          body + paint.labelled(at, [`Section: ${section.kind}`, 'It draws nothing.'], root.style)
        );
      };
      // The whole page's own order, a header held over what follows it.
      const body = box.kids.map(drawn).join('');
      const ground = root.style.colourOf('background-color');
      const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
        `<rect width="${width}" height="${height}" fill="${ground ? hexOf(ground) : '#ffffff'}"/>` +
        `${paint.defs.length ? `<defs>${paint.defs.join('')}</defs>` : ''}${body}</svg>`;
      return {
        svg,
        width,
        height,
        pageHeight,
        shown,
        below,
        notDrawn: [...notDrawn, ...paint.missing],
        letters: [...setter.missing],
        ownType: faces.length > 0,
      };
    },
  };
}
