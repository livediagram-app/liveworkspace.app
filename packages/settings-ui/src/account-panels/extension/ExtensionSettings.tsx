'use client';

import { useEffect, useRef, useState } from 'react';
import type {
  ExtensionSettings as Settings,
  ExtensionSettingSchema,
  ExtensionSettingValue,
} from '@liveworkspace/sites/extension';
import { SettingsChoiceRowView } from '../../rows/ChoiceRow';
import { SettingsToggleRowView } from '../../rows/ToggleRow';
import { SettingsGroup } from '../../SettingsGroup';
import { ErrorNote } from '../error-note';

export type ReadExtensionSettings = () => Promise<Settings | null>;
export type ChangeExtensionSetting = (
  key: string,
  value: ExtensionSettingValue,
) => Promise<Settings | null>;

// The row ids are prefixed, so a setting the extension names `appearance` never shares an element id with the
// panel's own Appearance row.
const rowKey = (key: string) => `extension-setting-${key}`;

// Settings › Browser Extension's Extension Settings (liveworkspace/docs/specs/010-site/site.md "Settings", Browser
// Extension): the settings the installed extension lets a page change, drawn from the schema it sends as the shared
// Settings rows, a switch for a toggle and a segmented choice for a choice. Read each time the panel opens, so a change
// made in the extension shows then. A change shows at once and is sent; the extension's answer is kept, and a refusal
// or no answer puts the old value back and says so. No answer to the first read, or no settings in it, draws nothing.
export function ExtensionSettings({
  read,
  change,
}: {
  read: ReadExtensionSettings;
  change: ChangeExtensionSetting;
}) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [failed, setFailed] = useState(false);
  // The newest change: an older one's answer arriving after it would put back a value the person has since changed.
  const latest = useRef(0);
  const live = useRef(true);
  // What the extension last said it holds: a refusal puts that back, whichever changes were still on their way.
  const held = useRef<Settings | null>(null);
  // The change `held` answers, so an older answer arriving late never replaces a newer one.
  const heldTurn = useRef(0);
  // The newest change was refused: an older one's yes, still on its way then, is what the panel should show.
  const refused = useRef(false);

  useEffect(() => {
    live.current = true;
    void read().then((found) => {
      if (!live.current) return;
      held.current = found;
      setSettings(found);
    });
    return () => {
      live.current = false;
    };
  }, [read]);

  if (!settings || settings.schema.length === 0) return null;

  const set = (key: string, value: ExtensionSettingValue) => {
    const turn = ++latest.current;
    refused.current = false;
    setFailed(false);
    setSettings((s) => s && { ...s, values: { ...s.values, [key]: value } });
    void change(key, value).then((now) => {
      if (!live.current) return;
      if (now && turn > heldTurn.current) {
        held.current = now;
        heldTurn.current = turn;
      }
      if (turn === latest.current) {
        refused.current = !now;
        setFailed(!now);
      } else if (!refused.current) return;
      setSettings(held.current);
    });
  };

  return (
    <section aria-labelledby="extension-settings-heading" className="flex flex-col gap-2">
      <h3
        id="extension-settings-heading"
        className="text-sm font-semibold text-slate-900 dark:text-white"
      >
        Extension Settings
      </h3>
      <SettingsGroup>
        {settings.schema.map((setting) => (
          <SettingRow
            key={setting.key}
            setting={setting}
            value={settings.values[setting.key]!}
            onChange={(value) => set(setting.key, value)}
          />
        ))}
      </SettingsGroup>
      {failed ? (
        <ErrorNote className="mt-1" size="sm">
          The extension didn’t take that change. Check it’s still installed and try again.
        </ErrorNote>
      ) : null}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Saved in the extension, in this browser. Live links and keyboard shortcuts are in the
        extension’s own Settings.
      </p>
    </section>
  );
}

function SettingRow({
  setting,
  value,
  onChange,
}: {
  setting: ExtensionSettingSchema;
  value: ExtensionSettingValue;
  onChange: (value: ExtensionSettingValue) => void;
}) {
  const row = { key: rowKey(setting.key), label: setting.label, description: setting.description };
  return setting.kind === 'toggle' ? (
    <SettingsToggleRowView row={row} checked={value === true} onChange={onChange} />
  ) : (
    <SettingsChoiceRowView
      row={row}
      options={setting.options}
      value={String(value)}
      onChange={onChange}
    />
  );
}
