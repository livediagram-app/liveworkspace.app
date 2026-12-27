// Which of a theme's own colours an element wears (docs/specs/011-theme/multicolour-themes.md "Switching themes").
// A multi-colour theme paints an element by its branch, and a per-shape theme (UML) by its kind, as the tab stood
// when it was painted. Adding, deleting or connecting an element, or changing a shape's kind, moves which colour that
// element would get now, so "still on the old theme" has to mean any of that theme's colours, not only today's: the
// rest of the tab was otherwise left behind in the old theme's hues on the next theme pick.
import type { ThemeDefinition } from './themes';

type Colours = Pick<ThemeDefinition, 'elementFill' | 'elementStroke' | 'elementText'>;
type Palette = Colours & Pick<ThemeDefinition, 'rootColor' | 'palette' | 'shapeColors'>;

/** `view` (the theme as this element would be painted now) with each colour the element wears from elsewhere in
 *  `theme` put in its place, so a theme switch reads it as the theme's. A colour set by hand is left out of it. */
export function wornThemeView<V extends Colours>(
  view: V,
  theme: Palette,
  el: { type: string; fillColor?: unknown; strokeColor?: unknown; textColor?: unknown },
): V {
  const perShape = el.type === 'shape' ? Object.values(theme.shapeColors ?? {}) : [];
  if (!theme.palette && perShape.length === 0) return view;
  const base = {
    fill: theme.elementFill,
    stroke: theme.elementStroke,
    text: theme.elementText,
  };
  const entries = [base, theme.rootColor, ...(theme.palette ?? []), ...perShape];
  const worn = (value: unknown, field: 'fill' | 'stroke' | 'text', now: string | null) =>
    typeof value === 'string' && entries.some((entry) => entry?.[field] === value) ? value : now;
  return {
    ...view,
    elementFill: worn(el.fillColor, 'fill', view.elementFill),
    elementStroke: worn(el.strokeColor, 'stroke', view.elementStroke),
    elementText: worn(el.textColor, 'text', view.elementText),
  };
}
