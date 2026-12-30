// The shared typefaces, and what the font picker asks of one.
import { DISPLAY_FONTS, type DisplayFont } from '@liveworkspace/design-model/display-fonts';

export * from '@liveworkspace/design-model/fonts';

export { DISPLAY_FONT_CATEGORIES } from './display-fonts';

const DISPLAY_BY_ID = new Map(DISPLAY_FONTS.map((f) => [f.id, f] as const));

/** Whether an id names a face of the display library (not one of the eleven). */
export function isDisplayFont(id: string | undefined | null): boolean {
  return !!id && DISPLAY_BY_ID.has(id);
}

/** The display face an id names, if any. */
export function displayFontById(id: string | undefined | null): DisplayFont | undefined {
  return id ? DISPLAY_BY_ID.get(id) : undefined;
}
