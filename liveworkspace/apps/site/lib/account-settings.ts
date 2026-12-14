// The account's own settings on this site (liveworkspace/docs/specs/010-site/site.md "Settings", accounts.md "Settings"). The
// switches themselves are plain data every host of the Settings panel shares (@liveworkspace/settings/account); what
// is here is the site's side: the panel's sections for the Explorer's search.
// The profile's helpers are shared (@liveworkspace/settings/presence, @liveworkspace/settings-ui ProfileEditor).

export {
  ACCESSIBILITY_ROWS,
  EDITOR_ONLY_KEYS,
  IN_APP_ROWS,
  NOTIFICATION_ROWS,
  PRIVACY_ROWS,
  readAccountToggle as readToggle,
  uncatalogued,
} from '@liveworkspace/settings/account';

// The Account section's categories in the Settings panel, for the Explorer's search: each opens the panel there
// (`/explorer?settings=<id>`).
export const SETTINGS_CONTENTS: { id: string; title: string }[] = [
  { id: 'profile', title: 'Profile' },
  { id: 'notifications', title: 'Notifications' },
  { id: 'tokens', title: 'API Tokens' },
  { id: 'privacy', title: 'Privacy' },
  { id: 'accessibility', title: 'Accessibility' },
];
