// The document around a rendered page (docs/specs/040-publishing/publishing.md "Pages"): the renderer draws the
// sections; the build puts the site-wide header in `<header>`, the page's own sections in `<main>`, the footer in
// `<footer>` (each `display: contents`, so the layout is the renderer's), adds Skip to Content, a visually hidden
// `<h1>` when the page has none, and the badge. Pure.

import { esc, scanTags } from './html';
import { elementRanges, sectionRanges, type Range } from './tree';

export type SectionRole = 'header' | 'page' | 'footer';

export const BADGE_HOME = 'https://www.livesite.app/?ref=made-with';
export const REPORT_PATH = '/.well-known/report';

/** "Made with livesite · Report" (abuse.md "Reporting a site"). */
export function badgeHtml(): string {
  return `<p class="ls-badge">Made with <a href="${BADGE_HOME}">livesite</a> · <a href="${REPORT_PATH}" rel="nofollow">Report</a></p>`;
}

type Edit = { at: number; text: string; order: number };

function applyEdits(html: string, edits: Edit[]): string {
  // Later positions first, so earlier offsets stay true; at one position, the order given.
  const sorted = [...edits].sort((a, b) => b.at - a.at || b.order - a.order);
  let out = html;
  for (const e of sorted) out = out.slice(0, e.at) + e.text + out.slice(e.at);
  return out;
}

export type Landmarks = {
  html: string;
  /** Whether the page has an `<h1>` (its own, or the hidden one the build added). */
  hasH1: boolean;
};

/**
 * Wraps the sections in their landmarks. `roles` names each section id's role; a section the renderer drew as a
 * `<header>` or `<footer>` element already is left unwrapped. `main` is always present (empty for a page with no
 * sections of its own). `extraMain` is put at the top of `<main>`: the hidden `<h1>` when there is none.
 */
export function withLandmarks(
  html: string,
  roles: ReadonlyMap<string, SectionRole>,
  title: string,
  badge: boolean,
  mainContent?: string,
): Landmarks {
  const ranges = elementRanges(html);
  const sections = sectionRanges(ranges);
  const byRole = (role: SectionRole): Range[] =>
    [...sections.entries()]
      .filter(([id]) => roles.get(id) === role)
      .map(([, r]) => r)
      .sort((a, b) => a.tag.start - b.tag.start);
  const headers = byRole('header');
  const pages = byRole('page');
  const footers = byRole('footer');
  const hasH1 = scanTags(html).some((t) => !t.closing && t.name === 'h1');
  const edits: Edit[] = [];
  let order = 0;
  const wrap = (range: Range, tag: 'header' | 'footer', after = '') => {
    if (range.tag.name === tag) {
      if (after) edits.push({ at: range.close, text: after, order: order++ });
      return;
    }
    edits.push({ at: range.tag.start, text: `<${tag} class="ls-landmark">`, order: order++ });
    edits.push({ at: range.close, text: `${after}</${tag}>`, order: order++ });
  };
  if (mainContent !== undefined && pages.length > 0) {
    // The 404 page: the page's own sections go, and the content given takes their place.
    const stripped =
      html.slice(0, pages[0]!.tag.start) + html.slice(pages[pages.length - 1]!.close);
    return withLandmarks(stripped, roles, title, badge, mainContent);
  }
  const opening = mainContent ?? (hasH1 ? '' : `<h1 class="ls-hidden">${esc(title)}</h1>`);
  if (headers[0]) wrap(headers[0], 'header');
  // No sections of its own: `<main>` sits after the header (or at the start of the root) and before the footer.
  const mainStart =
    pages[0]?.tag.start ??
    headers[0]?.close ??
    footers[0]?.tag.start ??
    firstChildStart(ranges, html);
  const mainEnd = pages.length > 0 ? pages[pages.length - 1]!.close : mainStart;
  const openMain = `<main id="main" class="ls-landmark" tabindex="-1">${opening}`;
  if (pages.length === 0) edits.push({ at: mainStart, text: `${openMain}</main>`, order: order++ });
  else {
    edits.push({ at: mainStart, text: openMain, order: order++ });
    // `</main>` comes before anything else inserted where it ends (the footer's wrapper).
    edits.push({ at: mainEnd, text: '</main>', order: -1 });
  }
  if (footers[0]) wrap(footers[0], 'footer', badge ? badgeHtml() : '');
  const body = applyEdits(html, edits);
  const tail = !footers[0] && badge ? `<footer class="ls-landmark">${badgeHtml()}</footer>` : '';
  return { html: body + tail, hasH1: hasH1 || mainContent !== undefined || opening !== '' };
}

/** Where the root element's content starts (after the renderer's `.ls-site` opening tag), else 0. */
function firstChildStart(ranges: readonly Range[], html: string): number {
  const root = ranges[0];
  if (!root || root.tag.selfClosing) return 0;
  return Math.min(root.tag.end, html.length);
}

/** The whole document. */
export function documentHtml(lang: string, head: string, body: string): string {
  return `<!doctype html>\n<html lang="${esc(lang)}">\n<head>\n${head}\n</head>\n<body>\n<a class="ls-skip" href="#main">Skip to Content</a>\n${body}\n</body>\n</html>\n`;
}
