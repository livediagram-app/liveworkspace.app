'use client';

// A For You form chosen on Start Planning (docs/specs/030-forms/forms.md "Starting a form", "For You"): the active tab
// becomes a Form tab for one of the plan's own card types, its questions mapped to the type's fields and its responses
// going to the board that takes it (planTypeForm), in one undo step. Nothing else is made: the type, its fields and
// its board are already there.
import { useCallback, type RefObject } from 'react';
import { isDefaultTabName, type Tab } from '@liveplanner/project';
import type { ItemTypeDef } from '@liveplanner/items';
import { planTypeForm } from '@liveplanner/templates';
import { track } from '@/lib/telemetry';

type Live = RefObject<{
  tabs: readonly Tab[];
  itemTypes: { types: readonly ItemTypeDef[] };
}>;

export function useTypeFormActions({
  activeId,
  commitTabs,
  live,
}: {
  activeId: string;
  // Refuses on a locked tab (useFormActions' commitTabs).
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  live: Live;
}): (typeId: string) => void {
  return useCallback(
    (typeId) => {
      const { tabs, itemTypes } = live.current;
      const formTab = tabs.find((t) => t.id === activeId);
      const type = itemTypes.types.find((t) => t.id === typeId);
      if (!formTab || formTab.locked || !type) return;
      // A tab with a name of its own gives it to the form (forms.md "The Form tab").
      const form = planTypeForm({
        type,
        tabs,
        types: itemTypes.types,
        heading: isDefaultTabName(formTab.name) ? undefined : formTab.name,
      });
      if (!form) return;
      commitTabs((ts) =>
        ts.map((t) =>
          t.id === activeId
            ? { ...t, name: form.heading, kind: 'form' as const, form, dashboard: undefined }
            : t,
        ),
      );
      track('Form', 'Created', 'FromCardType');
    },
    [activeId, commitTabs, live],
  );
}
