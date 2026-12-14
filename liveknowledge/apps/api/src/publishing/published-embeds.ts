// Embedded files on a published page (docs/specs/030-knowledgebase/publishing.md "Embedded files on the public site";
// blueprint P42): which embeds' pictures the public may see, asked of the index once per drawn batch, and the still
// card a zone holding one embed is drawn as. A file shows its picture only while it stands in the knowledgebase's own
// scope (the same team, or the same owner's personal files): the people who published the page hold it too.
import { ITEM_SCOPES_MAX } from '@liveworkspace/index-client';
import { appItemHref } from '@liveworkspace/sites';
import { liveEmbedOf, type Element } from '@liveknowledge/document';
import { publishedEmbedHtml, publishedEmbedWords } from '@liveknowledge/knowledge';
import { indexAppClient } from '../index-service';
import type { DocumentEnv } from '../types';
import type { EmbedPicture } from './embed-pictures';

/** A published picture's path: under its site, never naming the knowledgebase or its owner. */
export const publishedMediaPath = (site: string, imageId: string): string =>
  `/kb/${site}/media/${encodeURIComponent(imageId)}`;

/** How a page's embeds are drawn: the files cleared (id to the index's `updatedAt`), their pictures, the site their
 *  pictures are served under and the host their Open links are built for. */
export type EmbedLook = {
  shown: ReadonlyMap<string, number>;
  pictures: ReadonlyMap<string, EmbedPicture>;
  site: string;
  host: string;
};

/** The items a batch's embeds show, deduplicated, in the order met. */
export function embeddedItems(elements: Iterable<readonly Element[]>): string[] {
  const ids = new Set<string>();
  for (const members of elements)
    for (const el of members) {
      const embed = liveEmbedOf(el);
      if (embed) ids.add(embed.itemId);
    }
  return [...ids];
}

/** What the index said: the items whose pictures may show, each with its last change, and whether it could not be
 *  asked (so the pages holding an embed are drawn again at the next read). */
export type EmbedScopes = { shown: ReadonlyMap<string, number>; failed: boolean };

const NONE: EmbedScopes = { shown: new Map(), failed: false };

/** Ask the index which of `ids` stand in the knowledgebase's scope, ITEM_SCOPES_MAX at a time. With no index (no key,
 *  a test), nothing shows. A refusal or an error shows nothing and says so. */
export async function askEmbedScopes(
  env: DocumentEnv,
  documentId: string,
  ids: readonly string[],
): Promise<EmbedScopes> {
  if (ids.length === 0) return NONE;
  const index = indexAppClient(env);
  if (!index) return NONE;
  const shown = new Map<string, number>();
  try {
    for (let i = 0; i < ids.length; i += ITEM_SCOPES_MAX)
      for (const item of await index.embedScopes(documentId, ids.slice(i, i + ITEM_SCOPES_MAX)))
        shown.set(item.id, item.updatedAt);
  } catch (error) {
    console.warn('[publishing] embed_scopes_failed', {
      documentId,
      asked: ids.length,
      error: error instanceof Error ? error.message : String(error),
    });
    return { shown: new Map(), failed: true };
  }
  return { shown, failed: false };
}

/** The host the Open link is built for: the app's own public address (staging's on staging). */
export const embedLinkHost = (env: Pick<DocumentEnv, 'APP_BASE_URL'>): string => {
  try {
    return new URL(env.APP_BASE_URL ?? 'https://www.liveknowledge.app').host;
  } catch {
    return 'www.liveknowledge.app';
  }
};

/** The one embed a zone holds when it holds nothing else, else null (a mixed zone keeps its drawing, P31, with each
 *  embed's stand-in). */
export function soleEmbed(members: readonly Element[]): Element | null {
  return members.length === 1 && liveEmbedOf(members[0]!) ? members[0]! : null;
}

/** The picture id a stand-in names, which the figure's picture resolver answers with the embed's own picture. */
export const EMBED_PICTURE_PREFIX = 'live-embed-picture:';

/** An element as a mixed zone's drawing shows it (P42): an embed shown with a picture is that picture, whole (an image
 *  with the picture's id, `contain`): the file's light preview, else its poster; any other embed is a quiet box saying
 *  its name and why it shows nothing; anything else is itself. `pictures` collects each stand-in's picture address by
 *  its id, and `used` the kept pictures the drawing places. */
export function embedStandIn(
  el: Element,
  look: EmbedLook,
  pictures: Map<string, string>,
  used: Map<string, string>,
): Element {
  const embed = liveEmbedOf(el);
  if (!embed) return el;
  const { width, height } = embed;
  const at = { id: el.id, x: (el as { x: number }).x, y: (el as { y: number }).y, width, height };
  const visible = look.shown.has(embed.itemId);
  const name = embed.name?.trim() || publishedEmbedWords.untitled(embed.app);
  const vector = visible ? look.pictures.get(embed.itemId)?.light : undefined;
  if (vector || (visible && embed.poster)) {
    const pictureId = `${EMBED_PICTURE_PREFIX}${el.id}`;
    if (vector) used.set(vector.image, vector.svg);
    pictures.set(pictureId, vector ? publishedMediaPath(look.site, vector.image) : embed.poster!);
    return { ...at, type: 'image', imageId: pictureId, objectFit: 'contain', alt: name };
  }
  const why = visible
    ? publishedEmbedWords.noPicture(embed.app)
    : publishedEmbedWords.hidden(embed.app);
  return {
    ...at,
    type: 'shape',
    shape: 'square',
    label: `${name}\n${why}`,
    fillColor: '#f8fafc',
    strokeColor: '#e2e8f0',
    textColor: '#475569',
  };
}

/** The card's inside for a zone's one embed. `used` collects the kept pictures it places. */
export function embedCardHtml(
  el: Element,
  look: EmbedLook,
  idPrefix: string,
  used: Map<string, string>,
): string {
  const embed = liveEmbedOf(el)!;
  const visible = look.shown.has(embed.itemId);
  const kept = visible ? look.pictures.get(embed.itemId) : undefined;
  for (const picture of kept ? [kept.light, kept.dark] : [])
    if (picture) used.set(picture.image, picture.svg);
  const path = (image: string) => publishedMediaPath(look.site, image);
  return publishedEmbedHtml({
    app: embed.app,
    name: embed.name,
    picture: kept
      ? { light: path(kept.light.image), dark: kept.dark ? path(kept.dark.image) : null }
      : null,
    poster: visible ? embed.poster : null,
    shown: visible,
    href: appItemHref(embed.app, embed.itemId, look.host),
    width: embed.width,
    height: embed.height,
    idPrefix,
  });
}
