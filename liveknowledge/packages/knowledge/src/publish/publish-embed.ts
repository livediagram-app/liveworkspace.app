// An embedded file on the public site (docs/specs/030-knowledgebase/publishing.md "Embedded files on the public site";
// blueprint P42): the page runs no script and its visitor holds no access, so an embed is a still card: the file's
// app mark and name, its picture whole (only for a file in the knowledgebase's own hands) or a placeholder saying why
// there is none, and Open in <App>. Every text is escaped. The picture is the file's own vector preview, served under
// the site in the visitor's appearance (light, and dark when there is one); failing that, the embed's own raster
// poster, a data URL the caller has checked.
import { brandMarkSvg } from '@liveworkspace/brand/svg';
import { LOCK_SVG, OPEN_SVG } from './publish-site-icons';
import { escapeHtml } from './publish-writing';

/** The apps an embed can show (@liveworkspace/element-model LIVE_EMBED_APPS). */
export type PublishedEmbedApp =
  'livediagram' | 'liveplanner' | 'livedocuments' | 'livedesign' | 'liveknowledge';

// What each app's file is called in the card's words.
const KIND: Record<PublishedEmbedApp, string> = {
  livediagram: 'diagram',
  liveplanner: 'plan',
  livedocuments: 'document',
  livedesign: 'design',
  liveknowledge: 'knowledgebase',
};

export const publishedEmbedWords = {
  untitled: (app: PublishedEmbedApp) => `Untitled ${KIND[app]}`,
  hidden: (app: PublishedEmbedApp) => `Only people with access can see this ${KIND[app]}.`,
  // An app's name is its id: livediagram, liveplanner.
  noPicture: (app: PublishedEmbedApp) => `A ${app} file, shown live to people with access.`,
  open: (app: PublishedEmbedApp) => `Open in ${app}`,
};

export type PublishedEmbed = {
  app: PublishedEmbedApp;
  /** The name the embed last saw, as stored (untrimmed, possibly empty). */
  name: string | undefined;
  /** The file's vector preview under the site, light and (when drawn) dark, or null: none to show. */
  picture?: { light: string; dark: string | null } | null;
  /** The embed's own raster poster, shown when there is no `picture`, or null: not in the knowledgebase's hands, or
   *  none kept. */
  poster: string | null;
  /** Whether the file is in the knowledgebase's hands (its picture may show). */
  shown: boolean;
  /** The file's own address in its own app. */
  href: string;
  /** The embed's box on the page, for the picture's shape before it loads. */
  width: number;
  height: number;
  /** Unique on the page: the app mark's gradient ids. */
  idPrefix: string;
};

/** The card's inside (the caller wraps it in its zone's figure). */
export function publishedEmbedHtml(embed: PublishedEmbed): string {
  const { app } = embed;
  const name = embed.name?.trim() || publishedEmbedWords.untitled(app);
  // Each appearance's colours fixed in its own copy, shown by the site's media query: a mark drawn with its own
  // <style> would set the page-wide `.s-*` classes the site's badge mark reads too.
  const mark = (['light', 'dark'] as const)
    .map((scheme) =>
      brandMarkSvg({ app, scheme, idPrefix: `${embed.idPrefix}${scheme[0]}-` }).replace(
        '<svg ',
        `<svg class="embed-mark mark-${scheme}" width="18" height="18" aria-hidden="true" focusable="false" `,
      ),
    )
    .join('');
  const w = Math.max(1, Math.round(embed.width));
  const h = Math.max(1, Math.round(embed.height));
  const img = (src: string, kind: string) =>
    `<img class="embed-picture ${kind}" src="${escapeHtml(src)}" alt="${escapeHtml(name)}" width="${w}" height="${h}" loading="lazy" decoding="async">`;
  const picture = embed.picture;
  const body = picture
    ? `<picture>${
        picture.dark
          ? `<source media="(prefers-color-scheme: dark)" srcset="${escapeHtml(picture.dark)}">`
          : ''
      }${img(picture.light, 'embed-vector')}</picture>`
    : embed.poster
      ? img(embed.poster, 'embed-poster')
      : `<div class="embed-note" style="aspect-ratio:${w} / ${h}">${embed.shown ? '' : LOCK_SVG}<p>${escapeHtml(
          embed.shown ? publishedEmbedWords.noPicture(app) : publishedEmbedWords.hidden(app),
        )}</p></div>`;
  return (
    `<div class="embed-head">${mark}<span class="embed-name">${escapeHtml(name)}</span></div>` +
    body +
    `<a class="embed-open" href="${escapeHtml(embed.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(publishedEmbedWords.open(app))}${OPEN_SVG}</a>`
  );
}
