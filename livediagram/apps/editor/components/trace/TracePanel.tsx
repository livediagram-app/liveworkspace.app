'use client';

// Trace bound to the open editor (docs/specs/008-canvas/trace.md): the tab on show and its graph, the selection it
// follows, the viewport it brings boxes into, the fade it draws while open, and on a phone the peek past Tools.

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildTraceGraph,
  traceFrom,
  traceRoutes,
  type TraceDepth,
  type TraceDirection,
} from '@liveworkspace/element-model/trace-graph';
import type { ToolViewStep } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { useSelectionOf } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { writeClipboardText } from '@liveworkspace/workbench/components/selection-menu/selection-clipboard';
import { contentBounds, type Element } from '@livediagram/document';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import {
  NO_PICK,
  pickFromSelection,
  setTracePeek,
  traceFadeCss,
  useTracePeek,
  type TracePick,
  type TraceRings,
} from './trace-state';
import { routeCopyText, traceCopyText, traceName } from './trace-words';
import { summaryFor, TraceView } from './TraceView';
import { TracePeekBar } from './TracePeekBar';

export type TracePanelProps = {
  /** A phone's drawer: rows peek at the canvas past Tools. */
  sheet: boolean;
  /** Hands Tools the trace as a level of its own, so Escape and the band's back end it first. */
  nest: (step: ToolViewStep | null) => void;
};

export function TracePanel({ sheet, nest }: TracePanelProps) {
  const { activeTab, scrollIntoView } = useEditorContext();
  const elements = activeTab.elements;
  const byId = useMemo(
    () => new Map<string, Element>(elements.map((el) => [el.id, el])),
    [elements],
  );
  const graph = useMemo(() => buildTraceGraph(elements), [elements]);
  const isBox = useCallback(
    (id: string) => {
      const el = byId.get(id);
      return !!el && el.type !== 'arrow';
    },
    [byId],
  );
  const nameOf = useCallback(
    (id: string) => {
      const el = byId.get(id);
      return el ? traceName(el) : '';
    },
    [byId],
  );

  // The selection picks (trace.md "Picking"), read only when it changes, so Clear holds while a box stays selected:
  // the pick is adjusted as the panel renders, not in an effect.
  const selection = useSelectionOf((s) => s);
  const [pick, setPick] = useState<TracePick>(() => pickFromSelection(NO_PICK, selection, isBox));
  const [seen, setSeen] = useState(selection);
  if (seen !== selection) {
    setSeen(selection);
    setPick((prev) => pickFromSelection(prev, selection, isBox));
  }
  const [direction, setDirection] = useState<TraceDirection>('both');
  const [depth, setDepth] = useState<TraceDepth>('all');

  // A traced box deleted (or a tab switch) ends the trace; a second box gone ends the routes.
  const root = pick.root && isBox(pick.root) ? pick.root : null;
  const target = root && pick.target && isBox(pick.target) ? pick.target : null;
  if (pick.root !== root || pick.target !== target) setPick({ root, target });

  // The chosen route, back to the first for each new pair.
  const pair = root && target ? `${root}>${target}` : '';
  const [chosen, setChosen] = useState({ pair, index: 0 });
  const routeIndex = chosen.pair === pair ? chosen.index : 0;
  const chooseRoute = useCallback((index: number) => setChosen({ pair, index }), [pair]);

  useEffect(() => {
    track('UI', 'Opened', 'Trace');
  }, []);
  useEffect(() => {
    if (target) track('UI', 'Used', 'TraceRoutes');
  }, [root, target]);

  // Both sides at this depth, for the tiles' counts; the trace shown is its side alone when only one is.
  const both = useMemo(
    () => (root ? traceFrom(graph, root, 'both', depth) : null),
    [graph, root, depth],
  );
  const trace = useMemo(
    () =>
      root && both
        ? direction === 'both'
          ? both
          : traceFrom(graph, root, direction, depth)
        : null,
    [graph, root, direction, depth, both],
  );
  const counts = useMemo(
    () => (both ? { upstream: both.upstream.length, downstream: both.downstream.length } : null),
    [both],
  );
  const routes = useMemo(
    () => (root && target ? traceRoutes(graph, root, target) : null),
    [graph, root, target],
  );
  const route = routes?.routes[Math.min(routeIndex, routes.routes.length - 1)] ?? null;

  // What stays at full strength; the rest of the tab fades (trace.md "On the canvas").
  const kept = useMemo(() => {
    if (!root || !trace) return null;
    if (target) return new Set(route ? [...route.boxIds, ...route.arrowIds] : [root, target]);
    return new Set([...trace.boxIds, ...trace.arrowIds]);
  }, [root, target, trace, route]);
  // The rings in the panel's colours (trace.md "On the canvas").
  const rings = useMemo<TraceRings | null>(() => {
    if (!root || !trace) return null;
    if (target)
      return {
        ends: [root, target],
        dependsOn: route ? route.boxIds.slice(1, -1) : [],
        affects: [],
      };
    return {
      ends: [root],
      dependsOn: trace.upstream.map((h) => h.id),
      affects: trace.downstream.map((h) => h.id),
    };
  }, [root, target, trace, route]);
  const fade = useMemo(() => traceFadeCss(kept, rings ?? undefined), [kept, rings]);

  // Every box an arrow joins, A to Z, and the traced box though it has none.
  const boxes = useMemo(() => {
    const ids = new Set(graph.joined);
    if (root) ids.add(root);
    return [...ids]
      .map((id) => ({ id, name: nameOf(id) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [graph, root, nameOf]);

  const peeking = useTracePeek();
  const clear = useCallback(() => {
    setPick(NO_PICK);
    setTracePeek(false);
  }, []);
  const back = useCallback(() => setTracePeek(false), []);
  // A phone's peek ends with the view, and on a wide window.
  useEffect(() => back, [back]);
  useEffect(() => {
    if (!sheet) back();
  }, [sheet, back]);
  // While a box is traced, Escape and the band's back end the trace before they leave Trace.
  const traced = root !== null;
  useEffect(() => {
    nest(traced ? { back: clear } : null);
  }, [traced, nest, clear]);
  useEffect(() => () => nest(null), [nest]);

  const show = (id: string) => {
    const el = byId.get(id);
    if (!el) return;
    if (sheet) setTracePeek(true);
    const { x, y, w, h } = contentBounds([el], undefined, elements);
    scrollIntoView(x, y, w, h, { center: true });
  };

  const copy = () =>
    writeClipboardText(
      target
        ? route
          ? routeCopyText(route, nameOf)
          : ''
        : trace
          ? traceCopyText(root!, direction, trace.upstream, trace.downstream, nameOf)
          : '',
    ).then((ok) => {
      if (ok) track('UI', 'Used', 'TraceCopy');
      return ok;
    });

  const summary = summaryFor({ root, target, trace, routes, direction, nameOf });

  return (
    <>
      {fade ? <style data-trace-fade="">{fade}</style> : null}
      <TraceView
        boxes={boxes}
        root={root}
        target={target}
        nameOf={nameOf}
        direction={direction}
        depth={depth}
        onDirection={setDirection}
        onDepth={setDepth}
        trace={trace}
        counts={counts}
        routes={routes}
        routeIndex={route ? routes!.routes.indexOf(route) : 0}
        onRoute={chooseRoute}
        onPickRoot={(id) => setPick(id ? { root: id, target: null } : NO_PICK)}
        onPickTarget={(id) => setPick((prev) => ({ root: prev.root, target: id }))}
        onShow={show}
        onCopy={copy}
        onClear={clear}
        onPeek={sheet && traced ? () => setTracePeek(true) : null}
        sheet={sheet}
      />
      {sheet && peeking ? (
        <TracePeekBar
          summary={summary}
          name={root && !target ? nameOf(root) : null}
          counts={target ? null : counts}
          onBack={back}
        />
      ) : null}
    </>
  );
}
