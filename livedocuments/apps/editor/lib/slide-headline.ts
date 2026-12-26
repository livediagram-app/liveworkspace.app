// A slide's headline (docs/specs/012-collaboration/presentation-mode.md "The HUD"):
// what the show calls a slide nobody has named, read off the slide itself. The text with the
// most weight on it: its type size (textSize by textScale) times its length (up to
// HEADLINE_LENGTH_CAP characters), so a heading outweighs a huge short figure ("86k") and a large
// statement outweighs a small eyebrow; the topmost on a tie. On one line, cut to
// SLIDE_HEADLINE_MAX characters. Only text showing at step 0 counts ("Jump to a slide"): text a build brings in
// later never names the slide, so the name never gives away what is still to come. Pure.
import {
  cutText,
  pagePlaceName,
  pagesOf,
  presentedBuild,
  LABEL_FONT_PX,
  resolveSlide,
  type Slide,
  type Tab,
  type TextSize,
} from '@livedocuments/document';
import { pageTitleOf } from './page-title';

// Longer than a row shows; the row truncates with an ellipsis.
export const SLIDE_HEADLINE_MAX = 80;
// Past this many characters a text weighs no more for being longer (a paragraph is no headline).
const HEADLINE_LENGTH_CAP = 40;

const SIZE: Record<string, number> = { sm: 12, md: 14, lg: 18, xl: 24, scale: 14 };

// A preset's weight from the table; an exact px from the Text Size slider on the same footing,
// by its ratio to Medium on the canvas (22px there weighs what `md` does here).
function sizeWeight(size: TextSize | undefined): number {
  if (typeof size === 'number') return ((SIZE.md ?? 14) * size) / LABEL_FONT_PX.md;
  return SIZE[size ?? 'md'] ?? 14;
}

export function slideHeadline(slide: Slide, tab: Tab | undefined): string | null {
  if (!tab) return null;
  let best: { label: string; size: number; y: number } | null = null;
  for (const el of presentedBuild(resolveSlide(slide, tab), 0).shown) {
    if (el.type !== 'text') continue;
    const label = (el.label ?? '').replace(/\s+/g, ' ').trim();
    if (!label) continue;
    const size =
      sizeWeight(el.textSize) * (el.textScale ?? 1) * Math.min(label.length, HEADLINE_LENGTH_CAP);
    if (!best || size > best.size + 0.01 || (Math.abs(size - best.size) <= 0.01 && el.y < best.y)) {
      best = { label, size, y: el.y };
    }
  }
  if (!best) return null;
  return best.label.length > SLIDE_HEADLINE_MAX
    ? `${cutText(best.label, SLIDE_HEADLINE_MAX - 1)}…`
    : best.label;
}

/** What a presented slide is called by its words, or null when only its place names it (presentation-mode.md "Jump
 *  to a slide"). A page slide is named as its thumbnail in Contents is (Work Tracker 1656): its own name, the page's
 *  name, else the page's title (pageTitleOf, the very reading Contents' row takes: the biggest words, so a Title
 *  Slide's title, never a longer subtitle). An element slide: its own name, the headline on it, then its tab's name. */
export function presentedSlideTitle(slide: Slide, tab: Tab | undefined): string | null {
  const own = slide.name?.trim();
  if (own) return own;
  const page = pageSlidePlace(slide, tab);
  if (page) {
    const named = page.page.name?.trim();
    if (named) return named;
    return pageTitleOf(resolveSlide(slide, tab)) ?? null;
  }
  const headline = slideHeadline(slide, tab);
  if (headline) return headline;
  return tab?.name?.trim() || null;
}

/** What a presented slide is called: its title (presentedSlideTitle), else its place: a page slide's in its tab, as its
 *  Contents row says ("Slide 2"), an element slide's in the show. */
export function presentedSlideName(slide: Slide, tab: Tab | undefined, index: number): string {
  const title = presentedSlideTitle(slide, tab);
  if (title) return title;
  const page = pageSlidePlace(slide, tab);
  return page ? pagePlaceName(page.page, page.at) : `Slide ${index + 1}`;
}

// The page a page slide shows and its place among its tab's pages; null for an element slide or a page gone.
function pageSlidePlace(
  slide: Slide,
  tab: Tab | undefined,
): { page: ReturnType<typeof pagesOf>[number]; at: number } | null {
  if (!slide.pageId || !tab) return null;
  const pages = pagesOf(tab);
  const at = pages.findIndex((p) => p.id === slide.pageId);
  const page = pages[at];
  return page ? { page, at } : null;
}
