// Tab-level actions, lifted out of editor-page.tsx: Space Settings' floor, weather and night and day
// (docs/specs/011-theme/space-settings.md), and auto-align. They all mutate the *active tab* rather than a selected
// element. A pick commits one undo step, while the Time of Day slider takes one step per burst through
// `checkpointBurst` (see useBurstCheckpoint). Nothing in livehuddle changes a tab's theme, finish, font or canvas
// colours (docs/specs/002-project-scope/not-in-livehuddle.md "Tab style").

import {
  tabOpensAsOf,
  tabTimeOfDayOf,
  tabWeatherOf,
  withTabOpensAs,
  withTabTimeOfDay,
  withTabWeather,
  type TabOpensAs,
  type BackgroundPattern,
  type Element,
  type Tab,
  type TabWeather,
} from '@livehuddle/document';
import { track, titleCaseType } from '@/lib/telemetry';
import { withTidyEngine, type TidyEngine } from '@/lib/tidy-engine';
import { useDebouncedCanvasTelemetry } from '@liveworkspace/workbench/hooks/canvas/useDebouncedCanvasTelemetry';

type TabCanvasDeps = {
  // True when edits are disallowed (read-only role / a tab still loading). Every
  // handler no-ops when set.
  editsBlocked: boolean;
  // Shows a short notice (a toast): a tidier refused because it would change nothing or damage
  // the drawing says so rather than doing nothing silently.
  notify?: (message: string) => void;
  activeId: string;
  activeTab: Tab;
  // History-aware element mutator. Used by auto-align.
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  // History-pushing tab mutator, for the DISCRETE tab-meta edits (theme
  // / font / pattern picks); each is one undoable step.
  commitTabs: (mapTabs: (ts: Tab[]) => Tab[]) => void;
  // Non-history tab mutator + per-burst checkpoint, for the CONTINUOUS
  // slider setters: a commit per onChange tick flooded the bounded undo
  // stack in a single drag, so a gesture checkpoints once (when its
  // burst opens, see useBurstCheckpoint) and ticks thereafter.
  tickTabs: (mapTabs: (ts: Tab[]) => Tab[]) => void;
  checkpointBurst: (key: string) => void;
};

export function useTabCanvas(deps: TabCanvasDeps) {
  const {
    editsBlocked,
    activeId,
    activeTab,
    commit,
    commitTabs,
    tickTabs,
    checkpointBurst,
    notify,
  } = deps;

  // Shared body of the slider setters: one undoable step per gesture
  // (checkpoint when its burst opens), then history-less ticks for the
  // rest of the drag.
  const patchActiveTabDebounced = (key: string, patch: (t: Tab) => Tab) => {
    checkpointBurst(key);
    tickTabs((ts) => ts.map((t) => (t.id === activeId ? patch(t) : t)));
  };

  // Debounced Canvas·Changed emits for the slider setters, flushed on
  // unmount / page hide so the last drag isn't lost (docs/specs/017-telemetry/telemetry.md).
  const scheduleCanvasTelemetry = useDebouncedCanvasTelemetry();

  // An Auto-align that would change nothing or damage the drawing is refused with a notice
  // (docs/specs/008-canvas/layout-cleanup.md "A tidy never trashes the work"), judged here on the live tab. The
  // tidier loads on demand (lib/tidy-engine.ts), fetched at the press.
  const refused = (engine: TidyEngine): boolean => {
    const verdict = engine.assessCleanup(activeTab.elements);
    const notice = engine.verdictNotice('Auto-align', verdict);
    if (notice) notify?.(notice);
    return notice !== null;
  };

  const autoAlignTab = () => {
    if (editsBlocked) return;
    if (activeTab.elements.length === 0) return;
    withTidyEngine((engine) => {
      if (refused(engine)) return;
      // `commit` snapshots the pre-align state, so undo restores it.
      commit((els) => engine.cleanupElements(els));
      track('Tab', 'Aligned');
    });
  };

  const setBackgroundPattern = (pattern: BackgroundPattern) => {
    if (editsBlocked) return;
    commitTabs((ts) =>
      ts.map((t) => (t.id === activeId ? { ...t, backgroundPattern: pattern } : t)),
    );
    // Telemetry (docs/specs/017-telemetry/telemetry.md): `type` is the pattern preset, never content.
    track('Canvas', 'Changed', titleCaseType(pattern));
  };

  // Space Settings (docs/specs/011-theme/space-settings.md): the tab's weather and its night and day. A pick and a
  // switch flip are one undo step each; picking what the tab already has commits nothing.
  const setTabWeather = (weather: TabWeather | null) => {
    if (editsBlocked || tabWeatherOf(activeTab) === weather) return;
    commitTabs((ts) => ts.map((t) => (t.id === activeId ? withTabWeather(t, weather) : t)));
    track('Canvas', 'Changed', 'Weather');
  };

  // Opens As (docs/specs/012-collaboration/meetings.md "Opens As"): what the tab opens as, one undo step a pick.
  const setTabOpensAs = (as: TabOpensAs) => {
    if (editsBlocked || tabOpensAsOf(activeTab) === as) return;
    commitTabs((ts) => ts.map((t) => (t.id === activeId ? withTabOpensAs(t, as) : t)));
    track('Canvas', 'Changed', 'OpensAs');
  };

  // The cycle on removes the fixed hour; off holds the tab at `hourNow`, the hour the editor sees, so nothing jumps.
  const setDayNightCycle = (on: boolean, hourNow: number) => {
    if (editsBlocked || (tabTimeOfDayOf(activeTab) === null) === on) return;
    commitTabs((ts) =>
      ts.map((t) => (t.id === activeId ? withTabTimeOfDay(t, on ? null : hourNow) : t)),
    );
    track('Canvas', 'Changed', 'DayNightCycle');
  };

  // The Time of Day slider: one undo step per drag (a checkpoint when the burst opens), ticks after.
  const setTabTimeOfDay = (hour: number) => {
    if (editsBlocked) return;
    patchActiveTabDebounced('timeOfDay', (t) => withTabTimeOfDay(t, hour));
    scheduleCanvasTelemetry('timeOfDay', 'TimeOfDay');
  };

  return {
    setTabWeather,
    setTabOpensAs,
    setDayNightCycle,
    setTabTimeOfDay,
    autoAlignTab,
    setBackgroundPattern,
  };
}
