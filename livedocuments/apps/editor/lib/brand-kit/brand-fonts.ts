// The font lists with the brand first (docs/specs/011-theme/brand-kit.md "Pickers show the brand first"): an element's
// Font and an article's Style list the offered kit's heading and body faces first, each marked Brand, then the rest in
// the catalogue's order.
import type { BrandKit } from '@liveworkspace/settings/brand-kit';

/** `fonts` with the kit's faces first (heading, then body), each marked `brand`; as they were with no kit. */
export function brandFirstFonts<F extends { id: string }>(
  fonts: readonly F[],
  kit: Pick<BrandKit, 'fonts'> | null | undefined,
): { font: F; brand: boolean }[] {
  if (!kit) return fonts.map((font) => ({ font, brand: false }));
  const faces = [...new Set([kit.fonts.heading, kit.fonts.body])];
  const first = faces.flatMap((id) => {
    const font = fonts.find((f) => f.id === id);
    return font ? [{ font, brand: true }] : [];
  });
  return [
    ...first,
    ...fonts.filter((f) => !faces.includes(f.id)).map((font) => ({ font, brand: false })),
  ];
}
