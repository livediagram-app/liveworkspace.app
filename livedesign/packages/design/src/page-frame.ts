// One page as an export draws it (docs/specs/007-editor/pages-mode.md "Export"): the shared frame, and what a logo, a
// photo and a 3D model page paint on their sheets.
import {
  pageExportFrame as sharedPageExportFrame,
  type PageExportFrame,
} from '@liveworkspace/design-model/page-frame';
import { r2, xmlEscape } from '@liveworkspace/element-model/svg-render-primitives';
import { modelSketchSvg, type Model } from '@livedesign/model-engine';
import { isLightColor } from '@liveworkspace/design-model/colors';
import type { LaidOutPage } from './page';

export * from '@liveworkspace/design-model/page-frame';

/** A photo page's composite filling its sheet. */
function photoImageSvg(
  r: { x: number; y: number; width: number; height: number },
  href: string,
): string {
  return `<image x="${r2(r.x)}" y="${r2(r.y)}" width="${r2(r.width)}" height="${r2(r.height)}" preserveAspectRatio="none" href="${xmlEscape(href)}"/>`;
}

// The transparency checkerboard's squares and colours where a photo's picture is not to hand: its two tones on light
// paper, and on dark paper (a view in dark chrome) slate-900 and slate-800, as the canvas draws it
// (docs/specs/031-photo/photo-pages.md "Background").
const PHOTO_CHECKER = 16;
const PHOTO_CHECKER_TONES = {
  light: ['#ffffff', '#e2e8f0'],
  dark: ['#0f172a', '#1e293b'],
} as const;

/** A photo page whose picture is not to hand: the checkerboard and a picture glyph at its centre. */
function photoPlaceholderSvg(
  r: { x: number; y: number; width: number; height: number },
  id: string,
  paper: string,
): string {
  const c = PHOTO_CHECKER;
  const [base, square] = PHOTO_CHECKER_TONES[isLightColor(paper) ? 'light' : 'dark'];
  const glyph = Math.max(24, Math.min(r.width, r.height) * 0.12);
  const gx = r.x + r.width / 2 - glyph / 2;
  const gy = r.y + r.height / 2 - glyph / 2;
  return (
    `<defs><pattern id="${id}-checker" patternUnits="userSpaceOnUse" x="${r2(r.x)}" y="${r2(r.y)}" width="${c * 2}" height="${c * 2}">` +
    `<rect width="${c * 2}" height="${c * 2}" fill="${base}"/><rect width="${c}" height="${c}" fill="${square}"/>` +
    `<rect x="${c}" y="${c}" width="${c}" height="${c}" fill="${square}"/></pattern></defs>` +
    `<rect x="${r2(r.x)}" y="${r2(r.y)}" width="${r2(r.width)}" height="${r2(r.height)}" fill="url(#${id}-checker)"/>` +
    `<g transform="translate(${r2(gx)} ${r2(gy)}) scale(${r2(glyph / 24)})" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    `<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></g>`
  );
}

type PageExportOptions = Omit<NonNullable<Parameters<typeof sharedPageExportFrame>[1]>, 'sheet'> & {
  // A logo page's plain paper is left out (a logo goes over other things); a fill is kept
  // (docs/specs/007-editor/logo-pages.md "Export").
  transparentPaper?: boolean;
  // A photo page's composite (its preview, or an export's own rendering) by page id
  // (docs/specs/031-photo/photo-pages.md "Exports and other views"); absent draws its
  // transparency checkerboard and a picture glyph.
  photoHref?: (pageId: string) => string | undefined;
  // A model page's parts (docs/specs/032-model/model-pages.md "Exports and other views"): with no picture of its
  // 3D view (`photoHref`), the page draws their sketch on its sheet.
  model?: (pageId: string) => Model | undefined;
};

export function pageExportFrame(
  page: LaidOutPage,
  { transparentPaper = false, photoHref, model, ...opts }: PageExportOptions = {},
): PageExportFrame {
  return sharedPageExportFrame(page, {
    ...opts,
    sheet: (r, id, paper) => {
      // A photo page is its picture: transparent where the photo is, in every export.
      if (page.kind === 'photo') {
        const href = photoHref?.(page.id);
        return {
          svg: href ? photoImageSvg(r, href) : photoPlaceholderSvg(r, id, paper),
          transparent: true,
        };
      }
      // A model page is its 3D view's picture (docs/specs/032-model/model-pages.md "Exports and other views"); before
      // one is drawn, its sheet.
      if (page.kind === 'model') {
        const href = photoHref?.(page.id);
        if (href) return { svg: photoImageSvg(r, href) };
        const parts = model?.(page.id);
        const sheet = `<rect x="${r2(r.x)}" y="${r2(r.y)}" width="${r2(r.width)}" height="${r2(r.height)}" fill="${xmlEscape(paper)}"/>`;
        return { svg: sheet + (parts?.parts.length ? modelSketchSvg(parts, r) : '') };
      }
      if (page.kind === 'logo' && transparentPaper && !page.background?.fill)
        return { svg: '', transparent: true };
      return undefined;
    },
  });
}
