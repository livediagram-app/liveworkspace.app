// The shared page gradients, and the one a new page starts on.
import { shade } from '@liveworkspace/design-model/colors';
import type { ThemeDefinition } from './index';
import {
  DUSK_BOTTOM_SHADE,
  DUSK_TOP_SHADE,
  themeAccent,
  themeSecondaries,
} from '@liveworkspace/design-model/page-default-background';
import type { PageBackground } from './page';
import { PAGE_GRADIENT_ANGLE } from '@liveworkspace/design-model/page-paint';

export * from '@liveworkspace/design-model/page-default-background';

// Steel: the Gradient category's Steel, a cool light grey.
export const STEEL_GRADIENT = { from: '#f1f5f9', to: '#cbd5e1' } as const;

/** The theme's Dusk gradient as a page background: the Gradient category's Theme Dusk, which a
 *  page painted with it keeps as the theme changes (page-theme-follow). */
export function defaultPageBackground(
  theme: Partial<Pick<ThemeDefinition, 'elementStroke' | 'palette'>>,
): PageBackground {
  const a = themeAccent(theme);
  const [b] = themeSecondaries(theme);
  const from = shade(a, DUSK_TOP_SHADE);
  const to = shade(b, DUSK_BOTTOM_SHADE);
  return { fill: { kind: 'gradient', from, to, angle: PAGE_GRADIENT_ANGLE } };
}
