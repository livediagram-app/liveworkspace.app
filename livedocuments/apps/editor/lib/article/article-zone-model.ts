// This product's reading of zones on its pages, for the shared copy and paste of drawings
// (@liveworkspace/document-editor's zone-paste.ts).
import {
  articlesOf,
  layOutPages,
  pagesOf,
  withArticleFlow,
  withArticlePageCount,
  withElementsIntoZone,
  withZoneContentsRemoved,
  withZonesSettled,
  zoneCanvasRect,
  zoneMemberIds,
  zonePlanFor,
  type Tab,
} from '@livedocuments/document';
import type { ZoneModel } from '@liveworkspace/document-editor/lib/article/zone-paste';
import {
  drawingsNeedingRoom,
  type RoomSide,
} from '@liveworkspace/document-editor/lib/article/zone-room';

const own = (tab: Tab, flow: string) => layOutPages(pagesOf(tab)).filter((p) => p.flow === flow);

export const ZONE_MODEL: ZoneModel = {
  articlesOf,
  zoneBox: (tab, flow, zone) => zoneCanvasRect(own(tab, flow), zone),
  zoneMemberIds,
  withArticleFlow,
  withPages: (tab, flow, count) => {
    const grown = withArticlePageCount(tab, flow, Math.max(own(tab, flow).length, count));
    return { tab: grown, count: own(grown, flow).length };
  },
  withZonesSettled,
  withZoneContentsRemoved,
  withElementsIntoZone,
  zonePlanFor,
};

const roomSideOf = (tab: Tab): RoomSide => ({
  elements: tab.elements,
  docs: articlesOf(tab),
  boxes: () => {
    const laid = layOutPages(pagesOf(tab));
    return (flow, zone) =>
      zoneCanvasRect(
        laid.filter((p) => p.flow === flow),
        zone,
      );
  },
});

/** The drawings an edit from `was` to `now` (both as stored) gave need of more room. */
export const drawingsToGrow = (was: Tab, now: Tab): Set<string> =>
  drawingsNeedingRoom(roomSideOf(was), roomSideOf(now), zoneMemberIds);
