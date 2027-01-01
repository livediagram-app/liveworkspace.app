'use client';

// Drawings and objects copied, cut and pasted with the writing (each product's docs/specs/007-editor/article-pages.md
// "Drawings on the clipboard"), as the host of an article's editor: what a copy takes off the tab, whether a paste may
// go in, and the one edit that puts it there. The writing's own side is @liveworkspace/article/article-zone-clipboard,
// loaded with the editor; nothing here brings ProseMirror in.
import { useMemo, useRef, useEffect } from 'react';
import type { ArticleBlock, ArticleZoneBlock } from '@liveworkspace/article/article-flow';
import type {
  PastedZone,
  ZoneCopy,
  ZoneRefusal,
} from '@liveworkspace/article/article-zone-clipboard';
import { MAX_ELEMENTS_PER_TAB, type Element, type Tab } from '@liveworkspace/document-model';
import {
  canvasContents,
  everyLayerShut,
  withFreshElements,
  withPastedZones,
  zoneContents,
  type ZoneModel,
} from '../../lib/article/zone-paste';

export type ZonePasteView = {
  contents: (flow: string, id: string) => { copy: ZoneCopy; elements: Element[] } | null;
  /** Elements copied from a canvas, as the zone of the writing they make. Null when none of them can come. */
  fromCanvas: (
    flow: string,
    elements: readonly Element[],
  ) => { copy: ZoneCopy; elements: Element[] } | null;
  /** Why `count` more elements can't come in with a paste, or null. */
  refuse: (count: number) => ZoneRefusal | null;
  /** The article's text area, which a pasted zone must fit. */
  textBox: (flow: string) => { width: number; height: number };
  /** Pasted zones now in the writing: `blocks` as it stands, and where each zone of it lies. */
  land: (
    flow: string,
    zones: readonly PastedZone<Element>[],
    written: {
      blocks: ArticleBlock[];
      places: { id: string; index: number; x: number; y: number }[];
    },
  ) => void;
};

type Deps = {
  activeTab: Tab;
  // May put things in the writing: an Editor, the tab not locked.
  reshape: boolean;
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  // The tab as stored, where `tab` is one drawn to fit a narrow window; else the tab itself.
  storedTab?: (tab: Tab) => Tab;
  model: ZoneModel;
  textBox: (tab: Tab, flow: string) => { width: number; height: number };
  // A zone whose elements this edit has seen to, so the settle that follows leaves them.
  markZoneReleased: (id: string) => void;
  track: (zone: ArticleZoneBlock['zone']) => void;
};

export function useZonePaste(deps: Deps): ZonePasteView {
  const latest = useRef(deps);
  useEffect(() => {
    latest.current = deps;
  });
  return useMemo(() => {
    const stored = (tab: Tab) => latest.current.storedTab?.(tab) ?? tab;
    const zonesIn = (tab: Tab, flow: string) =>
      (latest.current.model.articlesOf(tab)[flow]?.blocks ?? []).filter(
        (b): b is ArticleZoneBlock => b.type === 'zone',
      );
    const boxesIn = (tab: Tab, flow: string) =>
      zonesIn(tab, flow).flatMap((z) => latest.current.model.zoneBox(tab, flow, z) ?? []);
    return {
      // Off the stored tab, so a drawing copied in a narrow window keeps its real size.
      contents: (flow, id) =>
        zoneContents(stored(latest.current.activeTab), flow, id, latest.current.model),
      fromCanvas: (flow, elements) => {
        const { activeTab, model, textBox } = latest.current;
        const tab = stored(activeTab);
        return canvasContents(tab, elements, textBox(tab, flow), model);
      },
      refuse: (count) => {
        const { activeTab, reshape } = latest.current;
        if (!reshape) return 'role';
        if (count === 0) return null;
        if (activeTab.elements.length + count > MAX_ELEMENTS_PER_TAB) return 'full';
        return everyLayerShut(activeTab) ? 'layers' : null;
      },
      textBox: (flow) => latest.current.textBox(stored(latest.current.activeTab), flow),
      land: (flow, zones, { blocks, places }) => {
        const { activeTab, commitTabs, model, markZoneReleased, track } = latest.current;
        const tabId = activeTab.id;
        const kept = new Set(blocks.map((b) => b.id));
        const gone = zonesIn(activeTab, flow).filter((z) => !kept.has(z.id));
        for (const z of gone) markZoneReleased(z.id);
        // The new ids are made here, once: the edit below may run more than once.
        const fresh = withFreshElements(zones, tabId, model);
        commitTabs((ts) =>
          ts.map((t) => {
            if (t.id !== tabId) return t;
            const real = stored(t);
            const keepOff = real === t ? [] : [...boxesIn(real, flow), ...boxesIn(t, flow)];
            return withPastedZones(t, flow, { blocks, places, gone }, fresh, model, keepOff);
          }),
        );
        for (const z of zones) track(z.copy.zone);
      },
    };
  }, []);
}
