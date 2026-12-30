// A site's picture for its previews (docs/specs/006-site/site-snapshots.md "Site tabs"): the home page at
// Desktop, drawn by the site's own renderer (renderSitePage, as the editor's frames, its Export and the published
// site draw it) inside an SVG foreignObject, so the Explorer's thumbnail and the menu's This Site card show the site
// itself. DOM-free, for the api's export door: the page's HTML is made well-formed XML here, since a foreignObject
// in a picture is parsed as XML. Under the page sit the theme's background and the site's name in plain SVG, so a
// reader that drops foreign content still shows a card in the site's colours.
import { escapeHtml } from './render-html';
import { renderSitePage } from './render-page';
import { HOME_ROUTE } from './routes';
import type { Site, SiteNode } from './types';

/** The picture's size: Desktop's width and a first screen's height. */
export const SITE_THUMBNAIL_SIZE = { width: 1440, height: 900 } as const;

const SVG_NS = 'http://www.w3.org/2000/svg';
const XHTML_NS = 'http://www.w3.org/1999/xhtml';
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const isSpace = (c: string | undefined) => c !== undefined && /\s/.test(c);
/** After `i`, past any whitespace. */
function skipSpace(html: string, i: number): number {
  while (isSpace(html[i])) i++;
  return i;
}

type ScannedTag = {
  tag: string;
  attrs: [name: string, value: string | undefined][];
  closed: boolean;
  end: number;
};

/** The value of an attribute at `at` (quoted, else up to a space or `>`) and where it ends; null for none. */
function readValue(html: string, at: number): { value: string; end: number } | null {
  const quote = html[at];
  if (quote === '"' || quote === "'") {
    const close = html.indexOf(quote, at + 1);
    // A quoted value ends the attribute: a space, `>` or `/>` comes next. Else the quote is the value's first
    // character, as the expression this replaced read it.
    const end = close + 1;
    if (close !== -1 && (html[end] === '>' || isSpace(html[end]) || html.startsWith('/>', end)))
      return { value: html.slice(at, end), end };
  }
  let end = at;
  while (end < html.length && html[end] !== '>' && !isSpace(html[end])) end++;
  return end > at ? { value: html.slice(at, end), end } : null;
}

/** Start tags read from one document. A tag is read in one pass, not by a regular expression (one with a repeated
 *  attribute group backtracked exponentially on an unclosed tag), and what a failed read learnt is kept: where the
 *  attribute list from a point came to nothing, so no `<` reads the same attributes twice. */
function startTags(html: string): (lt: number) => ScannedTag | null {
  const dead = new Set<number>();
  // The start tag at `lt` (`<name attr=value ...>` or `.../>`), or null where none starts.
  return (lt) => {
    if (!/[a-zA-Z]/.test(html[lt + 1] ?? '')) return null;
    let i = lt + 2;
    while (i < html.length && /[\w:-]/.test(html[i]!)) i++;
    const tag = html.slice(lt + 1, i);
    const attrs: ScannedTag['attrs'] = [];
    // Each point the attribute list was read on from: the rest of the tag reads the same from any of them.
    const from: number[] = [];
    for (;;) {
      if (dead.has(i)) break;
      from.push(i);
      const at = skipSpace(html, i);
      if (html[at] === '>') return { tag, attrs, closed: false, end: at + 1 };
      if (html.startsWith('/>', at)) return { tag, attrs, closed: true, end: at + 2 };
      let nameEnd = at;
      while (nameEnd < html.length && !/[\s=>/]/.test(html[nameEnd]!)) nameEnd++;
      // An attribute follows whitespace and has a name.
      if (at === i || nameEnd === at) break;
      const eq = skipSpace(html, nameEnd);
      const value = html[eq] === '=' ? readValue(html, skipSpace(html, eq + 1)) : null;
      attrs.push([html.slice(at, nameEnd), value?.value]);
      i = value ? value.end : nameEnd;
    }
    for (const f of from) dead.add(f);
    return null;
  };
}

/** The tag written back as XML: each attribute quoted once (XML refuses a repeated one: the first wins, as in HTML),
 *  a bare one valued with its name, inline SVG in its namespace and a void element closed. */
function xmlTag({ tag, attrs, closed }: ScannedTag): string {
  const seen = new Set<string>();
  let fixed = '';
  for (const [name, value] of attrs) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (value === undefined) fixed += ` ${name}="${name}"`;
    else if (value[0] === '"' || value[0] === "'") fixed += ` ${name}=${value}`;
    else fixed += ` ${name}="${value}"`;
  }
  const ns = tag.toLowerCase() === 'svg' && !seen.has('xmlns') ? ` xmlns="${SVG_NS}"` : '';
  return `<${tag}${ns}${fixed}${closed || VOID.test(tag) ? ' /' : ''}>`;
}

/** HTML as the renderer writes it, as well-formed XHTML: void tags closed, bare and unquoted attributes quoted,
 *  inline SVG in its own namespace and any named entity XML does not know written as a number. */
export function htmlToXhtml(html: string): string {
  const text = html
    .replace(/&nbsp;/g, '&#160;')
    .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/gi, '&amp;');
  const tagAt = startTags(text);
  let out = '';
  let at = 0;
  for (let lt = text.indexOf('<'); lt !== -1; lt = text.indexOf('<', lt + 1)) {
    const tag = tagAt(lt);
    if (!tag) continue;
    out += text.slice(at, lt) + xmlTag(tag);
    at = tag.end;
    lt = tag.end - 1;
  }
  return out + text.slice(at);
}

/** CSS safe inside an XML element: nothing in it can end the CDATA section. */
const cdata = (css: string) => `<![CDATA[${css.replace(/]]>/g, ']] >')}]]>`;

/** Every picture node's address through `resolve`: a data URL kept, anything else to the art its slot falls back to
 *  (a picture in a picture cannot load an address). */
function withPictures(site: Site, resolve: (src: string) => string | null | undefined): Site {
  const map = (n: SiteNode): SiteNode => {
    let props = n.props;
    // An image's picture, or a link's logo (dropped, not replaced by art, when it cannot be read).
    if ((n.type === 'image' || n.type === 'link') && props.src && !props.src.startsWith('data:')) {
      const data = resolve(props.src);
      if (data) props = { ...props, src: data };
      else {
        const { src: _, ...rest } = props;
        props = rest;
      }
    }
    return {
      ...n,
      props,
      ...(n.children ? { children: n.children.map(map) } : {}),
    };
  };
  return {
    ...site,
    sections: site.sections.map((s) => ({ ...s, root: map(s.root) })),
    ...(site.components
      ? { components: site.components.map((c) => ({ ...c, root: map(c.root) })) }
      : {}),
  };
}

/** The site's home page as an SVG picture, or null for a site with no pages. `resolvePicture` gives an uploaded
 *  picture's data URL (the api reads them from the media service); without one, every picture draws as its art. */
export function siteThumbnailSvg(
  site: Site,
  opts: { resolvePicture?: (src: string) => string | null | undefined } = {},
): string | null {
  const home = site.pages.find((p) => p.route === HOME_ROUTE) ?? site.pages[0];
  if (!home) return null;
  const { width, height } = SITE_THUMBNAIL_SIZE;
  const page = renderSitePage(withPictures(site, opts.resolvePicture ?? (() => null)), home.id, {
    editor: true,
  });
  const palette = site.theme.palette;
  const name = site.settings.name.trim() || 'Untitled Site';
  // Fixed to the first screen: the page lays out at Desktop's width and is cut at the picture's foot.
  const frame = `<div xmlns="${XHTML_NS}" style="width:${width}px;height:${height}px;overflow:hidden;background:${escapeHtml(palette.background)}"><style>${cdata(page.css)}</style>${htmlToXhtml(page.html)}</div>`;
  return [
    `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="${escapeHtml(palette.background)}"/>`,
    `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" dominant-baseline="middle" font-family="Georgia, serif" font-size="96" fill="${escapeHtml(palette.text)}">${escapeHtml(name)}</text>`,
    `<foreignObject x="0" y="0" width="${width}" height="${height}">${frame}</foreignObject>`,
    `</svg>`,
  ].join('');
}
