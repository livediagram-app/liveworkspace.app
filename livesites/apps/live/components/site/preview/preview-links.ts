// What a press on a link does in the Preview (docs/specs/004-interface-design/site-editor.md "Preview"): a page of the
// site opens inside the preview, a section link scrolls to the section, and anything else leaves the site, in a tab of
// its own.
import { previewRouteFromPath } from '@/lib/preview-path';

export type PreviewLinkAction =
  { kind: 'page'; route: string } | { kind: 'section'; id: string } | { kind: 'out'; href: string };

/** The action of a link's `href` as the site wrote it, or null for a link that goes nowhere. */
export function previewLinkAction(href: string | null | undefined): PreviewLinkAction | null {
  const raw = href?.trim();
  if (!raw) return null;
  if (raw.startsWith('#')) {
    const id = safeDecode(raw.slice(1));
    return id ? { kind: 'section', id } : null;
  }
  // A page of the site: the preview's own address, or a route as the published site writes it (a post's link).
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    const path = raw.split(/[?#]/)[0]!;
    const inPreview = previewRouteFromPath(path);
    return { kind: 'page', route: inPreview ?? (path.replace(/\/+$/, '') || '/') };
  }
  // Out of the site: only an address a browser opens as a page or hands to an app, never one that runs code.
  return OUT.test(raw) ? { kind: 'out', href: raw } : null;
}

const OUT = /^(?:https?:|mailto:|tel:|\/\/)/i;

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
