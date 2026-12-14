// A live embed as a reader outside the editor sees it (liveworkspace/docs/specs/004-index/live-embeds.md "Snapshots";
// docs/specs/030-knowledgebase/publishing.md "Embedded files on the public site"): the Embed element with a valid
// link, its name and its picture when the picture is a raster data URL under the cap. Anything else is not one.
import {
  isLiveItem,
  isLiveName,
  isLivePoster,
  type LiveEmbedApp,
} from '@liveworkspace/element-model/live-item';
import type { Element } from './index';

export type LiveEmbedOf = {
  app: LiveEmbedApp;
  itemId: string;
  name: string | undefined;
  poster: string | null;
  /** The element's box. */
  width: number;
  height: number;
};

export function liveEmbedOf(el: Element): LiveEmbedOf | null {
  if (el.type !== 'video' || el.embedProvider !== 'live' || !isLiveItem(el.liveItem)) return null;
  return {
    app: el.liveItem.app,
    itemId: el.liveItem.itemId,
    name: isLiveName(el.liveName) ? el.liveName : undefined,
    poster: isLivePoster(el.livePoster) ? el.livePoster : null,
    width: el.width,
    height: el.height,
  };
}
