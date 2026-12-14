// What a send from a page's writing made, embedded under its words (docs/specs/030-knowledgebase/links-and-embeds.md
// "What a send made", Work Tracker 1619): once Send to Plan or Send to Diagram succeeds, the plan or the diagram goes
// in as a live embed directly under the block the words end in, for a person who may change the page. One commit: one
// undo step, synced like any edit. Registered with the workbench's relay (sent-embed-entry.ts) for the editor's life.
import { useEffect, useRef } from 'react';
import {
  articlesOf,
  createVideo,
  isContinuousPage,
  layOutPages,
  pagesOf,
  sentEmbedBelow,
  withArticlePageHeight,
  withElementsIntoZone,
  withZoneLanded,
  withZonesSettled,
  zonePlanFor,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import { withLiveEmbedChoice } from '@liveworkspace/workbench/components/live-embed/choose-live-embed';
import {
  sentEmbedChoice,
  setSentEmbedEntry,
  type SentTarget,
} from '@liveworkspace/workbench/components/send-to-plan/sent-embed-entry';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { articleHandleOf } from '@/lib/article/article-editor-store';
import { articleTextBox } from '@/lib/article/article-flow-geometry';
import { liveEmbedPageSize } from '@/lib/article/article-embed-size';
import { articleLocked } from '@/lib/article/article-lock';
import { markReadStep } from '@/lib/page-edit/read-step';
import { isPageViewLens } from '@/lib/page-surface/page-view-lens';
import { withSentEmbedStored } from './sent-embed-stored';

export type SentEmbedDeps = {
  activeTab: Tab;
  // An Editor or a Participant (writesKnowledgebase): a Viewer's send adds nothing.
  canEdit: boolean;
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  // A commit past the narrow view, through the edit lens alone (useEditorDocument commitPastView): what a page drawn
  // through it writes. Absent (a Participant, whose commits pass its guard), the commit above is used.
  commitStored?: (map: (ts: Tab[]) => Tab[]) => void;
  // The document history's place now: a send while reading marks its step as reading's to undo (read-step.ts).
  history?: { depth: number; branch: number };
};

/**
 * The send's file embedded under `blockId` of the article `flow`; false when nothing went in: no writing for the flow,
 * no right to change the page, a locked page (the read lens's own lock is none: reading, it is written straight into
 * the page as saved, as a note is), no such block, or the block after it already embeds that file.
 */
export function addSentEmbed(
  d: SentEmbedDeps,
  flow: string,
  blockId: string,
  target: SentTarget,
): boolean {
  const tab = d.activeTab;
  const handle = articleHandleOf(flow);
  const doc = articlesOf(tab)[flow];
  if (!handle || !doc || !d.canEdit || articleLocked(tab, flow)) return false;
  if (!doc.blocks.some((b) => b.id === blockId)) return false;
  if (sentEmbedBelow(tab, flow, blockId, target.item.itemId)) {
    debugLog('[article] sent embed already under its words', { flow, blockId });
    return false;
  }
  const box = articleTextBox(layOutPages(pagesOf(tab)), flow, doc.style);
  // As Embed File places one (links-and-embeds.md "Embeds from other apps"): the text column's width, 4:3.
  const make = (width: number, height: number) => {
    const made = withLiveEmbedChoice(
      { ...createVideo(0, 0, 'live'), ...liveEmbedPageSize(width) },
      sentEmbedChoice(target),
    ) as Element;
    return { el: made, plan: zonePlanFor([made], [made], width, height) };
  };
  const { el, plan } = make(box.width, box.height);
  const res = handle.insertZone(
    {
      zone: plan.zone,
      width: plan.width,
      height: plan.height,
      // Aligned left, level with the text, as every new embed is (links-and-embeds.md).
      align: 'left',
      // With room above for the embed's tools, so they never cover the words' last line.
      roomAbove: true,
    },
    { after: blockId },
  );
  if (!res) return false;
  // Reading (the read lens's lock): the step is still one undo step, there too.
  if (tab.locked === true && d.history) markReadStep(tab.id, d.history.depth, d.history.branch);
  // A page drawn through the narrow view: written in the page's stored places (sent-embed-stored.ts), since the view
  // keeps every stored zone where it stood and this window's places are never stored.
  if (d.commitStored && isPageViewLens(tab)) {
    const commitStored = d.commitStored;
    commitStored((ts) =>
      ts.map((t) => (t.id === tab.id ? withSentEmbedStored(t, flow, blockId, res, make) : t)),
    );
    debugLog('[article] sent embed added (narrow view)', { flow, blockId, grown: res.grown });
    return true;
  }
  d.commitTabs((ts) =>
    ts.map((t) => {
      if (t.id !== tab.id) return t;
      const landed = withZoneLanded(t, flow, res);
      if (!landed.rect) return landed.tab;
      // What the zone pushed down moves with the writing in the same edit (one undo step): every later zone and
      // its elements to where the writing now holds it, and a continuous page as much taller as the writing grew.
      // Editing, the writer's layout would settle them a moment later; reading, nothing else would.
      const settled = withRoomFor(withZonesSettled(landed.tab, flow, res.zones), flow, res.grown);
      const elements = [...settled.elements, el];
      return {
        ...settled,
        elements: withElementsIntoZone(elements, new Set([el.id]), plan, landed.rect),
      };
    }),
  );
  debugLog('[article] sent embed added', {
    flow,
    blockId,
    app: target.item.app,
    zones: res.zones,
    grown: res.grown,
  });
  return true;
}

/** The tab with its article's continuous page `grown` px taller: the writing grew by that much. The same tab when it
 *  did not grow, or the page is not continuous (paper pages are added by the writer's layout). */
function withRoomFor(tab: Tab, flow: string, grown: number): Tab {
  if (grown <= 0) return tab;
  const page = pagesOf(tab).find((p) => p.flow === flow);
  const height = page && isContinuousPage(page) ? page.fit?.height : undefined;
  return height === undefined ? tab : withArticlePageHeight(tab, flow, height + grown);
}

/** Registers addSentEmbed for this editor, on what the editor holds when a send succeeds. */
export function useSentEmbed(deps: SentEmbedDeps): void {
  const latest = useRef(deps);
  useEffect(() => {
    latest.current = deps;
  });
  useEffect(
    () =>
      setSentEmbedEntry((flow, blockId, target) => {
        addSentEmbed(latest.current, flow, blockId, target);
      }),
    [],
  );
}
