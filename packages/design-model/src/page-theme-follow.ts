// Page backgrounds follow the theme (docs/specs/007-editor/pages-mode.md "Backgrounds"): a
// page whose fill is one of the old theme's own (a Theme gradient, the default Mist, an animated
// colouring, a Theme Palette colour) takes the same one from the new theme when the tab's theme
// changes. A colour someone picked that is not the theme's stays as it is, as an element's does.
// Content on a page whose fill changed is re-inked for it, as any fill change re-inks. Pure.
import type { PageFill, Page, PagedTab } from './page';
import type { PageInk } from './page-ink';
import type { Tab } from './tab-type';
import type { ThemeDefinition } from './themes';
import { newPageBackgroundOf } from './tab-new-page-background';
import { colouringOf, motionFill, themeBackgroundPresets } from './page-theme-fills';
import { sameFill } from './page-paint';
import { themePresetColors } from '@liveworkspace/element-model/theme-presets';

type Theme = ThemeDefinition;

const isWhite = (c: string) => /^#?f{3}(?:f{3})?$/i.test(c);

/** The new theme's fill for a fill of the old theme's own, or undefined when the fill is not the
 *  old theme's (someone's own pick, a picture). */
export function followedFill(fill: PageFill, prev: Theme, next: Theme): PageFill | undefined {
  if (fill.kind === 'gradient' && fill.motion) {
    const colouring = colouringOf(prev, fill);
    return colouring ? motionFill(next, fill.motion, colouring) : undefined;
  }
  if (fill.kind === 'gradient') {
    const from = themeBackgroundPresets(prev).find((p) => sameFill(p.fill, fill));
    return from ? themeBackgroundPresets(next).find((p) => p.id === from.id)?.fill : undefined;
  }
  if (fill.kind === 'solid') {
    const before = themePresetColors(prev).filter((c) => !isWhite(c));
    const i = before.findIndex((c) => c.toLowerCase() === fill.color.toLowerCase());
    const after = themePresetColors(next).filter((c) => !isWhite(c));
    return i >= 0 && after[i] ? { kind: 'solid', color: after[i] } : undefined;
  }
  return undefined;
}

/** The tab's New Page Background following a theme change as a page's does: a fill of the old theme's own becomes
 *  the new theme's. */
function newPageBackgroundFollowingTheme<T extends Pick<Tab, 'newPageBackground'>>(
  tab: T,
  prev: Theme,
  next: Theme,
): T {
  const own = newPageBackgroundOf(tab);
  const to = own?.fill ? followedFill(own.fill, prev, next) : undefined;
  if (!own || !to || sameFill(to, own.fill)) return tab;
  return { ...tab, newPageBackground: { ...own, fill: to } };
}

/** A product's `withPageBackgroundsFollowingTheme`, over its pages' reading, edit and re-inking. */
export function createPageThemeFollow<T extends Tab, P extends Page>({
  pagesOf,
  withPages,
  pagesInkFor,
}: {
  pagesOf: (tab: PagedTab) => P[];
  withPages: (tab: T, pages: readonly P[]) => T;
  pagesInkFor: (tab: T, inks: PageInk[]) => { tab: T };
}) {
  function pagesFollowingTheme(tab: T, prev: Theme, next: Theme): T {
    const pages = pagesOf(tab);
    if (!pages.some((p) => p.background?.fill)) return tab;
    const moved: string[] = [];
    const nextPages = pages.map((p) => {
      const fill = p.background?.fill;
      const to = fill ? followedFill(fill, prev, next) : undefined;
      if (!to || sameFill(to, fill)) return p;
      moved.push(p.id);
      return { ...p, background: { ...p.background, fill: to } };
    });
    if (moved.length === 0) return tab;
    // Every moved page inked in one walk: a theme change on a full deck moves them all.
    const inks = moved.map((id) => ({
      pageId: id,
      background: nextPages.find((p) => p.id === id)!.background,
    }));
    return pagesInkFor(withPages(tab, nextPages), inks).tab;
  }

  /** The tab with every page on a fill of the old theme's own moved to the new theme's, its content
   *  re-inked; the same tab when no page changes. */
  return (tab: T, prev: Theme, next: Theme): T =>
    pagesFollowingTheme(newPageBackgroundFollowingTheme(tab, prev, next), prev, next);
}
