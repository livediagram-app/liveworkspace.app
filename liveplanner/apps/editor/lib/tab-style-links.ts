// The Fine-tune rows Tab Style ends with on a Sheet, Form or Dashboard tab (docs/specs/011-theme/
// canvas-and-theme-dialog.md "One dialog, this editor's profile"): the settings outside the dialog that really style
// that kind of tab. Each runs after the dialog has closed. A board has none: its Configure Board button is the one way
// in. Each opens its surface's Configure (docs/specs/026-plan/configure.md), asking first for the part that styles it
// (lib/settings-open-on.ts): from the corner's Configure tool when the tab's surface is of that kind (a Sheet tab, a
// Form or Dashboard tab), else by pressing the surface's own cog (a Sheet on an ordinary tab). Neither on screen (none
// for a viewer, a Sheet scrolled off, a form in Preview), the row does nothing, and its ask is dropped.
import type { TabStyleLink } from '@liveworkspace/workbench/components/dialogs/tab-style/tab-style-profile';
import { configurableKind, setConfiguring, type ConfigureKind } from '@/hooks/plan/configure-store';
import { requestOpenOn, type SettingsCogName } from './settings-open-on';

const openConfigure =
  (
    kind: ConfigureKind,
    cogSelector: string | null,
    on?: { cog: SettingsCogName; section: string },
  ) =>
  () => {
    if (configurableKind() === kind) {
      if (on) requestOpenOn(on.cog, on.section);
      setConfiguring(true);
      return;
    }
    const cog = cogSelector ? document.querySelector<HTMLButtonElement>(cogSelector) : null;
    if (on) requestOpenOn(on.cog, cog ? on.section : null);
    cog?.click();
  };

export const SHEET_SETTINGS_LINK: TabStyleLink = {
  id: 'sheet-settings',
  label: 'Sheet Settings',
  value: 'Gridlines, headers and cell sizes',
  // On Sheet Options, where Gridlines and the headers are.
  onOpen: openConfigure('sheet', '[data-plan-sheet] button[aria-label="Sheet Settings"]', {
    cog: 'sheet',
    section: 'view',
  }),
};

export const FORM_SETTINGS_LINK: TabStyleLink = {
  id: 'form-settings',
  label: 'Form Settings',
  value: 'Width, messages and taking responses',
  // On Layout, where the form's Width is.
  onOpen: openConfigure('form', null, { cog: 'form', section: 'layout' }),
};

export const DASHBOARD_SETTINGS_LINK: TabStyleLink = {
  id: 'dashboard-settings',
  label: 'Dashboard Settings',
  value: 'Layout, tint and slots',
  onOpen: openConfigure('dashboard', null),
};
