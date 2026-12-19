'use client';

// The palette's selection mode on a phone (liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md "The app's
// section"; Work Tracker 1989): while the phone's Apps drawer is offered, the strip leaves its selection-mode picker out
// and the drawer shows it as the **Selection mode** section under Editor mode. Only what the person can enter now is
// listed: the options the strip's picker would offer them (their role's set, the tab's), less those disabled (an empty
// canvas), never greyed out. Built once here for every editor whose strip has a selection mode.
import { useCallback, useMemo, useState } from 'react';
import { useLatest } from '../../hooks/ui/useLatest';
import { useIsMobileViewport } from '../../hooks/ui/useIsMobileViewport';
import { PhoneChoiceGrid, type PhoneChoice } from '../chrome/phone-apps/PhoneChoiceGrid';
import {
  usePhoneAppsDrawerOffered,
  usePhoneAppsSection,
} from '../chrome/phone-apps/phone-apps-section';
import type { PaletteDropdownOption } from './PaletteDropdown';

/** Its place in the drawer: after the app's own section (Editor mode), which stays first. */
export const SELECTION_MODE_SLOT = { key: 'selection-mode', order: 1 } as const;

/** The choices to list: the options not disabled, each an action where `actions` names it (Zen). */
export function phoneSelectionChoices(
  options: readonly PaletteDropdownOption[],
  actions: readonly string[] = [],
): PhoneChoice[] {
  return options
    .filter((o) => !o.disabled)
    .map((o) => ({
      id: o.id,
      label: o.label,
      icon: o.icon ?? null,
      ...(actions.includes(o.id) ? { action: true } : {}),
    }));
}

/** Publishes the selection mode to the phone's Apps drawer while it is offered and the strip offers a picker
 *  (`offered`), and says whether it did, so the strip leaves its own picker out. */
export function usePhoneSelectionModeSection({
  options,
  value,
  onChange,
  offered = true,
  actions = [],
}: {
  options: readonly PaletteDropdownOption[];
  value: string;
  onChange: (id: string) => void;
  /** False where the strip shows no selection mode (an event-storming board, a model tab). */
  offered?: boolean;
  /** Options that act rather than being a mode (Zen). */
  actions?: readonly string[];
}): boolean {
  const phone = useIsMobileViewport();
  const drawer = usePhoneAppsDrawerOffered();
  const inDrawer = phone && drawer && offered;
  // Rebuilt only when what is listed changes (the options are a new array each render), so the drawer's section is not
  // published again on every render: kept as it renders, as derived state.
  const signature = [
    ...options.map((o) => `${o.id}:${o.label}:${o.disabled ? 1 : 0}`),
    `actions:${actions.join(',')}`,
  ].join('|');
  const [listed, setListed] = useState(() => ({
    signature,
    choices: phoneSelectionChoices(options, actions),
  }));
  let choices = listed.choices;
  if (listed.signature !== signature) {
    choices = phoneSelectionChoices(options, actions);
    setListed({ signature, choices });
  }
  const latestChange = useLatest(onChange);
  const choose = useCallback((id: string) => latestChange.current(id), [latestChange]);
  const node = useMemo(
    () =>
      choices.length ? (
        <PhoneChoiceGrid
          label="Selection mode"
          choices={choices}
          value={value}
          onChoose={choose}
          attrs={{ 'data-phone-selection-mode': '' }}
        />
      ) : null,
    [choices, value, choose],
  );
  usePhoneAppsSection(node, inDrawer, SELECTION_MODE_SLOT);
  return inDrawer;
}
