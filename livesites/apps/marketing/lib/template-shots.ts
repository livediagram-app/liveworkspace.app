// The site templates' pictures (docs/specs/019-marketing/marketing-site.md "Template pictures"): each template's home
// page, drawn by the site renderer in its own theme and photographed by scripts/template-shots.ts into
// public/template-shots/. Photographs of a site, never re-lit in dark. Names only, so any card can use them.

export const TEMPLATE_SHOTS_DIR = 'template-shots';

/** Desktop at the editor's 1440, a 720 wide half-scale copy of it for small cards, and Phone. */
export type TemplateShotKind = 'desktop' | 'desktop-720' | 'phone';

/** Each picture's size in pixels, which every <img> states so nothing shifts as it loads. */
export const TEMPLATE_SHOT_SIZE: Readonly<
  Record<TemplateShotKind, { width: number; height: number }>
> = {
  desktop: { width: 1440, height: 900 },
  'desktop-720': { width: 720, height: 450 },
  // Phone's 402 by 874 page (iPhone 17) at one and a half times, sharp in the fan's tall cards.
  phone: { width: 603, height: 1311 },
};

/** A picture's file name in public/template-shots/. */
export const templateShotFile = (id: string, kind: TemplateShotKind): string => `${id}-${kind}.jpg`;

/** A picture's address on the site. */
export const templateShot = (id: string, kind: TemplateShotKind): `/${string}` =>
  `/${TEMPLATE_SHOTS_DIR}/${templateShotFile(id, kind)}`;

/** The Desktop picture at both widths, for an <img srcSet>: the browser takes the one its card needs. */
export const templateShotSrcSet = (id: string): string =>
  `${templateShot(id, 'desktop-720')} 720w, ${templateShot(id, 'desktop')} 1440w`;
