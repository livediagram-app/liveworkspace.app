// An Offline plan's preview (docs/specs/013-workspace/explorer-home.md "Previews"): its first tab drawn in the browser
// from the stored plan, with the renderer the exports and the server's previews use, once in light and once in dark,
// for the Explorer's cards (@liveworkspace/explorer/this-browser-previews keeps it). A Form tab is its form, a canvas its
// elements with the plan's cards on its boards and its Sheets' cells; a Dashboard, or a tab with nothing drawn, has
// none (the card keeps Offline's picture). Loaded on its own, off the editor's first load (offline-preview-keeper.ts).

import { drawnCount, migrateStoredTab, tabKindOf, type Appearance } from '@liveplanner/project';
import {
  cardSourceOf,
  donePhase,
  legacyCatalogue,
  readItemTypeCatalogue,
  statusColumnsOfSetups,
  statusPhasesOf,
  typesOf,
} from '@liveplanner/items';
import { renderModelsForTab, sheetFramesOf } from '@liveplanner/sheets';
import type { ThisBrowserDrawing } from '@liveworkspace/explorer/this-browser-previews';
import { boardSetupsIn } from '@/hooks/plan/usePlanStatusNames';
import { tabAsSeen } from '../export-as-seen';
import { renderTabDrawingSvg } from '../tab-drawing';
import type { OfflineProjectRecord } from './offline-store';

/** The plan's first tab drawn in one appearance, or null when it has nothing to show. */
export function drawOfflinePlanIn(
  rec: OfflineProjectRecord,
  appearance: Appearance,
): string | null {
  const raw = rec.tabs[0];
  if (!raw) return null;
  const tab = migrateStoredTab({ ...raw, elements: raw.elements ?? [] });
  const kind = tabKindOf(tab);
  if (kind === 'dashboard') return null;
  if (kind !== 'form' && (tab.elements.length === 0 || drawnCount(tab) === 0)) return null;
  const items = new Map((rec.items ?? []).map((item) => [item.id, item]));
  const types = typesOf(
    legacyCatalogue(readItemTypeCatalogue(rec.itemTypes ?? null), items.size > 0),
  );
  // The plan's boards name the states an All Cards board's rows are, and say which are done (plan-board.md "All Cards").
  const setups = rec.tabs.flatMap((t) => boardSetupsIn(t.elements ?? []));
  const frames = sheetFramesOf(tab.elements);
  const sheetIds = new Set(frames.map((f) => f.sheetId));
  const sheets = frames.length
    ? renderModelsForTab(
        (rec.sheets ?? []).filter((s) => sheetIds.has(s.id)),
        frames,
        { cards: items.size ? cardSourceOf(items.values(), types) : null },
      )
    : undefined;
  return renderTabDrawingSvg(tabAsSeen(tab, appearance), {
    pattern: false,
    ...(items.size
      ? {
          items,
          itemTypes: types,
          statusNames: new Map(statusColumnsOfSetups(setups)),
          itemsDone: donePhase(statusPhasesOf(setups)),
        }
      : {}),
    ...(sheets?.size ? { sheets } : {}),
  });
}

/** The plan's preview in both appearances, or null when it has nothing to show. */
export function drawOfflinePlan(rec: OfflineProjectRecord): ThisBrowserDrawing {
  const light = drawOfflinePlanIn(rec, 'light');
  if (!light) return null;
  return { light, dark: drawOfflinePlanIn(rec, 'dark') ?? light };
}
