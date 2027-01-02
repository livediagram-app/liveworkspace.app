// A linked file in an export or a server's drawing (liveworkspace/docs/specs/004-index/linked-files.md "Exports and
// everywhere else"): a file that is no photo in its frame, its thumbnail under the name row when the caller could read one;
// and, with nothing read, the quiet box with the sign and the name. A photo with its bytes is drawn as any picture is
// (svgImageShape), so it is never asked of this.
import { extensionOf } from '@liveworkspace/files/names';
import { iconPrimsMarkup } from '@liveworkspace/icons';
import { isLinkedPicture, linkedFileFact, LINKED_FILE_ROW, type LinkedFile } from './linked-file';
import { linkedFileSign } from './linked-file-sign';
import {
  clampLabelLines,
  labelMeasure,
  r2,
  svgIconGlyph,
  xmlEscape,
} from './svg-render-primitives';

const INK = {
  light: {
    card: '#ffffff',
    ground: '#f1f5f9',
    pageGround: '#e7ecf2',
    line: '#e2e8f0',
    name: '#1e293b',
    note: '#475569',
    sign: '#64748b',
  },
  dark: {
    card: '#0f172a',
    ground: '#1e293b',
    pageGround: '#1e293b',
    line: '#334155',
    name: '#f1f5f9',
    note: '#94a3b8',
    sign: '#cbd5e1',
  },
} as const;

type Box = { id: string; x: number; y: number; width: number; height: number };
export type LinkedFileDrawing = {
  // The thumbnail's data URL.
  href?: string | undefined;
  surface?: 'light' | 'dark' | undefined;
  fontFamily?: string | undefined;
};

// One line of text that fits `room`, ending in an ellipsis when it doesn't; '' when there is no room for any.
function fitted(text: string, room: number, size: number, bold: boolean, face?: string): string {
  const measure = labelMeasure(size, bold, false, face);
  if (room < size * 2) return '';
  if (measure(text) <= room) return text;
  return clampLabelLines([text, ''], 1, room, measure)[0]!;
}

const words = (
  text: string,
  at: { x: number; y: number; size: number; fill: string; weight?: number; anchor?: string },
  face?: string,
): string =>
  text
    ? `<text x="${r2(at.x)}" y="${r2(at.y)}" font-size="${at.size}" font-weight="${at.weight ?? 400}" fill="${at.fill}"` +
      ` text-anchor="${at.anchor ?? 'start'}"${face ? ` font-family="${xmlEscape(face)}"` : ''}>${xmlEscape(text)}</text>`
    : '';

export function svgLinkedFile(
  el: Box,
  file: LinkedFile,
  { href, surface = 'light', fontFamily }: LinkedFileDrawing = {},
): string {
  const ink = INK[surface];
  const sign = { markup: iconPrimsMarkup(linkedFileSign(file.name, file.group)), colored: false };
  const { x, y, width: w, height: h } = el;
  // The sign, `side` across, its middle at (cx, cy).
  const signAt = (cx: number, cy: number, side: number, colour: string) =>
    svgIconGlyph(
      { x: cx - side / 2, y: cy - side / 2 },
      sign,
      { x: 0, y: 0, width: side, height: side },
      colour,
    );
  if (isLinkedPicture(file)) {
    const named = h >= 64;
    const side = Math.min(22, w / 2, h / 2);
    return (
      `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="6" fill="${ink.ground}"/>` +
      signAt(x + w / 2, y + h / 2 - (named ? 11 : 0), side, ink.sign) +
      (named
        ? words(
            fitted(file.name, w - 24, 12, true, fontFamily),
            {
              x: x + w / 2,
              y: y + h / 2 + 20,
              size: 12,
              weight: 600,
              fill: ink.name,
              anchor: 'middle',
            },
            fontFamily,
          )
        : '')
    );
  }
  const clip = `lvd-file-${String(el.id).replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const row = Math.min(LINKED_FILE_ROW, h);
  const body = { x, y: y + row, width: w, height: h - row };
  const fact = linkedFileFact(file);
  const factRoom = fact ? labelMeasure(10.5, false, false, fontFamily)(fact) : 0;
  const showFact = fact !== '' && w - factRoom > 110;
  const name = fitted(file.name, w - 42 - (showFact ? factRoom + 8 : 0), 11, true, fontFamily);
  const middle = y + row / 2;
  let inside = '';
  if (body.height > 0) {
    const page = file.group === 'pdf';
    inside = `<rect x="${r2(body.x)}" y="${r2(body.y)}" width="${r2(w)}" height="${r2(body.height)}" fill="${href && page ? ink.pageGround : ink.ground}"/>`;
    if (href && page) {
      // The first page, its foot cut by the frame. `slice` from the top, in a box at least as tall as a page.
      const pw = linkedPageWidth(w);
      inside += `<svg x="${r2(x + (w - pw) / 2)}" y="${r2(body.y + 12)}" width="${r2(pw)}" height="${r2(Math.max(1, body.height - 12))}" overflow="hidden"><image width="${r2(pw)}" height="${r2(pw * 4)}" preserveAspectRatio="xMidYMin meet" href="${xmlEscape(href)}"/></svg>`;
    } else if (href) {
      inside += `<image x="${r2(body.x)}" y="${r2(body.y)}" width="${r2(w)}" height="${r2(body.height)}" preserveAspectRatio="xMidYMid slice" href="${xmlEscape(href)}"/>`;
    } else if (body.height >= 24) {
      const ext = body.height >= 84 ? extensionOf(file.name).toUpperCase() : '';
      const side = Math.min(38, body.height - 12, w / 2);
      inside +=
        signAt(x + w / 2, body.y + body.height / 2 - (ext ? 10 : 0), side, ink.sign) +
        words(
          ext,
          {
            x: x + w / 2,
            y: body.y + body.height / 2 + 28,
            size: 12,
            weight: 600,
            fill: ink.note,
            anchor: 'middle',
          },
          fontFamily,
        );
    }
    inside += `<path d="M${r2(x)} ${r2(body.y)}h${r2(w)}" stroke="${ink.line}" stroke-width="1"/>`;
  }
  return (
    `<clipPath id="${clip}"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="8"/></clipPath>` +
    `<g clip-path="url(#${clip})"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${ink.card}"/>` +
    inside +
    signAt(x + 16.5, middle, 13, ink.note) +
    words(name, { x: x + 29, y: middle + 4, size: 11, weight: 600, fill: ink.name }, fontFamily) +
    (showFact
      ? words(
          fact,
          { x: x + w - 10, y: middle + 3.8, size: 10.5, fill: ink.note, anchor: 'end' },
          fontFamily,
        )
      : '') +
    `</g><rect x="${r2(x + 0.5)}" y="${r2(y + 0.5)}" width="${r2(Math.max(0, w - 1))}" height="${r2(Math.max(0, h - 1))}" rx="7.5" fill="none" stroke="${ink.line}"/>`
  );
}

/** A PDF's first page in a frame `width` across: a little ground either side of it, and never wider than it reads well. */
export const linkedPageWidth = (width: number): number => Math.max(1, Math.min(width - 28, 330));
