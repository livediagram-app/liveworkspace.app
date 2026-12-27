// The redacted capture (liveworkspace/docs/specs/007-community/feedback.md "Capturing part of the screen"; blueprint
// feedback.md "Behaviour and state"): drawn from the page itself (modern-screenshot, loaded only now), never from the
// screen, with every piece of text painted transparent in the copy it draws, so no letter is ever in the pixels. The
// window is drawn as it shows, then the chosen area cut from it; the lines' places are blocked out with skeleton bars,
// the pictures pixelated, and the result encoded under the cap. The preview is a URL of those very bytes.
import {
  FEEDBACK_SCREENSHOT_BYTES_MAX,
  FEEDBACK_SCREENSHOT_EDGE_MAX,
  type FeedbackScreenshot,
  type FeedbackScreenshotType,
} from '../index';
import { FEEDBACK_UI_ATTR, isFeedbackUi } from './attr';
import { mediaBoxes, paintBars, pixelate, textBoxes } from './redact';

export { FEEDBACK_UI_ATTR };

// The copy's one added style: every text transparent, in HTML and SVG, including generated content, placeholders and
// a broken picture's alt text. A background clipped to the letters (gradient text) paints them however transparent
// their colour is, so no background keeps that clip. Important, so it wins over the inline styles the copy carries.
export const REDACT_CSS = [
  '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important;',
  '-webkit-background-clip: border-box !important; background-clip: border-box !important;',
  'text-shadow: none !important; caret-color: transparent !important; text-decoration-color: transparent !important; }',
  '*::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; }',
  'text, tspan, textPath { fill: transparent !important; stroke: transparent !important; }',
].join(' ');

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Adds the transparent-text style to the copy being drawn: an SVG `<style>` in an SVG copy, an HTML one otherwise. */
export function addRedactStyle(clone: Node): void {
  if (!(clone instanceof Element)) return;
  const doc = clone.ownerDocument;
  const style =
    clone.namespaceURI === SVG_NS
      ? doc.createElementNS(SVG_NS, 'style')
      : doc.createElement('style');
  style.textContent = REDACT_CSS;
  clone.appendChild(style);
}

/** Leaves Send Feedback's own UI out of the drawing: the overlay, and the window with its dim, open while it draws. */
export const keepInDrawing = (node: Node): boolean =>
  !(node instanceof Element && isFeedbackUi(node));

export type Capture = {
  screenshot: FeedbackScreenshot;
  /** A URL of the very bytes that will be sent, for the preview. */
  url: string;
  width: number;
  height: number;
};

/** A part of the window, in CSS pixels from its top left; `screen` is all of it. */
export type CaptureArea = { x: number; y: number; width: number; height: number };

// The encodings tried, smaller each time, before the capture gives up.
const SHRINK = 0.75;
const ENCODE_TRIES = 4;
const WEBP_QUALITY = 0.82;

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** The canvas encoded as WebP (PNG where the browser makes no WebP), shrunk until it is within the cap; null if never. */
export async function encodeWithin(
  canvas: HTMLCanvasElement,
  maxBytes = FEEDBACK_SCREENSHOT_BYTES_MAX,
): Promise<{ blob: Blob; type: FeedbackScreenshotType; width: number; height: number } | null> {
  let current = canvas;
  for (let attempt = 0; attempt < ENCODE_TRIES; attempt += 1) {
    const blob = await toBlob(current, 'image/webp', WEBP_QUALITY);
    if (blob && blob.size <= maxBytes) {
      const type: FeedbackScreenshotType = blob.type === 'image/webp' ? 'image/webp' : 'image/png';
      return { blob, type, width: current.width, height: current.height };
    }
    const next = current.ownerDocument.createElement('canvas');
    next.width = Math.max(1, Math.round(current.width * SHRINK));
    next.height = Math.max(1, Math.round(current.height * SHRINK));
    next.getContext('2d')?.drawImage(current, 0, 0, next.width, next.height);
    current = next;
  }
  return null;
}

/** A blob's bytes as base64, a chunk at a time (a large capture would overflow one call's arguments). */
export async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** The whole window as an area. */
export function screenArea(view: Window = window): CaptureArea {
  return { x: 0, y: 0, width: view.innerWidth, height: view.innerHeight };
}

/**
 * The redacted capture of `area`, or null when it could not be drawn or would not fit the cap. Boxes are measured
 * before drawing, while the page shows them.
 */
export async function captureRedacted(
  area: CaptureArea,
  doc: Document = document,
): Promise<Capture | null> {
  const view = doc.defaultView ?? window;
  const width = Math.round(area.width);
  const height = Math.round(area.height);
  if (width < 1 || height < 1) return null;
  const origin = { left: area.x, top: area.y, width, height };
  const text = textBoxes(doc.body, origin);
  const media = mediaBoxes(doc.body, origin);
  const scale = Math.min(1, FEEDBACK_SCREENSHOT_EDGE_MAX / Math.max(width, height));
  const dark = doc.documentElement.classList.contains('dark');
  try {
    const { domToCanvas } = await import('modern-screenshot');
    // The window as it shows: the page drawn at its scroll (shifted, not transformed, so what is fixed stays put).
    const whole = await domToCanvas(doc.documentElement, {
      scale,
      width: view.innerWidth,
      height: view.innerHeight,
      style: { position: 'relative', left: `${-view.scrollX}px`, top: `${-view.scrollY}px` },
      // No font is fetched: no text is drawn.
      font: false,
      backgroundColor:
        view.getComputedStyle(doc.body).backgroundColor || (dark ? '#0f172a' : '#ffffff'),
      filter: keepInDrawing,
      onCloneNode: addRedactStyle,
      timeout: 8_000,
    });
    // The drawing's pixels per page pixel, as modern-screenshot sized it.
    const k = whole.width / view.innerWidth;
    const canvas = doc.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * k));
    canvas.height = Math.max(1, Math.round(height * k));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(
      whole,
      area.x * k,
      area.y * k,
      width * k,
      height * k,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    pixelate(ctx, media, k, doc.createElement('canvas'));
    paintBars(ctx, text, k, dark);
    const encoded = await encodeWithin(canvas);
    if (!encoded) return null;
    return {
      screenshot: { type: encoded.type, data: await base64Of(encoded.blob) },
      url: URL.createObjectURL(encoded.blob),
      width: encoded.width,
      height: encoded.height,
    };
  } catch (error) {
    console.warn('[feedback] capture failed', error);
    return null;
  }
}
