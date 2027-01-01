'use client';

import {
  bindRow,
  CookieChoiceRow,
  isBindableRow,
  SettingsChoiceRowView,
  SettingsToggleRowView,
  type BindableRow,
  type SettingsCategory,
  type SettingsRequest,
  type SettingsRow,
  type SettingsRowText,
  type SettingsTrack,
} from '@liveworkspace/settings-ui';
import type { AppearanceSetting } from '@liveworkspace/ui';
import type { ComponentType, ReactNode } from 'react';
import { useHideCursors } from '../../../hooks/collab/useHideCursors';

// An editor's Settings catalogue (its settings-catalogue.ts, rows that read and write themselves over its preferences)
// as the shared Settings view's model (@liveworkspace/settings-ui; each product's
// docs/specs/007-editor/user-preferences.md "One Settings view for every app"). The kinds every app
// shares are bound by the package; the rest are the editors' own rows, drawn here or handed in.

type SpecialKind =
  | 'shortcutList'
  | 'appearance'
  | 'shortcuts'
  | 'hideCursors'
  | 'cookieChoice'
  | 'tokens'
  | 'identity'
  | 'resetSettings'
  | 'deleteAccount'
  | 'defaultFolders';
type SpecialRow = SettingsRowText & { kind: SpecialKind };
type ShortcutSections = Extract<SettingsRow, { kind: 'shortcutList' }>['sections'];

type ModelCategory<Row> = {
  id: string;
  label: string;
  parent?: string;
  aliases?: readonly string[];
  sectionNotes?: SettingsCategory['sectionNotes'];
  collapsedSections?: readonly string[];
  rows: readonly Row[];
};

/** The live preferences a row of an editor's own draws with. */
export type OwnRowContext<P> = { settings: P; onChange: (next: P) => void };

/** What an editor binds once, at module scope: each is asked for, so an editor that leaves one out does not compile. */
export type SettingsModelConfig<P, Own extends SettingsRowText> = {
  // Fired before the write, so an opt-out event still reaches the wire ahead of the preference that
  // gates it (each product's docs/specs/017-telemetry/telemetry.md).
  track: SettingsTrack;
  // Whether a row's setting is one every liveworkspace app shares: changed here, it changes in each of them
  // (user-preferences.md "Shared with every app").
  sharedAcrossApps: (rowKey: string) => boolean;
  shortcutSections: ShortcutSections;
  categoryIcon: (id: never) => ReactNode;
  // The editor's own hooks over the device stores, which send their telemetry on a change.
  useAppearance: () => { setting: AppearanceSetting; set: (next: AppearanceSetting) => void };
  useShortcutsEnabled: () => { enabled: boolean; setEnabled: (next: boolean) => void };
  rows: {
    Tokens: ComponentType<{ row: never }>;
    Identity: ComponentType<{ row: never }>;
    ResetSettings: ComponentType<{
      row: never;
      settings: P;
      onChange: (next: P) => void;
      accountRequest: SettingsRequest | null;
    }>;
    DeleteAccount: ComponentType<{ row: never }>;
    DefaultFolders: ComponentType<{ row: never }>;
  };
  // A row kind only this editor has (livediagram's retired parts, livehuddle's desktop notifications), drawn. Null where
  // it has none.
  drawOwnRow: ((row: Own, context: OwnRowContext<P>) => ReactNode) | null;
};

// What the model needs beyond the preferences. `accountRequest`: the accounts API's door (settings-panel-host.ts),
// where this editor has a liveworkspace account's settings; Reset All Settings then resets them in every app. Without
// it (a guest, a self-hosted editor) the reset is this editor's own copy, in this browser.
type SettingsModelOptions = { accountRequest?: SettingsRequest | null };

const APPEARANCE_OPTIONS = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

export function createSettingsModel<P, Own extends SettingsRowText & { kind: string } = never>(
  config: SettingsModelConfig<P, Own>,
) {
  const { Tokens, Identity, ResetSettings, DeleteAccount, DefaultFolders } = config.rows;

  // Appearance is the one row backed by its own device-local store rather than
  // the preferences (a pre-hydration script applies it before first
  // paint, so it cannot wait on a synced fetch). useAppearance emits the
  // telemetry for the change itself, which is why nothing is tracked here.
  function AppearanceRow({ row }: { row: SettingsRowText }) {
    const { setting, set } = config.useAppearance();
    return (
      <SettingsChoiceRowView
        row={row}
        options={APPEARANCE_OPTIONS}
        value={setting}
        onChange={(next) => set(next as AppearanceSetting)}
      />
    );
  }

  // The keyboard-shortcuts master switch. Like appearance, it is backed by its
  // own per-device localStorage store rather than the preferences,
  // so it reads and writes here instead of through the catalogue. The hook
  // emits its own telemetry on set, which is why nothing is tracked here.
  function ShortcutsRow({ row }: { row: SettingsRowText }) {
    const { enabled, setEnabled } = config.useShortcutsEnabled();
    return <SettingsToggleRowView row={row} checked={enabled} onChange={setEnabled} />;
  }

  // Hide Participant Cursors (each product's docs/specs/012-collaboration/collaborator-enhancements.md): per-device, like
  // the shortcuts switch, over the store the Collaborators modal's switch shares. The hook sends its own telemetry.
  function HideCursorsRow({ row }: { row: SettingsRowText }) {
    const { hidden, setHidden } = useHideCursors();
    return <SettingsToggleRowView row={row} checked={hidden} onChange={setHidden} />;
  }

  return function settingsModel(
    categories: readonly ModelCategory<BindableRow<P> | SpecialRow | Own>[],
    settings: P,
    onChange: (next: P) => void,
    { accountRequest = null }: SettingsModelOptions = {},
  ): SettingsCategory[] {
    const ctx = { settings, onChange, track: config.track };
    const custom = (row: SettingsRowText, render: () => ReactNode): SettingsRow => ({
      ...row,
      kind: 'custom',
      render,
    });
    const modelRow = (any: BindableRow<P> | SpecialRow | Own): SettingsRow => {
      if (isBindableRow(any))
        return bindRow(any as BindableRow<P>, ctx, config.sharedAcrossApps(any.key));
      const row = any as SpecialRow;
      // Each of the editor's row components takes its own row's spec, which is what the catalogue holds.
      const spec = row as never;
      switch (row.kind) {
        case 'shortcutList':
          return { ...row, kind: 'shortcutList', sections: config.shortcutSections };
        case 'appearance':
          return custom(row, () => <AppearanceRow row={row} />);
        case 'shortcuts':
          return custom(row, () => <ShortcutsRow row={row} />);
        case 'hideCursors':
          return custom(row, () => <HideCursorsRow row={row} />);
        case 'cookieChoice':
          return custom(row, () => <CookieChoiceRow row={row} />);
        case 'tokens':
          return custom(row, () => <Tokens row={spec} />);
        case 'identity':
          return custom(row, () => <Identity row={spec} />);
        case 'resetSettings':
          return {
            ...custom(row, () => (
              <ResetSettings
                row={spec}
                settings={settings}
                onChange={onChange}
                accountRequest={accountRequest}
              />
            )),
            // With the account's settings it resets them in every app, so the panel marks it with every app's logo.
            ...(accountRequest ? { allApps: true } : {}),
          };
        case 'deleteAccount':
          // The one account behind every app: deleting it applies to all of them.
          return { ...custom(row, () => <DeleteAccount row={spec} />), allApps: true };
        case 'defaultFolders':
          return custom(row, () => <DefaultFolders row={spec} />);
        default:
          return custom(row, () => config.drawOwnRow?.(any as Own, { settings, onChange }));
      }
    };
    return categories.map((category) => ({
      id: category.id,
      label: category.label,
      icon: config.categoryIcon(category.id as never),
      ...(category.parent ? { parent: category.parent } : {}),
      ...(category.aliases ? { aliases: category.aliases } : {}),
      ...(category.sectionNotes ? { sectionNotes: category.sectionNotes } : {}),
      ...(category.collapsedSections ? { collapsedSections: category.collapsedSections } : {}),
      rows: category.rows.map(modelRow),
    }));
  };
}
