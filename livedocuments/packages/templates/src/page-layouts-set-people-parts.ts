// Parts the People and Ideas set shares (docs/specs/007-editor/pages-mode.md "Layouts"): a
// round photo, a thin line, an eyebrow line and a clamp, each placed in the page's content box like the kit's own
// factories.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';

// A round photo placeholder.
export function avatar(k: Kit, x: number, y: number, d: number): Element {
  return { ...k.image(x, y, d, d), borderRadius: 'full', aspectLocked: true };
}

// A thin accent rule, across (w > h) or down.
export function rule(k: Kit, x: number, y: number, w: number, h: number): Element {
  return k.shape('square', x, y, w, h, { label: '', borderRadius: 'full' });
}

// A short bold line in capitals over a headline: what the page is.
export function eyebrow(k: Kit, x: number, y: number, w: number, label: string): Element {
  return k.text(x, y, w, k.u * 6, label, { textBold: true });
}

// Clamp a size between a floor and a ceiling.
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
