// A site's HTML (docs/specs/030-site/site-model.md "Rendering"): each section's tree as semantic markup, every node
// tagged with its id (`data-node`) and every section with its own (`data-section`), so the editor can select what was
// pressed. No script; links and pictures are checked before they are written.
import { addressSpans } from './addresses';
import { docsBase, isConnected, isConnectedKind, postsBase } from './connected';
import { connectedHtml, NOTHING_YET, noticeHtml, type ConnectedState } from './connected-html';
import { animAttrs, risesByWord, riseWordsHtml } from './animation';
import { artSvg, iconSvg } from './render-art';
import { backdropHtml } from './render-backdrop';
import { groundOf } from './fills';
import { isLogo, logoHtml, logoShows, marqueeHtml } from './render-logo';
import { resolveProps } from './breakpoints';
import { hiddenEverywhere, LONG_CLASSES, longStep, nodeClass, POSTER_CLASS } from './render-css';
import { isCollectionRoute, isRouteShape } from './routes';
import { navPages, pageParents } from './site-map';
import { contactAction, isContactForm } from './contact';
import { autoLink } from './auto-link';
import {
  LINKED_ITEM_CLASS,
  coverLinkHtml,
  isLinkableItem,
  planItemLink,
  titleLinkHtml,
} from './item-link';
import {
  chapterHtml,
  embedGo,
  firstMedia,
  isMedia,
  mediaHtml,
  videoGo,
  type MediaCtx,
  type MediaState,
} from './render-media';
import { framedTree, pictureClass, type FramedNode } from './pictures';
import { conceptHtml, conceptOf } from './concept-graphic';
import { darkScope } from './dark-scope';
import { darkPalette, isPoster, LONG_HEADING } from './theme';
import { stickyClasses } from './sticky-header';
import { sectionRoot } from './tree';
import type { SiteLink, SiteNode, SiteSection, Site, SitePage } from './types';

export type RenderOptions = {
  /** Drawn in the editor: links stay inert (`href` kept for reading, but the editor stops them) and nothing reveals. */
  editor?: boolean;
  /** The page being drawn, marked as the current one in the navigation. */
  pageId?: string;
  /** A page link's address; absent is its route. Return null to leave the link out. */
  linkFor?: (link: SiteLink) => string | null;
  /** Whether this section may hold the page's one `<h1>` (its first Display or Heading 1 text); every other one is
   *  an `<h2>`, styled the same. A page gives it to its first section after the header (renderSitePage). Default
   *  true, for a section drawn on its own. */
  h1?: boolean;
  /** The page's heading outline so far, shared by its sections (renderSitePage), so no heading level is skipped on the
   *  way down and the page keeps one `<h1>`. Absent: the section's own. */
  outline?: Outline;
  /** What each connected section draws, by section id (docs/specs/050-connected-content). Absent draws its skeleton. */
  connected?: Readonly<Record<string, ConnectedState>>;
  /** The post or docs page being drawn: an Articles section's article on its post page, or a Docs section's page. */
  item?: { sectionId: string; itemId: string };
  /** What is known of its videos and embeds beyond the site's data (docs/specs/030-site/video-and-embeds.md). */
  media?: MediaState;
};

/** A page's headings so far: the last level written, and whether its `<h1>` is. */
export type Outline = { last: number; h1: boolean };

const ESC: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);

// An email address or a web address in words (hello@fieldwork.studio, www.fieldwork.studio/journal): one long "word"
// a narrow column would otherwise break between any two letters, or hyphenate. It may break only after its @ or a
// slash, or before a dot (render-css.ts `.ls-addr`). A full stop or a comma after it is the sentence's, not the
// address's. addresses.ts finds them in one pass.

/** Words as HTML, each address in them breakable only at its @, a slash or a dot. */
export function wordsHtml(text: string): string {
  let out = '';
  let at = 0;
  for (const [start, end] of addressSpans(text)) {
    out += escapeHtml(text.slice(at, start));
    const parts = text.slice(start, end).split(/(?<=[@/])|(?=\.)/);
    out += `<span class="ls-addr">${parts.map(escapeHtml).join('<wbr>')}</span>`;
    at = end;
  }
  return out + escapeHtml(text.slice(at));
}

/** Whether a path a browser reads as another host's: `//host`, and `/\host`, which every browser reads the same way
 *  (a tab or newline inside is refused before this, since browsers drop them). */
const isOtherHost = (path: string) => /^\/[\\/]/.test(path);

/** Whether an address holds a control character (a tab or newline a browser would drop, a NUL). */
const hasControl = (value: string) => [...value].some((c) => c.charCodeAt(0) < 0x20);

/** A link address that is safe to write: http(s), mailto, tel, a site path or an in-page anchor. */
export function safeHref(href: string): string | null {
  const h = href.trim();
  if (hasControl(h)) return null;
  if (/^(https?:|mailto:|tel:)/i.test(h)) return h;
  if (/^[/#]/.test(h) && !isOtherHost(h)) return h;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(h)) return `https://${h}`;
  return null;
}

/** A picture address that is safe to write: https, a site path, or an inline raster or SVG picture. */
export function safeSrc(src: string): string | null {
  const s = src.trim();
  if (hasControl(s)) return null;
  if (/^https:\/\//i.test(s)) return s;
  if (s.startsWith('/') && !isOtherHost(s)) return s;
  if (/^data:image\/(png|jpeg|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(s)) return s;
  return null;
}

type Ctx = {
  site: Site;
  options: RenderOptions;
  pages: Map<string, SitePage>;
  /** How many `<h1>`s this section may still write: one page, one `<h1>`. */
  h1Left: number;
  /** The page's heading outline (RenderOptions.outline, else this section's own). */
  outline: Outline;
  /** The level each heading style was first written at in this section (headingLevel). */
  levels: Map<number, number>;
  /** A published Contact section being drawn: its id, whether its form is drawn yet, and whether a node is inside it
   *  (contact.ts). */
  contact?: { sid: string; drawn: boolean; inside: boolean };
  /** The header being drawn's buttons hidden from its row at Tablet or Phone, drawn again at its menu's foot. */
  menuButtons?: string;
  /** The section being drawn's figure slots (FIGURE_SLOTS): their words wear a heading's look but are not headings. */
  figure?: readonly string[];
  /** The section being drawn's kind: only a Work section's items link (item-link.ts). */
  kind?: SiteSection['kind'];
  /** The linked item being drawn's title, and its address when the title holds the link. */
  itemTitle?: { id: string; href: string | null };
  /** A Media section's layout and its film, which its chapters play; and the item being drawn's own, which a button
   *  with no link in it opens. */
  media?: { variant: string; film: SiteNode | null; item?: SiteNode | null };
};

/** The slots whose words are figures, not headings (site-model.md "A page has one `<h1>`"): a stat's number, a plan's
 *  price, a contact detail set large, a quote and a numbered row's number wear a heading's style for their size, but
 *  are drawn as a `<p>` so the page's outline holds only its headings. By slot name, so a site saved before keeps its
 *  look and gains it. */
const FIGURE_SLOTS: Partial<Record<SiteSection['kind'], readonly string[]>> = {
  stats: ['Item Title'],
  pricing: ['Item Meta'],
  contact: ['Item Text'],
  testimonials: ['Item Text'],
};
const isFigure = (node: SiteNode, ctx: Ctx) =>
  node.name === 'Number' || (!!node.name && !!ctx.figure?.includes(node.name));

/** The class that sizes a heading to its words (theme-studio.md "Long headings", "Poster Headings"), or none. */
function sizedToWords(node: SiteNode, ctx: Ctx): string {
  if (isFigure(node, ctx)) return '';
  const { textStyle, text } = node.props;
  if (ctx.kind === 'hero' && textStyle === 'display' && isPoster(ctx.site.theme, text))
    return ` ${POSTER_CLASS}`;
  const step = longStep(node);
  return step ? ` ${LONG_CLASSES[LONG_HEADING.indexOf(step)]}` : '';
}

/** A header's buttons hidden from its row at a smaller width, for the foot of its phone menu (section-library.md "A
 *  header's hidden button is in its menu"): each a plain copy in its own style, shown (`ls-ma-t`, `ls-ma-p`) only at
 *  the widths that hide it. A button hidden at Desktop too, or with no link, is left out. */
function menuButtonsHtml(root: SiteNode, ctx: Ctx): string {
  const out: string[] = [];
  const walk = (n: SiteNode) => {
    if (n.type === 'button' && !n.props.hidden) {
      const href = hrefOf(n.props.link, ctx);
      const at = [
        resolveProps(n, 'tablet').hidden ? ' ls-ma-t' : '',
        resolveProps(n, 'phone').hidden ? ' ls-ma-p' : '',
      ].join('');
      if (href && at)
        out.push(
          `<a class="ls-btn ls-btn-${n.props.variant ?? 'primary'}${at}" href="${escapeHtml(href)}">${wordsHtml(n.props.text ?? '')}</a>`,
        );
    }
    for (const c of n.children ?? []) if (!hiddenEverywhere(c)) walk(c);
  };
  walk(root);
  return out.length ? `<div class="ls-menu-acts">${out.join('')}</div>` : '';
}

const hasField = (n: SiteNode): boolean => n.type === 'field' || (n.children ?? []).some(hasField);

/** Whether `node` is a Contact form's own block: it holds every field and send button below it (a button with no link
 *  of its own), and no one stack inside it holds them all. A row of the details beside the form is passed down to the
 *  form's stack, so the thanks replaces only the fields and button (section-library.md "Where the answers go"). */
function isFormBlock(node: SiteNode, ctx: Ctx): boolean {
  if (!hasField(node)) return false;
  const part = (n: SiteNode) =>
    n.type === 'field' || (n.type === 'button' && !hrefOf(n.props.link, ctx));
  const parts = (n: SiteNode): number =>
    (part(n) ? 1 : 0) + (n.children ?? []).reduce((sum, k) => sum + parts(k), 0);
  const all = parts(node);
  return !(node.children ?? []).some((k) => k.type === 'stack' && parts(k) === all);
}

// A Contact form's hidden parts (docs/specs/040-publishing/hosting.md "Contact answers"), as a Form section's: the
// section it is, the stamp the form script fills, and the honeypot.
const contactHidden = (sid: string) =>
  `<input type="hidden" name="_section" value="${sid}"><input type="hidden" name="_ts" value=""><div class="ls-cx-hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>`;

function hrefOf(link: SiteLink | undefined, ctx: Ctx): string | null {
  if (!link) return null;
  if (ctx.options.linkFor) return ctx.options.linkFor(link);
  switch (link.kind) {
    case 'page': {
      const page = ctx.pages.get(link.pageId);
      return page && !isCollectionRoute(page.route) && isRouteShape(page.route) ? page.route : null;
    }
    case 'url':
      return safeHref(link.url);
    case 'email':
      return /^[^\s@<>"]+@[^\s@<>"]+$/.test(link.email) ? `mailto:${link.email}` : null;
    case 'section':
      return `#s-${link.sectionId}`;
  }
}

const TEXT_TAG: Record<string, string> = { display: 'h1', h1: 'h1', h2: 'h2', h3: 'h3' };

const attrs = (node: SiteNode, cls: string) => {
  const reveal = node.props.reveal === 'theme' ? ' ls-reveal' : '';
  return `class="${cls} ${nodeClass(node.id)}${reveal}" data-node="${escapeHtml(node.id)}"${animAttrs(node)}`;
};

/** The navigation's pages as a tree: each shown page under its nearest shown ancestor (pageParents), in page order. */
function navTree(
  pages: readonly SitePage[],
): { page: SitePage; kids: { page: SitePage; depth: number }[] }[] {
  const shown = navPages(pages);
  const ids = new Set(shown.map((p) => p.id));
  const parents = pageParents(pages);
  const shownParent = (id: string): string | null => {
    let at = parents.get(id) ?? null;
    while (at && !ids.has(at)) at = parents.get(at) ?? null;
    return at;
  };
  const under = new Map<string | null, SitePage[]>();
  for (const p of shown) {
    const parent = shownParent(p.id);
    under.set(parent, [...(under.get(parent) ?? []), p]);
  }
  const below = (id: string, depth: number): { page: SitePage; depth: number }[] =>
    (under.get(id) ?? []).flatMap((p) => [{ page: p, depth }, ...below(p.id, depth + 1)]);
  return (under.get(null) ?? []).map((page) => ({ page, kids: below(page.id, 1) }));
}

const NAV_CHEVRON = `<svg class="ls-nav-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

function navHtml(node: SiteNode, ctx: Ctx): string {
  // The page being read is `page`; the parent whose dropdown holds it is `true` (section-library.md "Nested pages").
  const link = (p: SitePage, extra = '', inner = escapeHtml(p.title), holds = false) => {
    const href =
      hrefOf({ kind: 'page', pageId: p.id }, ctx) ?? (isRouteShape(p.route) ? p.route : '#');
    const current =
      p.id === ctx.options.pageId ? ' aria-current="page"' : holds ? ' aria-current="true"' : '';
    return `<a href="${escapeHtml(href)}"${current}${extra}>${inner}</a>`;
  };
  // Depth as a class, never a style attribute (the published page's CSP has no inline styles); deeper ones share 3.
  const deep = (depth: number) => ` class="ls-nav-d${Math.min(depth, 3)}"`;
  const tree = navTree(ctx.site.pages);
  const holdsCurrent = (kids: { page: SitePage }[]) =>
    kids.some((k) => k.page.id === ctx.options.pageId);
  const links = tree
    .map(({ page, kids }) =>
      kids.length
        ? `<div class="ls-nav-drop">${link(page, ' aria-haspopup="true"', `${escapeHtml(page.title)}${NAV_CHEVRON}`, holdsCurrent(kids))}<div class="ls-nav-sub">${kids.map((k) => link(k.page, deep(k.depth))).join('')}</div></div>`
        : link(page),
    )
    .join('');
  const menuLinks = tree
    .map(
      ({ page, kids }) =>
        link(page, '', escapeHtml(page.title), holdsCurrent(kids)) +
        kids.map((k) => link(k.page, deep(k.depth))).join(''),
    )
    .join('');
  const menu = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;
  return `<nav ${attrs(node, 'ls-nav')} aria-label="Main"><div class="ls-nav-links">${links}</div><details class="ls-menu"><summary aria-label="Menu">${menu}</summary><div class="ls-menu-links">${menuLinks}${ctx.menuButtons ?? ''}</div></details></nav>`;
}

/** Whether a box is painted in the text colour (a dark band on a light page). */
function inkGround(p: SiteNode['props']): boolean {
  const ground = groundOf(p.background);
  return !!ground && 'token' in ground && ground.token === 'text';
}

function nodeHtml(node: SiteNode, ctx: Ctx, section?: SiteSection): string {
  if (!section && hiddenEverywhere(node)) return '';
  const p = node.props;
  const kids = () => (node.children ?? []).map((c) => nodeHtml(c, ctx)).join('');
  // A background picture or video, behind everything else in its box (render-backdrop.ts).
  const bg = () => backdropHtml(node, escapeHtml, safeSrc);
  switch (node.type) {
    case 'section': {
      if (section) {
        ctx.figure = FIGURE_SLOTS[section.kind];
        ctx.kind = section.kind;
        ctx.media =
          section.kind === 'video' || section.kind === 'embed'
            ? { variant: section.variant ?? '', film: firstMedia(node) }
            : undefined;
      }
      const tag =
        section?.kind === 'header' ? 'header' : section?.kind === 'footer' ? 'footer' : 'section';
      const width = p.width && p.width !== 'normal' ? ` ls-w-${p.width}` : '';
      // A band in the text colour, which a dark palette keeps dark: the Bar header in its surface (headerBandCss),
      // any other band with its colours swapped (bandDarkCss).
      const band = !inkGround(p) ? '' : section?.kind === 'header' ? ' ls-hd-band' : ' ls-band';
      const sid = section
        ? ` id="s-${escapeHtml(section.id)}" data-section="${escapeHtml(section.id)}"`
        : '';
      if (section && isConnectedKind(section.kind)) {
        // The editor's Live badge (connected-content.md "On the canvas") reads `data-live`: the app it reads.
        const live =
          ctx.options.editor && isConnected(section)
            ? ` data-live="${escapeHtml(section.source.app)}"`
            : '';
        return `<${tag} ${attrs(node, `ls-sec${width} ls-cx ls-cxs-${section.kind}`)}${sid} data-connected="${section.kind}"${live}>${bg()}<div class="ls-in">${kids()}${connectedBlock(section, ctx)}</div></${tag}>`;
      }
      // A published Contact form posts (contact.ts): its first block holding fields is drawn as the form.
      const contact =
        section && !ctx.options.editor && isContactForm(ctx.site, section)
          ? { sid: escapeHtml(section.id), drawn: false, inside: false }
          : undefined;
      // Fields straight in the section, in no block of their own: the section's whole content is the form, drawn
      // as no box (`.ls-cf`, display: contents) so the layout is the section's.
      const whole = !!contact && (node.children ?? []).some((c) => c.type === 'field');
      if (contact && whole) contact.drawn = contact.inside = true;
      ctx.contact = contact;
      ctx.menuButtons = section?.kind === 'header' ? menuButtonsHtml(node, ctx) : undefined;
      const inner = kids();
      ctx.contact = undefined;
      ctx.menuButtons = undefined;
      const body =
        contact && whole
          ? `<div class="ls-ct"><div class="ls-cx-sent" id="form-sent-${contact.sid}" tabindex="-1"><p class="ls-t-lead">Thanks, your message was sent.</p></div><form class="ls-cf" data-form="${contact.sid}" method="post" action="${contactAction(contact.sid)}">${contactHidden(contact.sid)}${inner}<div class="ls-cx-failed" id="form-error-${contact.sid}" role="alert"><p>Your message couldn't be sent. Try again.</p></div></form></div>`
          : inner;
      // A Concept Graphic section's picture after its words (concept-graphic.ts).
      const graphic = section?.kind === 'concept' ? conceptBlock(section, ctx) : '';
      const stick = section?.kind === 'header' ? stickyClasses(node) : '';
      return `<${tag} ${attrs(node, `ls-sec${width}${band}${stick}`)}${sid}>${bg()}<div class="ls-in">${body}${graphic}</div></${tag}>`;
    }
    case 'stack': {
      // Equal heights pin each child's last button or link to its foot (baseCss), at whichever width asks for it.
      const eq =
        p.equalHeight || node.overrides?.tablet?.equalHeight || node.overrides?.phone?.equalHeight
          ? ' ls-eq'
          : '';
      const c = ctx.contact;
      if (c && !c.drawn && isFormBlock(node, ctx)) {
        c.drawn = true;
        c.inside = true;
        const inner = kids();
        c.inside = false;
        // The sent message stands in the form's place and the failed one is the form's own last part, under its button
        // whatever the section's layout (section-library.md "Where the answers go"); the wrapper, which the script
        // finds both in (FORM_JS), draws no box of its own.
        return `<div class="ls-ct"><div class="ls-ct-sent ls-stack ${nodeClass(node.id)}"><div class="ls-cx-sent" id="form-sent-${c.sid}" tabindex="-1"><p class="ls-t-lead">Thanks, your message was sent.</p></div></div><form ${attrs(node, `ls-stack${eq}`)} data-form="${c.sid}" method="post" action="${contactAction(c.sid)}">${contactHidden(c.sid)}${inner}<div class="ls-cx-failed" id="form-error-${c.sid}" role="alert"><p>Your message couldn't be sent. Try again.</p></div></form></div>`;
      }
      const m = ctx.media;
      if (m && node.name === 'Item') {
        m.item = firstMedia(node);
        const chapter =
          m.variant === 'video.chapters' ? chapterHtml(node, m.film, mediaCtx(ctx)) : '';
        const inner = kids();
        m.item = null;
        return `<div ${attrs(node, `ls-stack${eq} ls-md-item${chapter ? ' ls-md-row-of' : ''}`)}>${bg()}${inner}${chapter}</div>`;
      }
      // What the page's script turns into tabs, or a player with a list beside it; as it stands, each in turn.
      const part =
        m && node.name === 'Items' && !ctx.options.editor
          ? m.variant === 'embed.tabs'
            ? ' data-tabs'
            : m.variant === 'video.playlist'
              ? ' data-list'
              : ''
          : '';
      const look = `${p.over ? ' ls-over' : ''}${p.bleed ? ' ls-bleed' : ''}${p.ruled ? ' ls-ruled' : ''}${p.marquee ? ' ls-mq' : ''}${inkGround(p) ? ' ls-band' : ''}`;
      const href = isLinkableItem(ctx.kind, node) ? hrefOf(p.link, ctx) : null;
      if (href) return linkedItemHtml(node, href, `ls-stack${eq}${look}`, bg, kids, ctx);
      const inner = logoItemHtml(node, ctx) ?? kids();
      return `<div ${attrs(node, `ls-stack${eq}${look}`)}${part}>${bg()}${p.marquee ? marqueeHtml(inner) : inner}</div>`;
    }
    case 'text': {
      const style = p.textStyle ?? 'body';
      let tag = isFigure(node, ctx) ? 'p' : (TEXT_TAG[style] ?? 'p');
      if (tag !== 'p') tag = `h${headingLevel(Number(tag[1]), ctx)}`;
      // A Rise heading's words each rise on their own (animation.md); its name is still the whole heading.
      const words = risesByWord(node)
        ? ` aria-label="${escapeHtml(p.text ?? '')}">${riseWordsHtml(p.text ?? '', wordsHtml)}`
        : `>${ctx.itemTitle?.id === node.id ? titleLinkHtml(wordsHtml(p.text ?? ''), ctx.itemTitle.href) : wordsHtml(p.text ?? '')}`;
      return `<${tag} ${attrs(node, `ls-text ls-t-${style}${sizedToWords(node, ctx)}`)}${words}</${tag}>`;
    }
    case 'button':
    case 'link': {
      // A link with no address of its own whose words are an email or a phone number goes there (auto-link.ts).
      const href = hrefOf(
        p.link ?? (node.type === 'link' ? (autoLink(p.text) ?? undefined) : undefined),
        ctx,
      );
      // A link's logo (a header's, left of the site name: section-library.md "A header's logo sits left of its
      // name"): decorative, since the words beside it say where the link goes. `src` leads, so the editor's
      // deferPictures finds it as it finds an image node's.
      const logo = node.type === 'link' && p.src ? safeSrc(p.src) : null;
      const cls =
        node.type === 'button'
          ? `ls-btn ls-btn-${p.variant ?? 'primary'}`
          : `ls-link${p.variant === 'ghost' ? ' ls-plain' : ''}${logo ? ' ls-has-logo' : ''}`;
      const style = p.textStyle ? ` ls-t-${p.textStyle}` : '';
      const label =
        (logo
          ? `<img src="${escapeHtml(logo)}" alt="" aria-hidden="true" class="ls-logo" sizes="160px" decoding="async">`
          : '') + wordsHtml(p.text ?? '');
      // A Contact form's button with no link of its own sends it.
      if (node.type === 'button' && ctx.contact?.inside && !href)
        return `<button ${attrs(node, cls + style)} type="submit">${label}</button>`;
      if (href) return `<a ${attrs(node, cls + style)} href="${escapeHtml(href)}">${label}</a>`;
      // A button with no link of its own, in an item with a film or an embed, opens it (File Shelf's Open Live).
      const own = node.type === 'button' && !ctx.options.editor ? ctx.media?.item : null;
      const go = own ? openerOf(own, ctx) : '';
      if (go)
        return `<a ${attrs(node, cls + style)}${go} data-of="${escapeHtml(own!.id)}">${label}</a>`;
      // A link that goes nowhere is its words (site-model.md): a footer line with no link reads as text.
      return node.type === 'link'
        ? `<span ${attrs(node, cls + style)}>${label}</span>`
        : `<a ${attrs(node, cls + style)} role="link" aria-disabled="true">${label}</a>`;
    }
    case 'image': {
      if (p.logo)
        return logoHtml(node, (cls) => attrs(node, cls), p.alt ?? '', escapeHtml, safeSrc);
      // One with nothing in it yet is the plain picture to a visitor, and says what it waits for in the editor.
      if (isMedia(p) || (p.media && ctx.options.editor))
        return mediaHtml(node, { ...mediaCtx(ctx), attrs: (cls) => attrs(node, cls) });
      const src = p.src ? safeSrc(p.src) : null;
      const inner = src
        ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(p.alt ?? '')}" loading="lazy" decoding="async"${(node as FramedNode).share ? ` data-share data-of="${escapeHtml(node.id)}"` : ''}>`
        : artSvg(p.art ?? 'blob', node.id);
      const label = !src && p.alt ? ` role="img" aria-label="${escapeHtml(p.alt)}"` : '';
      return `<figure ${attrs(node, `ls-img${pictureClass(p)}`)}${label}>${inner}</figure>`;
    }
    case 'icon':
      return `<span ${attrs(node, 'ls-icon')}>${iconSvg(p.icon)}</span>`;
    case 'divider':
      return `<hr ${attrs(node, 'ls-rule')}>`;
    case 'nav':
      return navHtml(node, ctx);
    case 'field': {
      const label = escapeHtml(p.text ?? 'Field');
      const ph = p.placeholder ? ` placeholder="${escapeHtml(p.placeholder)}"` : '';
      const name = escapeHtml(node.id);
      const editorAttr = ctx.options.editor ? ' tabindex="-1" readonly' : '';
      const control =
        p.fieldKind === 'textarea'
          ? `<textarea name="${name}"${ph}${editorAttr}></textarea>`
          : `<input type="${p.fieldKind === 'email' ? 'email' : 'text'}" name="${name}"${ph}${p.fieldKind === 'email' && !ctx.options.editor ? ' autocomplete="email"' : ''}${editorAttr}>`;
      return `<label ${attrs(node, 'ls-field')}><span>${label}</span>${control}</label>`;
    }
  }
}

const mediaCtx = (ctx: Ctx): Omit<MediaCtx, 'attrs'> => ({
  editor: !!ctx.options.editor,
  state: ctx.options.media ?? {},
  esc: escapeHtml,
  safeSrc,
});

/** What a button opens: the film's or embed's own press, large over the page. */
function openerOf(node: SiteNode, ctx: Ctx): string {
  const { video, embed, media } = node.props;
  const at = mediaCtx(ctx);
  if (media === 'video') return video ? videoGo(video, at, { big: true }) : '';
  return embed && embed.kind !== 'card' ? embedGo(embed, at, { big: true }) : '';
}

/** A Work project that links (item-link.ts): its title holds the link, or the item's own cover does. The editor draws
 *  neither, only the title marked for its hover, so a press selects what is under it. */
function linkedItemHtml(
  node: SiteNode,
  href: string,
  cls: string,
  bg: () => string,
  kids: () => string,
  ctx: Ctx,
): string {
  const plan = planItemLink(node);
  const to = ctx.options.editor ? null : escapeHtml(href);
  const outer = ctx.itemTitle;
  ctx.itemTitle = plan.titleId ? { id: plan.titleId, href: plan.inTitle ? to : null } : undefined;
  const inner = kids();
  ctx.itemTitle = outer;
  const cover =
    to && !plan.inTitle ? coverLinkHtml(to, escapeHtml(plan.name), plan.coverArrow) : '';
  return `<div ${attrs(node, `${cls}${LINKED_ITEM_CLASS}`)}>${bg()}${inner}${cover}</div>`;
}

/** A logo's item (a stack holding a logo): its logo named by its words, which it stands in for while it draws a
 *  picture (section-library.md "A logo may be a picture"). Null for any other stack. */
function logoItemHtml(node: SiteNode, ctx: Ctx): string | null {
  const kids = node.children ?? [];
  const logo = kids.find(isLogo);
  if (!logo) return null;
  const shows = logoShows(logo, safeSrc) && !hiddenEverywhere(logo);
  // Its words name it; a picture carried in from another layout keeps its own description for when it has none.
  const name =
    kids.find((c) => c.type === 'text' && c.props.text)?.props.text || logo.props.alt || '';
  return kids
    .map((c) => {
      if (c === logo)
        return shows ? logoHtml(c, (cls) => attrs(c, cls), name, escapeHtml, safeSrc) : '';
      if (shows && c.type === 'text') return '';
      return nodeHtml(c, ctx);
    })
    .join('');
}

/** A Concept Graphic's picture in the theme's palette, and in its dark one where that applies. */
function conceptBlock(section: SiteSection, ctx: Ctx): string {
  const theme = ctx.site.theme;
  // A component's use draws the component's rows, as it draws its tree.
  return conceptHtml(
    { variant: section.variant, concept: conceptOf(ctx.site, section) },
    {
      light: theme.palette,
      dark: darkScope(theme, { editor: !!ctx.options.editor }) ? darkPalette(theme) : null,
    },
  );
}

/** A connected section's content after its own nodes: what it read, its skeleton, or why it has nothing. */
function connectedBlock(section: SiteSection, ctx: Ctx): string {
  if (!isConnected(section))
    return noticeHtml(
      ctx.options.editor
        ? 'Not connected yet. Choose what this section shows with Connect Content.'
        : NOTHING_YET,
    );
  const page = ctx.pages.get(section.pageId);
  const base = docsBase(ctx.site, section);
  const item = ctx.options.item?.sectionId === section.id ? ctx.options.item.itemId : undefined;
  const h1 = ctx.h1Left > 0;
  if (h1 && (section.kind === 'docs' || section.kind === 'form')) ctx.h1Left -= 1;
  return connectedHtml(section.source, ctx.options.connected?.[section.id], {
    editor: !!ctx.options.editor,
    sectionId: section.id,
    postsBase: postsBase(ctx.site, section),
    docsBase: base,
    docsFront: page?.route ?? base,
    ...(section.source.kind === 'docs' && section.source.startTab
      ? { docsFrontTab: section.source.startTab }
      : {}),
    ...(item ? { itemId: item } : {}),
    h1,
  });
}

function ctxOf(site: Site, options: RenderOptions): Ctx {
  const noH1 = options.h1 === false;
  return {
    site,
    options,
    pages: new Map(site.pages.map((p) => [p.id, p])),
    h1Left: noH1 ? 0 : 1,
    outline: options.outline ?? { last: noH1 ? 1 : 0, h1: noH1 },
    levels: new Map(),
  };
}

/** The level a heading in style level `wanted` is written at (site-model.md "A page has one `<h1>`"): the first of the
 *  section that may hold the page's `<h1>` is it, whatever its style; any other Display or Heading 1 is an `<h2>`; and
 *  none is ever more than one level under the heading before it, so the outline skips none. The look is the style's. */
function headingLevel(wanted: number, ctx: Ctx): number {
  const o = ctx.outline;
  // A style keeps the level it was first written at in this section, so sibling headings (every plan's name) match.
  const kept = ctx.levels.get(wanted);
  let level = kept ?? wanted;
  if (kept === undefined && ctx.h1Left > 0) {
    ctx.h1Left = 0;
    level = 1;
  } else if (level === 1) level = 2;
  level = Math.min(level, o.last + 1);
  if (level === 1 && o.h1) level = 2;
  if (level === 1) o.h1 = true;
  if (kept === undefined) ctx.levels.set(wanted, level);
  o.last = level;
  return level;
}

/** One section as HTML. */
export function renderSectionHtml(
  site: Site,
  section: SiteSection,
  options: RenderOptions = {},
): string {
  return nodeHtml(
    framedTree(sectionRoot(site, section), section.variant),
    ctxOf(site, options),
    section,
  );
}
