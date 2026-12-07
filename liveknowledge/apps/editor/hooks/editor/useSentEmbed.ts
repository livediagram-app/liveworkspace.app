// What a send from a page's writing made, embedded under its words (docs/specs/030-knowledgebase/links-and-embeds.md
// "What a send made", Work Tracker 1619): once Send to Plan or Send to Diagram succeeds, the plan or the diagram goes
// in as a live embed directly under the block the words end in, for a person who may change the page. One commit: one
// undo step, synced like any edit. Registered with the workbench's relay (sent-embed-entry.ts) for the editor's life.
import { useEffect, useRef } from 'react';
import {
  articlesOf,
  createVideo,
  layOutPages,
  pagesOf,
  sentEmbedBelow,
  withElementsIntoZone,
  withZoneLanded,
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

export type SentEmbedDeps = {
  activeTab: Tab;
  // An Editor or a Participant (writesKnowledgebase): a Viewer's send adds nothing.
  canEdit: boolean;
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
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
  const el = withLiveEmbedChoice(
    { ...createVideo(0, 0, 'live'), ...liveEmbedPageSize(box.width) },
    sentEmbedChoice(target),
  ) as Element;
  const plan = zonePlanFor([el], [el], box.width, box.height);
  const res = handle.insertZone(
    {
      zone: plan.zone,
      width: plan.width,
      height: plan.height,
      // Aligned left, level with the text, as every new embed is (links-and-embeds.md).
      align: 'left',
    },
    { after: blockId },
  );
  if (!res) return false;
  d.commitTabs((ts) =>
    ts.map((t) => {
      if (t.id !== tab.id) return t;
      const landed = withZoneLanded(t, flow, res);
      if (!landed.rect) return landed.tab;
      const elements = [...landed.tab.elements, el];
      return {
        ...landed.tab,
        elements: withElementsIntoZone(elements, new Set([el.id]), plan, landed.rect),
      };
    }),
  );
  debugLog('[article] sent embed added', { flow, blockId, app: target.item.app });
  return true;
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
