// An on/off setting: @liveworkspace/ui's Switch in the extension's ink (base.css `--lw-switch-on`), named by the row.
import { Switch as UiSwitch } from '@liveworkspace/ui';

export const SWITCH_ON = 'var(--lw-switch-on)';

export function Switch({
  on,
  label,
  labelledBy,
  disabled = false,
  onChange,
}: {
  on: boolean;
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <UiSwitch
      checked={on}
      size="sm"
      label={label}
      labelledBy={labelledBy}
      disabled={disabled}
      onColor={SWITCH_ON}
      onChange={onChange}
    />
  );
}
