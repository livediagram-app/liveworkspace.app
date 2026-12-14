// Logo explorations (docs/specs/007-editor/logo-pages.md "Logo layouts"): one template per logo layout family, one
// logo page per layout in it, named for the layout. A designer compares the family side by side on real artboards
// (so the guides, mirror, Combine and Logo Kit all work), keeps the one that fits and deletes the rest. Each page
// shows the made-up studio Lumen, its name set in a display face of its own. Pure: the pages are declared once and
// each layout built on its page.
import { layOutPages, type Element, type Page } from '@livedesign/design';
import {
  LOGO_EXPLORATIONS,
  LOGO_EXPLORATION_BRAND,
  LUMEN,
  LOGO_EXPLORATION_FACES,
  type LogoExplorationKind,
} from './logo-exploration-data';
import { inDisplayFace } from './logo-display-face';
import { ICON, INITIALS, NAME, SECOND, TAGLINE } from './logo-layout-kit';
import { LOGO_LAYOUTS } from './logo-layouts';
import { buildPageLayout } from './page-layout-build';
import { templateLogoPage } from './template-page-kit';

export { LOGO_EXPLORATIONS, isLogoExplorationKind } from './logo-exploration-data';

const LABEL: ReadonlyMap<string, string> = new Map(LOGO_LAYOUTS.map((l) => [l.id, l.label]));

// The layouts' placeholder words to the studio's (a mark's single initial is the name's first letter).
const BRAND_WORDS: ReadonlyMap<string, string> = new Map([
  [NAME, LOGO_EXPLORATION_BRAND.name],
  [SECOND, LOGO_EXPLORATION_BRAND.second],
  [INITIALS, LOGO_EXPLORATION_BRAND.initials],
  [TAGLINE, LOGO_EXPLORATION_BRAND.tagline],
  [NAME.slice(0, 1), LOGO_EXPLORATION_BRAND.name.slice(0, 1)],
  // Initial Accent sets the name's first letter in a ring and the rest beside it.
  [NAME.slice(1), LOGO_EXPLORATION_BRAND.name.slice(1)],
]);

/** An exploration's pages: one logo page per layout, named for it. */
export function logoExplorationPages(kind: LogoExplorationKind): Page[] {
  return LOGO_EXPLORATIONS[kind].map((id, i) => templateLogoPage(i + 1, LABEL.get(id) ?? id));
}

// A layout's text in the studio's words and ink, its name in the page's display face (the tagline in the label face,
// a step quieter).
function asLumenText(el: Extract<Element, { type: 'text' }>, face: string): Element {
  const label = el.label ?? '';
  const worded = { ...el, label: BRAND_WORDS.get(label) ?? label };
  if (label === TAGLINE) return { ...worded, textColor: LUMEN.tagline };
  return inDisplayFace({ ...worded, textColor: LUMEN.ink }, face);
}

type Box = { x: number; y: number; width: number; height: number };
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * One page's layout in Lumen's colours (docs/specs/007-editor/logo-pages.md "Logo layouts"): the layouts draw in the
 * theme's colours, a pale fill and a thin line that read as guides on an artboard, so the explorations paint the
 * studio's own. An outline is drawn in Lumen's ink; a filled shape in its brass, or in its ink where it lies over a
 * filled shape already painted (the star's heart, the nearer peak), so a shape made to be combined still shows both
 * parts; the glyph is Lumen's lightbulb in ink. Every fill is locked against a theme.
 */
function inLumen(els: readonly Element[], face: string): Element[] {
  const filled: Box[] = [];
  return els.map((el) => {
    if (el.type === 'text') return asLumenText(el, face);
    if (el.type !== 'shape') return el;
    if (el.shape === 'icon') {
      return {
        ...el,
        iconId: el.iconId === ICON ? LUMEN.icon : el.iconId,
        strokeColor: LUMEN.ink,
        iconWeight: 'bold',
      };
    }
    if (el.fillColor === 'transparent') return { ...el, strokeColor: LUMEN.ink };
    const fill = filled.some((f) => overlap(f, el)) ? LUMEN.ink : LUMEN.brass;
    filled.push(el);
    return { ...el, fillColor: fill, strokeColor: fill, themeLockFill: true };
  });
}

/** An exploration's elements: each layout on its page, in Lumen's words and colours. */
export function buildLogoExploration(kind: LogoExplorationKind): Element[] {
  const layouts = LOGO_EXPLORATIONS[kind];
  return layOutPages(logoExplorationPages(kind)).flatMap((page, i) =>
    inLumen(buildPageLayout(layouts[i]!, page), LOGO_EXPLORATION_FACES[layouts[i]!]),
  );
}
