// A PDF as the viewer reads it (liveworkspace/docs/specs/006-media/blueprints/file-viewer.md "The PDF"): the few things a
// view asks of an open document. pdfjs.ts makes one from PDF.js, and a test makes its own.

import type { Failure } from '../failure';
import type { PageSize } from './page-layout';

/** Where a link stands, in shares of the page, and where it goes: out, or to a page of this file. */
export type PdfLink = {
  left: number;
  top: number;
  width: number;
  height: number;
  href?: string;
  page?: number;
};

/** A page's text, in the order it is written. `ends`: a line ends after it. */
export type PdfRun = { str: string; ends: boolean };

export type PdfPageHandle = {
  size: PageSize;
  /** Draws it on `canvas` at `scale` canvas pixels to a point. Rejects when `signal` stops it. */
  draw: (canvas: HTMLCanvasElement, scale: number, signal: AbortSignal) => Promise<void>;
  /** Writes its text over it, transparent, to select and to mark; each run's own span, in the order of `text`. */
  writeText: (into: HTMLElement, signal: AbortSignal) => Promise<HTMLElement[]>;
  links: () => Promise<PdfLink[]>;
  /** Lets go of what drawing it kept. */
  release: () => void;
};

export type PdfDoc = {
  pages: number;
  page: (n: number) => Promise<PdfPageHandle>;
  text: (n: number) => Promise<PdfRun[]>;
  destroy: () => void;
};

/** Why a PDF didn't open. `status`: the answer its address gave, when it was that. */
export class PdfFailed extends Error {
  readonly why: Failure;
  readonly status: number | undefined;
  constructor(why: Failure, status?: number) {
    super(`pdf: ${why}`);
    this.name = 'PdfFailed';
    this.why = why;
    this.status = status;
  }
}

export type OpenPdf = (from: {
  /** Its address, read in pieces as its pages are wanted; or the file itself, before it is uploaded. */
  source: { url: string } | { data: Uint8Array };
  onProgress?: (loaded: number, total: number) => void;
  signal?: AbortSignal;
}) => Promise<PdfDoc>;
