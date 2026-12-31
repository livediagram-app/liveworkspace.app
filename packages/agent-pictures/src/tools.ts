// What draws an assistant's pictures, over whichever renderer and WebP decoder the runtime has: a Worker's compiled
// modules (./worker.ts), or the same two read from disk in Node (./testing/node-worker.ts).
import type { createPngRenderer } from '@liveworkspace/render-png';
import { contactSheet, type ContactSheet, type SheetPicture } from './contact-sheet';
import type { WebpShrinker } from './shrink';
import { drawSvg, type DrawnSvg, type FontSource } from './svg';

export type PictureTools = {
  /** The listed pictures on one sheet (./contact-sheet.ts). */
  contactSheet: (
    pictures: readonly SheetPicture[],
    read: (index: number) => Promise<Uint8Array | null>,
  ) => Promise<ContactSheet>;
  /** An SVG as a PNG (./svg/index.ts), its text in Inter and whatever `fonts` has. */
  drawSvg: (bytes: Uint8Array, size?: number, fonts?: FontSource) => Promise<DrawnSvg>;
};

export const createPictureTools = (
  renderer: ReturnType<typeof createPngRenderer>,
  webp: WebpShrinker,
): PictureTools => ({
  contactSheet: (pictures, read) =>
    contactSheet(pictures, read, { renderPng: (svg) => renderer.renderPng(svg), webp }),
  drawSvg: (bytes, size, fonts) =>
    drawSvg(
      bytes,
      {
        renderPng: (svg, faces) => renderer.renderPng(svg, 1, undefined, faces),
        drawnBox: (svg, faces) => renderer.drawnBox(svg, faces),
        ...(fonts ? { fonts } : {}),
      },
      size,
    ),
});
