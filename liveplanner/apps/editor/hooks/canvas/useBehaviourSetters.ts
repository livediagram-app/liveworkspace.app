// Setters for the Behaviour elements' settings (docs/specs/012-collaboration/session-button.md,
// docs/specs/012-collaboration/picker.md): what a session button starts and where a picker draws its candidates
// from. Ordinary active-tab patches on the element the menu is acting on.

import {
  type PickerSource,
  type SessionButtonConfig,
  type ShapeElement,
  type Tab,
} from '@liveplanner/project';
import { track } from '@/lib/telemetry';

export function useBehaviourSetters({
  currentSelectionIds,
  contextTargetId,
  commitTabs,
  tabs,
  activeId,
}: {
  currentSelectionIds: () => Set<string>;
  // The element the open context menu is acting on. The menu can be opened on
  // an element WITHOUT it being the current selection (right-clicking while a
  // draw gesture is armed, say), and these setters are only ever driven from
  // that menu, so the menu's target counts as well as the selection.
  contextTargetId: string | null;
  commitTabs: (mapTabs: (ts: Tab[]) => Tab[]) => unknown;
  tabs: Tab[];
  activeId: string;
}) {
  const patchTarget = (patch: Partial<ShapeElement>, kind: string, telemetry: string) => {
    const tab = tabs.find((t) => t.id === activeId);
    const ids = currentSelectionIds();
    const targets = (tab?.elements ?? []).filter(
      (el): el is ShapeElement =>
        el.type === 'shape' && el.shape === kind && (ids.has(el.id) || el.id === contextTargetId),
    );
    if (targets.length === 0) return;
    const targetIds = new Set(targets.map((t) => t.id));
    commitTabs((ts) =>
      ts.map((t) =>
        t.id !== activeId
          ? t
          : {
              ...t,
              elements: t.elements.map((el) =>
                el.type === 'shape' && targetIds.has(el.id) ? { ...el, ...patch } : el,
              ),
            },
      ),
    );
    track('Element', 'Changed', telemetry);
  };

  const setSessionConfigSelected = (session: SessionButtonConfig) =>
    patchTarget({ session }, 'session-button', 'SessionButton');
  const setPickerSourceSelected = (pickerSource: PickerSource) =>
    patchTarget({ pickerSource }, 'picker', 'Picker');
  const setPickerOptionsSelected = (pickerOptions: string[]) =>
    patchTarget({ pickerOptions }, 'picker', 'Picker');
  // Remove Once Drawn (docs/specs/012-collaboration/picker.md): turning it on or off starts a fresh round.
  const setPickerRemoveDrawnSelected = (pickerRemoveDrawn: boolean) =>
    patchTarget({ pickerRemoveDrawn, pickerDrawn: undefined }, 'picker', 'Picker');

  return {
    setSessionConfigSelected,
    setPickerSourceSelected,
    setPickerOptionsSelected,
    setPickerRemoveDrawnSelected,
  };
}
