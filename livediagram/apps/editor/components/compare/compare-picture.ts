// Compare Versions' picture (docs/specs/013-workspace/compare-versions.md "The view", "Speed"; blueprint CV22): To drawn
// as the export draws it (renderTabToSvg, the backdrop pattern off, as Draw with AI's preview), with the elements From
// had and To lost drawn faint behind the marks as ghosts. One SVG string per pair of points, never live elements; the
// marks are a second SVG over it in the same coordinates (CompareMarks).
import {
  canvasSurface,
  EXPORT_BG,
  xmlEscape,
  type Appearance,
  type Tab,
} from '@livediagram/document';
import { tabAsSeen } from '@/lib/export-as-seen';
import { renderTabToSvg } from '@/lib/export-tab';
import type { ExportImageMap } from '@/lib/export-tab-images';

/** The picture's coordinates: the tab's own, the union of both drawings. */
export type ViewBox = { x: number; y: number; width: number; height: number };

export type ComparePicture = {
  svg: string;
  viewBox: ViewBox;
  paper: string;
  surface: 'light' | 'dark';
};

// How faint a ghost is: enough to read its shape and words, never mistaken for what is there.
export const GHOST_OPACITY = 0.35;

const VIEW_BOX = /<svg\b[^>]*\bviewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/;

function viewBoxOf(svg: string): ViewBox {
  const m = VIEW_BOX.exec(svg);
  if (!m) return { x: 0, y: 0, width: 1, height: 1 };
  return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
}

function union(a: ViewBox, b: ViewBox): ViewBox {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}

// A drawing placed at its own view box inside the picture: its width and its view box's are the same, so it lands one
// to one in the tab's coordinates.
function placed(svg: string, box: ViewBox): string {
  return svg.replace(/^<svg\b/, `<svg x="${box.x}" y="${box.y}"`);
}

/** The picture for To, with From's lost elements as ghosts, both in the viewer's half of their theme and with the
 *  photos in `images`. Arrows lost are drawn by the marks along their route. */
export function comparePicture(
  storedFrom: Tab,
  storedTo: Tab,
  removedIds: ReadonlySet<string>,
  opts: { appearance?: Appearance; images?: ExportImageMap } = {},
): ComparePicture {
  const { appearance, images } = opts;
  const to = tabAsSeen(storedTo, appearance);
  const paper = to.backgroundColor ?? EXPORT_BG;
  const main = renderTabToSvg(to, { pattern: false, images });
  let box = viewBoxOf(main);
  const isGhost = (el: Tab['elements'][number]) => removedIds.has(el.id) && el.type !== 'arrow';
  let ghostSvg = '';
  if (storedFrom.elements.some(isGhost)) {
    const from = tabAsSeen(storedFrom, appearance);
    const drawn = renderTabToSvg(
      // On To's paper, so what has no colour of its own takes the ink that reads there.
      { ...from, elements: from.elements.filter(isGhost), backgroundColor: paper },
      { pattern: false, paper: false, images },
    );
    const ghostBox = viewBoxOf(drawn);
    box = union(box, ghostBox);
    ghostSvg = `<g data-compare-ghosts="" opacity="${GHOST_OPACITY}">${placed(drawn, ghostBox)}</g>`;
  }
  const v = `${box.x} ${box.y} ${box.width} ${box.height}`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}" viewBox="${v}">` +
    `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" fill="${xmlEscape(paper)}"/>` +
    `${placed(main, viewBoxOf(main))}${ghostSvg}</svg>`;
  return { svg, viewBox: box, paper, surface: canvasSurface(paper) };
}
