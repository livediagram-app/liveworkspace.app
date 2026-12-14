// The toolbar and store icons (public/icons/icon-<size>.png): liveworkspace's mark, the apps' Living Prism in the
// platform's slate accent (@liveworkspace/brand WorkspaceMark), drawn as PNGs by Playwright's Chromium. Run by hand
// when the mark changes: `node scripts/icons.mjs` (scripts/build.mjs bundles it first).
import { brandMarkSvg } from '@liveworkspace/brand';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { prismPalette } from '../../../../packages/brand/src/prism';

export const ICON_SIZES = [16, 32, 48, 128] as const;

export function workspaceMarkSvg(): string {
  let svg = brandMarkSvg({ app: 'livediagram', variant: 'full', scheme: 'light' });
  const base = prismPalette('livediagram', 'light');
  const tinted = prismPalette('livediagram', 'light', PLATFORM_SITE.accent);
  for (const stop of Object.keys(base) as (keyof typeof base)[])
    svg = svg.split(`"${base[stop]}"`).join(`"${tinted[stop]}"`);
  return svg;
}
