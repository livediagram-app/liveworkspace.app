'use client';

// Find & Replace bound to the open editor (docs/specs/007-editor/find-and-replace.md; blueprint "Behaviour and state"):
// the tabs in scope and their matches, going to a match (its tab, its selection, the view on it), and Replace and
// Replace All through the editor's one commit, so each is one undo step and syncs as any edit does.
import { useDeferredValue, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { contentBounds, type Element, type Tab } from '@livediagram/document';
import type { ToolViewContext } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useSelectTab } from '@/app/document/[id]/useSelectTab';
import { measureDrawnText } from '@/components/canvas/text-hug-measure';
import { toolPanelBox } from '@/lib/reveal-frame';
import { fitPadding } from '@/lib/tab-fit-view';
import { hugCommittedText, hugsText } from '@/lib/text-hug';
import { track } from '@/lib/telemetry';
import { replaceMatches, type ReplaceOutcome } from './find-replace-apply';
import {
  anyText,
  findReplaceMatches,
  firstMatchOnTab,
  groupByTab,
  matchKey,
  placeOf,
  sameMatchAgain,
  stepMatch,
  type MatchKey,
  type MatchPlace,
} from './find-replace-search';
import { setFindReplace, useFindReplaceSession } from './find-replace-state';
import { heldLine, matchesSummary, replacedSummary, type FindScope } from './find-replace-words';
import { FindReplacePeekBar } from './FindReplacePeekBar';
import { FIND_REPLACE_VIEW_SELECTOR, FindReplaceView } from './FindReplaceView';

// A text box that hugs its words fits the new ones, as typing them would (blueprint D75); every other box keeps its
// size. One emptied by a replace keeps its box.
function refit(el: Element, tab: Tab): Element {
  if (!hugsText(el)) return el;
  return hugCommittedText(el, measureDrawnText(tab.font, tab.finish)) ?? el;
}

const nameOfTab = (tab: Tab | undefined) => tab?.name?.trim() || 'Untitled tab';

export function FindReplacePanel({
  sheet,
  findOnly,
}: Pick<ToolViewContext, 'sheet'> & {
  // Someone who cannot edit (a Participant, a Viewer, the Community): finding and going to matches, never replacing.
  findOnly: boolean;
}) {
  const {
    tabs,
    activeTab,
    activeId,
    loadedTabIds,
    loadAllTabs,
    commitTabs,
    setSelectedId,
    skipTabFitRef,
    fitToBounds,
    canvasMainRef,
    sessionTabScope,
  } = useEditorContext();
  const selectTab = useSelectTab();
  const session = useFindReplaceSession();
  const tabScoped = sessionTabScope != null;
  const scope = tabScoped ? 'tab' : session.scope;
  const query = useDeferredValue(session.query);
  const { matchCase, wholeWord, replacement } = session;
  const opts = useMemo(() => ({ matchCase, wholeWord }), [matchCase, wholeWord]);

  useEffect(() => {
    track('UI', 'Opened', 'FindReplace');
    debugLog('[find-replace] opened');
    return () => setFindReplace({ peeking: false });
  }, []);

  // All tabs loads every tab not opened yet (the search sweep) once each time it is chosen: loading from the press
  // (or from opening with All tabs chosen) until the sweep settles.
  const [loading, setLoading] = useState(scope === 'all');
  const loadAll = useEffectEvent(() => loadAllTabs());
  useEffect(() => {
    if (scope !== 'all') return;
    let live = true;
    // A sweep that throws or rejects still ends the loading: what loaded is searched, the rest counted out.
    void Promise.resolve()
      .then(() => loadAll())
      .catch(() => {})
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [scope]);
  const chooseScope = (next: FindScope) => {
    if (next === 'all' && scope !== 'all') setLoading(true);
    setFindReplace({ scope: next });
  };

  // A tab is searched (and written) only once its content is here: a placeholder never is.
  const searchable = (t: Tab) => loadedTabIds.has(t.id) || t.elements.length > 0;
  const scopeTabs = useMemo(
    () =>
      scope === 'all'
        ? tabs.filter((t) => loadedTabIds.has(t.id) || t.elements.length > 0)
        : [activeTab],
    [scope, tabs, activeTab, loadedTabIds],
  );
  const leftOut = scope === 'all' && !loading ? tabs.length - scopeTabs.length : 0;
  const tabRank = useMemo(() => new Map(tabs.map((t, i) => [t.id, i] as const)), [tabs]);
  const { matches, capped } = useMemo(
    () => findReplaceMatches(scopeTabs, query, opts),
    [scopeTabs, query, opts],
  );
  const hasText = useMemo(() => anyText(scopeTabs), [scopeTabs]);
  const groups = useMemo(
    () => groupByTab(matches, (id) => nameOfTab(tabs.find((t) => t.id === id))),
    [matches, tabs],
  );

  // The match in hand, by where it is, so it survives the matches being found again; and the line after a replace.
  // Both start over when the search does.
  const [was, setWas] = useState<{ key: MatchKey | null; place: MatchPlace } | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const searchSig = `${query}\u0000${matchCase}\u0000${wholeWord}\u0000${scope}`;
  const [seenSig, setSeenSig] = useState(searchSig);
  if (seenSig !== searchSig) {
    setSeenSig(searchSig);
    setWas(null);
    setReport(null);
  }
  const current = useMemo(() => sameMatchAgain(was, matches, tabRank), [was, matches, tabRank]);

  const goTo = (index: number) => {
    // Always one of the matches: a row, a step or the one after a replace.
    const m = matches[index]!;
    setWas({ key: matchKey(m), place: placeOf(m, tabRank) });
    const tab = tabs.find((t) => t.id === m.target.tabId);
    const el = tab?.elements.find((e) => e.id === m.target.elementId);
    // Gone between the search and the press (the tab switched or closed under it): nothing to go to.
    if (!tab || !el) return;
    if (tab.id !== activeId) {
      // Aimed before it lands, so the tab's entry fit leaves the view on the match.
      skipTabFitRef.current = tab.id;
      selectTab(tab.id);
    }
    setSelectedId(el.id);
    // Framed clear of Find & Replace's own panel (fit-clear-of-panel, as the Map and Draw with AI frame), so the
    // match and its selection toolbar land in the canvas left free beside it, no closer than 100%. A phone's sheet
    // steps aside for the peek, so there the frame is the whole canvas.
    const canvas = canvasMainRef.current;
    const b = contentBounds([el], undefined, tab.elements);
    // A flat box (a straight arrow) still frames: fitToBounds skips an empty one.
    fitToBounds(
      { ...b, w: Math.max(b.w, 1), h: Math.max(b.h, 1) },
      {
        maxZoom: 1,
        clearOf: canvas && !sheet ? toolPanelBox(canvas, FIND_REPLACE_VIEW_SELECTOR) : null,
        ...(canvas ? { padding: fitPadding(canvas.getBoundingClientRect()) } : {}),
      },
    );
    if (sheet) setFindReplace({ peeking: true });
  };
  const step = (by: 1 | -1) => {
    const at =
      current === null && by === 1
        ? firstMatchOnTab(matches, activeId)
        : stepMatch(current, matches.length, by);
    if (at !== null) goTo(at);
  };

  // After a Replace the next match is gone to once the new matches have landed.
  const goPending = useRef(false);
  const goToLanded = useEffectEvent((index: number | null) => {
    if (index !== null) goTo(index);
  });
  useEffect(() => {
    if (!goPending.current) return;
    goPending.current = false;
    goToLanded(current);
  }, [matches, current]);
  // The peek is a phone's: a wider window ends it.
  useEffect(() => {
    if (!sheet) setFindReplace({ peeking: false });
  }, [sheet]);

  const replace = () => {
    // The guard under the view: whatever is drawn, find-only never writes.
    if (findOnly) return;
    if (current === null) {
      step(1);
      return;
    }
    const m = matches[current]!;
    if (m.target.held !== null) {
      setReport(heldLine(m.target.held));
      debugLog('[find-replace] refused, held', m.target.held);
      return;
    }
    const key = matchKey(m);
    const { tabId } = m.target;
    const q = query;
    commitTabs((ts) => {
      const tab = ts.find((t) => t.id === tabId);
      // Found again on the tab as it is now: a match someone changed meanwhile is never written blind.
      const fresh = tab
        ? findReplaceMatches([tab], q, opts, Infinity).matches.find((x) => matchKey(x) === key)
        : undefined;
      return fresh ? replaceMatches(ts, [fresh], replacement, refit).tabs : ts;
    });
    // The next match is the first after the new words, never the one just written.
    const place = placeOf(m, tabRank);
    setWas({ key: null, place: { ...place, start: m.start + replacement.length } });
    setReport(null);
    goPending.current = true;
    track('UI', 'Used', 'FindReplace');
    debugLog('[find-replace] replaced', { count: 1 });
  };

  // Replace All: one commit over every tab in scope. The commit's updater runs as React renders it, so its outcome is
  // told from an effect once that render has landed (as Apply to All Tabs does).
  const outcomeRef = useRef<ReplaceOutcome | null>(null);
  const [landed, setLanded] = useState(0);
  const tell = useEffectEvent((outcome: ReplaceOutcome) => {
    setReport(replacedSummary(outcome.count, outcome.tabsChanged, outcome.held));
    if (outcome.count > 0) track('UI', 'Used', 'FindReplaceAll');
    debugLog('[find-replace] replaced', {
      count: outcome.count,
      tabs: outcome.tabsChanged,
      held: outcome.held,
    });
  });
  useEffect(() => {
    const outcome = outcomeRef.current;
    if (!outcome) return;
    outcomeRef.current = null;
    tell(outcome);
  }, [landed]);
  const replaceAll = () => {
    if (findOnly || matches.length === 0) return;
    const q = query;
    const all = scope === 'all';
    commitTabs((ts) => {
      const inScope = all ? ts.filter(searchable) : ts.filter((t) => t.id === activeId);
      const found = findReplaceMatches(inScope, q, opts, Infinity).matches;
      const out = replaceMatches(ts, found, replacement, refit);
      outcomeRef.current = out;
      return out.tabs;
    });
    setWas(null);
    setLanded((n) => n + 1);
  };

  useEffect(() => {
    if (leftOut > 0) debugLog('[find-replace] tabs left out', leftOut);
  }, [leftOut]);

  const summary = matchesSummary(matches.length, groups.length, capped, scope);
  const shownSummary =
    leftOut > 0
      ? `${summary}. ${leftOut} ${leftOut === 1 ? 'tab' : 'tabs'} could not be searched.`
      : summary;
  const peekLine =
    current === null
      ? summary
      : `Match ${(current + 1).toLocaleString('en-GB')} of ${matches.length.toLocaleString('en-GB')}`;

  return (
    <>
      <FindReplaceView
        query={session.query}
        replacement={replacement}
        matchCase={matchCase}
        wholeWord={wholeWord}
        scope={scope}
        tabScoped={tabScoped}
        findOnly={findOnly}
        onQuery={(q) => setFindReplace({ query: q })}
        onReplacement={(r) => setFindReplace({ replacement: r })}
        onMatchCase={(on) => setFindReplace({ matchCase: on })}
        onWholeWord={(on) => setFindReplace({ wholeWord: on })}
        onScope={chooseScope}
        loading={loading}
        hasText={hasText}
        matches={matches}
        groups={groups}
        summary={shownSummary}
        current={current}
        report={report}
        onGoTo={goTo}
        onNext={() => step(1)}
        onPrevious={() => step(-1)}
        onReplace={replace}
        onReplaceAll={replaceAll}
        focusAsk={session.focusAsk}
      />
      {sheet && session.peeking ? (
        <FindReplacePeekBar
          line={peekLine}
          onPrevious={() => step(-1)}
          onNext={() => step(1)}
          onBack={() => setFindReplace({ peeking: false })}
        />
      ) : null}
    </>
  );
}
