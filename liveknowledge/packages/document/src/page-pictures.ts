// A page's pictures as an agent's Markdown names them (docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a
// page's Markdown"): `![alt](<gallery id>)` for each zone of the writing that holds one picture and nothing else, read
// and written with @liveworkspace/article's article-markdown-pictures. Pure.
import type { ArticleFlow, ArticleZoneBlock } from '@liveworkspace/article/article-flow';
import { articleToMarkdown } from '@liveworkspace/article/article-markdown-io';
import { pictureMarkdown } from '@liveworkspace/article/article-markdown-pictures';
import { zoneCanvasRect, zoneMemberIds } from './article-zones';
import { layOutPages, pagesOf } from './page';
import type { Tab } from './index';

// A gallery picture's id: the media service's UUID. Any other source (a path, an `http` address) is no picture of
// the gallery's.
const GALLERY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether a picture's source names a gallery picture by its id. */
export const isGalleryPictureSrc = (src: string): boolean => GALLERY_ID.test(src);

/** Whether a picture's source is a public address the agent tools fetch into the gallery. */
export const isPictureUrlSrc = (src: string): boolean => /^https:\/\/[^\s]+$/i.test(src);

/** The picture a zone holds: the image element, its gallery id and its description. */
export type ZonePicture = { elementId: string; imageId: string; alt: string };

/** The zones of the article `flow` that hold one gallery picture and nothing else, by zone id. */
export function zonePictures(
  tab: Pick<Tab, 'elements' | 'pages'>,
  flow: ArticleFlow,
): Map<string, ZonePicture> {
  const out = new Map<string, ZonePicture>();
  const zones = flow.blocks.filter((b): b is ArticleZoneBlock => b.type === 'zone');
  if (zones.length === 0) return out;
  const laid = layOutPages(pagesOf(tab));
  for (const zone of zones) {
    const rect = zoneCanvasRect(laid, zone);
    const members = rect ? zoneMemberIds(tab.elements, rect) : null;
    if (members?.size !== 1) continue;
    const [id] = members;
    const el = tab.elements.find((e) => e.id === id);
    if (el?.type !== 'image' || typeof el.imageId !== 'string' || !isGalleryPictureSrc(el.imageId))
      continue;
    out.set(zone.id, {
      elementId: el.id,
      imageId: el.imageId,
      alt: typeof el.alt === 'string' ? el.alt : '',
    });
  }
  return out;
}

/** The article's writing as Markdown, each zone holding one picture written `![alt](<gallery id>)`. */
export function articleMarkdownWithPictures(
  tab: Pick<Tab, 'elements' | 'pages'>,
  flow: ArticleFlow,
): string {
  const pictures = zonePictures(tab, flow);
  return articleToMarkdown(flow, {
    zone: (zone) => {
      const picture = pictures.get(zone.id);
      return picture ? pictureMarkdown({ alt: picture.alt, src: picture.imageId }) : null;
    },
  });
}
