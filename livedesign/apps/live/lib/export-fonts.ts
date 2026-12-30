import { DISPLAY_FONTS, FONTS, googleFontsHref } from '@livedesign/design';
import { createFontEmbedder } from '@liveworkspace/workbench/lib/export-fonts';

// Webfonts, embedded, for an image export (docs/specs/004-interface-design/fonts.md): every editor's embedder, over
// the shared faces and this one's display faces.
export const { embeddedFontFaces, embeddedFontFaceCss } = createFontEmbedder({
  fonts: [...FONTS, ...DISPLAY_FONTS],
  hrefOf: googleFontsHref,
});
