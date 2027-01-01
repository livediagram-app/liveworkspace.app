// list_images' contact sheet (liveworkspace/docs/specs/021-mcp/mcp.md "Contact sheets"): one picture of the listed
// pictures, each in a cell above its place in the list and its name, for every app's MCP. Drawn as an SVG of its own,
// never as a tab: an app that draws tabs as pages drew only what fell on the page (Work Tracker 2136). Each picture is
// read and shrunk alone, one after another, so at most one is ever held at its full size.
import { bytesToBase64 } from '@liveworkspace/api-kit/bytes';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { shrinkPicture, type SmallPicture, type WebpShrinker } from './shrink';

export const SHEET_CELL = { width: 320, height: 220 } as const;
const CAPTION_HEIGHT = 30;
const GAP = 24;
const CAPTION_MAX = 40;
// The pictures' pixels together: twelve 20-megapixel photos, about 10 s of a Worker's CPU. Safe range: 100 to 300
// million.
export const SHEET_MAX_PIXELS = 250_000_000;

export type SheetPicture = { name: string; width: number; height: number };
export type SheetCell = SheetPicture & { drawn: SmallPicture | null };

// Few pictures sit in fewer columns, so no row is mostly empty.
const columnsFor = (count: number): number =>
  count <= 4 ? Math.max(1, count) : count === 5 || count === 6 || count === 9 ? 3 : 4;

const xml = (text: string): string =>
  Array.from(text, (c) => {
    if (c === '&') return '&amp;';
    if (c === '<') return '&lt;';
    if (c === '>') return '&gt;';
    // A control character or half a surrogate pair would make the whole sheet unreadable.
    const code = c.codePointAt(0)!;
    return code < 32 || (code >= 0xd800 && code <= 0xdfff) || code >= 0xfffe ? ' ' : c;
  }).join('');

const caption = (n: number, name: string): string => {
  const text = `${n}. ${name}`;
  return text.length > CAPTION_MAX ? `${cutText(text, CAPTION_MAX - 1)}…` : text;
};

const round = (n: number) => Math.round(n * 100) / 100;

function cellSvg(cell: SheetCell, i: number, x: number, y: number): string {
  const { width, height } = SHEET_CELL;
  // A mid grey behind each, so a see-through logo shows whether it is dark or white.
  const plate = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" fill="#d1d5db"/>`;
  const words = `<text x="${x}" y="${y + height + 20}" font-family="Inter" font-size="15" fill="#111827">${xml(caption(i + 1, cell.name))}</text>`;
  if (!cell.drawn)
    return (
      `${plate}<text x="${x + width / 2}" y="${y + height / 2 + 5}" text-anchor="middle" font-family="Inter" ` +
      `font-size="14" fill="#374151">could not be drawn</text>${words}`
    );
  const fit = Math.min(width / cell.drawn.width, height / cell.drawn.height);
  const [w, h] = [round(cell.drawn.width * fit), round(cell.drawn.height * fit)];
  return (
    `${plate}<image x="${round(x + (width - w) / 2)}" y="${round(y + (height - h) / 2)}" width="${w}" height="${h}" ` +
    `preserveAspectRatio="none" href="data:image/png;base64,${bytesToBase64(cell.drawn.png)}"/>${words}`
  );
}

/** The sheet as an SVG just large enough for its cells. */
export function contactSheetSvg(cells: readonly SheetCell[]): string {
  const columns = columnsFor(cells.length);
  const rows = Math.ceil(cells.length / columns);
  const across = SHEET_CELL.width + GAP;
  const down = SHEET_CELL.height + CAPTION_HEIGHT + GAP;
  const width = columns * across + GAP;
  const height = rows * down + GAP;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<rect width="${width}" height="${height}" fill="#ffffff"/>` +
    cells
      .map((cell, i) =>
        cellSvg(cell, i, GAP + (i % columns) * across, GAP + Math.floor(i / columns) * down),
      )
      .join('') +
    '</svg>'
  );
}

export type SheetTools = {
  renderPng: (svg: string) => Promise<{ png: Uint8Array }>;
  webp: WebpShrinker;
};

export type ContactSheet = {
  png: Uint8Array;
  // The pictures the sheet could not show, by their place in the list, each with why.
  notDrawn: { place: number; why: string }[];
};

const WHY = {
  missing: 'its file could not be read',
  unreadable: 'its file is damaged, or in a form that is not drawn here',
  too_many_pixels: 'it has more pixels than one sheet can decode',
} as const;

/** `pictures` on one sheet, in their order. `read`: one picture's bytes by its place, or null when it is gone. */
export async function contactSheet(
  pictures: readonly SheetPicture[],
  read: (index: number) => Promise<Uint8Array | null>,
  tools: SheetTools,
): Promise<ContactSheet> {
  const cells: SheetCell[] = [];
  const notDrawn: ContactSheet['notDrawn'] = [];
  let left = SHEET_MAX_PIXELS;
  for (const [i, picture] of pictures.entries()) {
    const bytes = await read(i).catch(() => null);
    const small = bytes ? await shrinkPicture(bytes, SHEET_CELL, tools.webp, left) : null;
    if (small?.ok) left -= small.pixels;
    else notDrawn.push({ place: i + 1, why: WHY[small ? small.reason : 'missing'] });
    const { name, width, height } = picture;
    cells.push({ name, width, height, drawn: small?.ok ? small.picture : null });
  }
  return { png: (await tools.renderPng(contactSheetSvg(cells))).png, notDrawn };
}
