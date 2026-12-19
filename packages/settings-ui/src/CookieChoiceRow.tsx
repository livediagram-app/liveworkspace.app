'use client';

import { CookieChoiceControl } from '@liveworkspace/ui/consent';
import type { SettingsRowBase } from './model';
import { SettingsRowShell } from './SettingsRowShell';

// Settings › Privacy › Cookie Choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Changing it", Work Tracker
// 1946): the address's cookie choice with Accept and Decline in place, the one in force pressed, or "Nothing is kept"
// where the browser asks sites not to track or the events are off. The same row in every app's Settings: each editor's
// catalogue (`kind: 'cookieChoice'`, its words COOKIE_CHOICE_ROW_TEXT) and the shared account categories.
export function CookieChoiceRow({
  row,
}: {
  row: Pick<SettingsRowBase, 'key' | 'label' | 'description'>;
}) {
  return <SettingsRowShell row={row} control={<CookieChoiceControl />} />;
}
