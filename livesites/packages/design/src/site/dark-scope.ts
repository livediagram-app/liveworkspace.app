// Where a site's dark palette applies (docs/specs/030-site/theme-studio.md "Dark Mode for Visitors"): an editor frame
// while its root has DARK_CLASS, else a published page always or with the visitor's system, or nowhere when the
// theme's dark mode is off. The dark palette's variables and a design background's dark pictures both write their
// rules through it, so they turn dark together. Pure.
import { ROOT_CLASS } from './render-css';
import type { SiteTheme } from './types';

/** The class an editor frame's root takes to draw the site's dark palette (the frames' light and dark switch). */
export const DARK_CLASS = 'ls-dark';

/** Writes `decls` for the root (or, with `inner`, a selector inside it) where the dark palette applies; null when it
 *  applies nowhere. The published rules are `html .ls-site`, one step more specific than the light ones. */
export type DarkRule = (decls: string, inner?: string) => string;

export function darkScope(theme: SiteTheme, options: { editor?: boolean } = {}): DarkRule | null {
  const mode = theme.darkMode ?? 'off';
  // An editor frame can preview the dark palette before visitors get it (theme-studio.md "Preview").
  if (mode === 'off' && !options.editor) return null;
  const at = (root: string) => (decls: string, inner?: string) =>
    `${root}${inner ? ` ${inner}` : ''}{${decls}}`;
  if (options.editor) return at(`.${ROOT_CLASS}.${DARK_CLASS}`);
  const published = at(`html .${ROOT_CLASS}`);
  if (mode === 'always') return published;
  return (decls, inner) => `@media (prefers-color-scheme: dark){${published(decls, inner)}}`;
}
