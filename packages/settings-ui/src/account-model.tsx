'use client';

// The Settings panel's account categories (liveworkspace/docs/specs/010-site/site.md "Settings"): what belongs to the person in
// every app rather than to one, built once here and listed in the panel's rail beside the apps' categories, each
// top-level with its own tile, under the rail's Account and Developers labels. Its switches
// are the `all` scope's (@liveworkspace/settings/account), read from and written to whatever holds that scope where
// the panel is: the accounts API on liveworkspace.app and an app's Explorer, the editor's own preferences in an
// editor (which sync them). Everything in it is edited in place, wherever the panel opens: the profile (ProfileHost),
// sign-in and devices (AccountSecurity), and the API tokens and Download Your Data (accountPanels).
import type { ReactNode } from 'react';
import { PLATFORM_SITE, workspaceOriginFor } from '@liveworkspace/sites';
import type { SettingsBlob } from '@liveworkspace/settings';
import type { StoredValue } from '@liveworkspace/settings/catalogue';
import {
  CALL_SPACE_NEW,
  readCallPlace,
  readCallRoom,
  type CallRoom,
} from '@liveworkspace/index-client';
import {
  ACCESSIBILITY_ROWS,
  CALL_ROOM_KEY,
  CALL_ROOM_ROW,
  CALL_SPACE_KEY,
  CALLS_CATEGORY,
  COOKIE_CHOICE_ROW_TEXT,
  IN_APP_ROWS,
  NOTIFICATION_ROWS,
  PRIVACY_ROWS,
  PUSH_ROWS,
  readAccountToggle,
  DATA_EXPORT_CATEGORY,
  EXTENSION_CATEGORY,
  type AccountToggle,
} from '@liveworkspace/settings/account';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import type { SubscriptionAccess } from './account-panels/host';
import { subscriptionRows, SUBSCRIPTION_SECTION_NOTES } from './account-panels/subscription/rows';
import { SubscriptionTierHint } from './account-panels/subscription/TierHint';
import { SettingsCategoryTile, type SettingsTileId } from './glyphs';
import { PROFILE_ACCOUNT_SECTION, profileRows } from './profile/profile-rows';
import type { AccountIdentity } from './profile/ProfileHeader';
import type { ProfileHost } from './profile/profile-host';
import type { AccountSecurity } from './profile/SecurityRows';
import { cloudSyncRows, type CloudSync } from './cloud-sync/cloud-sync-host';
import type { PhoneHost } from './push/phone-host';
import { PHONE_SECTION, phoneRows } from './push/phone-rows';
import type { SettingsCategory, SettingsRow } from './model';
import { CookieChoiceRow } from './CookieChoiceRow';

export interface AccountSection {
  // The `all` scope as it stands, and how to change one of its keys (null deletes it).
  all: SettingsBlob;
  set: (key: string, value: StoredValue) => void;
  // Who is signed in, for the Profile's header card (liveworkspace/docs/specs/010-site/site.md "Settings", "Profile").
  identity?: AccountIdentity | null;
  // The profile collaborators see (the display name and presence colour), edited in place over the host's door: the
  // session on liveworkspace.app, the app's token on an app's address and in an editor. There is no address to link
  // to for it, on purpose: Name and Colour never leaves the panel.
  profile?: ProfileHost;
  // How they sign in and where they are signed in: the session's endpoints on liveworkspace.app, the bearer door
  // (bearerAccountSecurity) in an editor and on an app's address.
  security?: AccountSecurity;
  // Signing out, where the host can.
  onSignOut?: () => Promise<boolean> | boolean | void;
  // Opens the host's own Delete Account dialog, for a host that can close the account but draws no Delete Account row
  // of its own: liveworkspace.app's Settings (Work Tracker 1758) and the Explorer on an app's address, whose dialog is
  // that app's editor's (liveworkspace/docs/specs/010-site/site.md "Settings", "Your Account"; Work Tracker 1228). With
  // it, the Profile ends with a Danger Zone holding Delete Account, whose button calls it. An editor hands none: its
  // own catalogue draws the row.
  deleteAccount?: () => void;
  // The first-run setup, opened again at its start (liveworkspace/docs/specs/003-accounts/onboarding.md "Reopening"):
  // liveworkspace.app's `/welcome?again=1`. With it, Your Account starts with a Set Up liveworkspace row linking there.
  setupHref?: string;
  // The API tokens and Download Your Data
  // (liveworkspace/docs/specs/003-accounts/data-export.md "Settings"), drawn here (accountPanels) for a signed-in
  // account. A host without an account (a guest, a workbench, a self-hosted editor) hands none.
  renderTokens?: () => ReactNode;
  renderDataExport?: () => ReactNode;
  // Settings › Browser Extension (liveworkspace/docs/specs/010-site/site.md "Settings"): the extension signposted,
  // with Add to Chrome and its help article, drawn here (accountPanels) for a signed-in account.
  renderExtension?: () => ReactNode;
  // The Subscription category (liveworkspace/docs/specs/019-subscription/subscription.md "What people see"): how it
  // reaches the subscription service, for a signed-in account. Listed only with Pro on in the build; a host without
  // an account, or one that hands none, lists no such category.
  subscription?: SubscriptionAccess | null;
  // The person's AI key and their teams' (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"), drawn here
  // (accountPanels) for a signed-in account; none for a guest or a workbench.
  renderAi?: () => ReactNode;
  // Settings › Calls' Calls Open In (liveworkspace/docs/specs/004-index/item-calls.md "Your Calls Space"), drawn here
  // (accountPanels) where the host can list the person's livehuddle Spaces; none for a guest or a workbench.
  renderCalls?: (choice: CallSpaceChoice) => ReactNode;
  // Its Room Behind a New Meeting (item-calls.md "The room behind a new Meeting"), under it.
  renderCallRoom?: (choice: CallRoomChoice) => ReactNode;
  // The email switches, only where the person has an address the emails can go to (default true).
  emails?: boolean;
  // Cloud Sync (liveworkspace/docs/specs/005-drive/drive.md "Connecting"): where the deployment offers Drive and the person is signed
  // in (useCloudSync), its section in the Profile, before Your Account.
  cloudSync?: CloudSync | null;
  // Phone notifications (liveworkspace/docs/specs/003-accounts/push.md "Settings"): for a signed-in person, the
  // panel's own door to the accounts API, whose Phone section turns them on and lists the devices.
  phone?: PhoneHost | null;
}

/** Calls Open In as it stands: `room`, the room behind a new Meeting, named beside that choice; the chosen Space's id (null for a new Space each call, `CALL_SPACE_MEETING` for a new
 *  Meeting each call, also what an unset setting reads as), and how to change it. */
export type CallSpaceChoice = {
  value: string | null;
  onChange: (space: string | null) => void;
  room?: CallRoom;
};

/** The room behind a new Meeting as it stands (Team Pod when unset, or when the stored one has gone), and how to change
 *  it. */
export type CallRoomChoice = { value: CallRoom; onChange: (room: CallRoom) => void };

// liveworkspace.app as this page sees it (staging's from a staging app), for a row's link to a page there.
const workspaceOrigin = () =>
  typeof window === 'undefined' ? PLATFORM_SITE.url : workspaceOriginFor(window.location.host);

const toggleRow =
  (all: SettingsBlob, set: AccountSection['set'], section?: string) =>
  (row: AccountToggle): SettingsRow => ({
    kind: 'toggle',
    key: row.key,
    label: row.label,
    description: row.description,
    ...(row.keywords ? { keywords: row.keywords } : {}),
    ...(section ? { section } : {}),
    ...(row.closesSection ? { closesSection: true } : {}),
    ...(row.more
      ? { link: { href: `${workspaceOrigin()}${row.more.path}`, label: row.more.label } }
      : {}),
    value: readAccountToggle(all, row),
    onChange: (next) => set(row.key, next),
  });

// Cookie Choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Changing it", Work Tracker 1946), the same row as
// every editor's Settings › Privacy (CookieChoiceRow).
const COOKIE_CHOICE_ROW: SettingsRow = {
  kind: 'custom',
  ...COOKIE_CHOICE_ROW_TEXT,
  render: () => <CookieChoiceRow row={COOKIE_CHOICE_ROW_TEXT} />,
};

const AI_KEYWORDS =
  'ai key api anthropic claude openai gpt chatgpt model provider built-in own key team billing';

const TOKENS_KEYWORDS =
  'api token key mcp integration script developer access create revoke secret';

// The account's categories by their own ids, in the order the panel lists them. Each one's tile has the same id
// (glyphs.tsx): Profile (`account`) the person, the rest their shared marks.
export const ACCOUNT_CATEGORY_IDS = [
  'account',
  'subscription',
  'notifications',
  'privacy',
  'accessibility',
  'calls',
  'ai',
  'data',
  'extension',
  'tokens',
] as const satisfies readonly SettingsTileId[];
// The ones the rail lists under Developers rather than Account.
export const DEVELOPER_CATEGORY_IDS: ReadonlySet<AccountCategoryId> = new Set(['tokens']);
export type AccountCategoryId = (typeof ACCOUNT_CATEGORY_IDS)[number];

/** The tile of the account category `id`. */
export function accountCategoryTile(id: AccountCategoryId): ReactNode {
  return <SettingsCategoryTile id={id} />;
}

/** The account's categories, by their own ids (the panel prefixes them `account:`), in the order they are listed:
 *  Profile, Subscription (with Pro on), Notifications, Privacy, Accessibility, Calls (with a host that lists Spaces), AI, Your Data and
 *  Browser Extension (the rail’s Account), then API Tokens (its Developers). */
export function accountCategories(section: AccountSection): SettingsCategory[] {
  const {
    all,
    set,
    renderAi,
    renderCalls,
    renderCallRoom,
    renderTokens,
    renderDataExport,
    renderExtension,
    emails = true,
  } = section;
  const toggle = (rows: readonly AccountToggle[], heading?: string) =>
    rows.map(toggleRow(all, set, heading));

  const profile = profileRows(section);
  if (section.cloudSync && profile.length > 0) {
    // Right after Your Account, whole (Work Tracker 1772: placed before Sign Out it split Onboarding Screen from Sign Out
    // and Delete Account, Your Account's heading drawn twice), and before Your Devices, which closes the Profile.
    let lastAccount = -1;
    profile.forEach((row, i) => {
      if (row.section === PROFILE_ACCOUNT_SECTION) lastAccount = i;
    });
    const devices = profile.findIndex((row) => row.key === 'sessions');
    const at = lastAccount >= 0 ? lastAccount + 1 : devices >= 0 ? devices : profile.length;
    profile.splice(at, 0, ...cloudSyncRows(section.cloudSync));
  }

  const categories: SettingsCategory[] = [];
  if (profile.length > 0) {
    categories.push({
      id: 'account',
      label: 'Profile',
      icon: accountCategoryTile('account'),
      rows: profile,
    });
  }
  if (section.subscription && proOn()) {
    categories.push({
      id: 'subscription',
      label: 'Subscription',
      icon: accountCategoryTile('subscription'),
      hint: <SubscriptionTierHint />,
      sectionNotes: SUBSCRIPTION_SECTION_NOTES,
      rows: subscriptionRows(),
    });
  }
  categories.push(
    {
      id: 'notifications',
      label: 'Notifications',
      icon: accountCategoryTile('notifications'),
      rows: [
        ...toggle(IN_APP_ROWS, 'In the Editor'),
        ...(emails ? toggle(NOTIFICATION_ROWS, 'Email') : []),
        ...(section.phone ? phoneRows(section.phone, toggle(PUSH_ROWS, PHONE_SECTION)) : []),
      ],
    },
    {
      id: 'privacy',
      label: 'Privacy',
      icon: accountCategoryTile('privacy'),
      rows: [...toggle(PRIVACY_ROWS), COOKIE_CHOICE_ROW],
    },
    {
      id: 'accessibility',
      label: 'Accessibility',
      icon: accountCategoryTile('accessibility'),
      rows: toggle(ACCESSIBILITY_ROWS),
    },
  );
  if (renderCalls) {
    const choice: CallSpaceChoice = {
      value: readCallPlace(all),
      // A New Space stores an empty choice rather than deleting the key: each editor lays the account's settings over
      // its own saved copy, so only a value overwrites a Space it still holds. An unset key is the default, A New Meeting.
      onChange: (space) => set(CALL_SPACE_KEY, space ?? CALL_SPACE_NEW),
      ...(renderCallRoom ? { room: readCallRoom(all) } : {}),
    };
    categories.push({
      id: 'calls',
      label: CALLS_CATEGORY.label,
      icon: accountCategoryTile('calls'),
      rows: [
        {
          kind: 'custom',
          key: CALL_SPACE_KEY,
          label: CALLS_CATEGORY.rowLabel,
          description: CALLS_CATEGORY.description,
          keywords: CALLS_CATEGORY.keywords,
          section: CALLS_CATEGORY.rowLabel,
          render: () => renderCalls(choice),
        },
        ...(renderCallRoom
          ? [
              {
                kind: 'custom' as const,
                key: CALL_ROOM_KEY,
                label: CALL_ROOM_ROW.label,
                description: CALL_ROOM_ROW.description,
                keywords: CALL_ROOM_ROW.keywords,
                section: CALL_ROOM_ROW.label,
                render: () =>
                  renderCallRoom({
                    value: readCallRoom(all),
                    onChange: (room) => set(CALL_ROOM_KEY, room),
                  }),
              },
            ]
          : []),
      ],
    });
  }
  if (renderAi) {
    categories.push({
      id: 'ai',
      label: 'AI Tools',
      icon: accountCategoryTile('ai'),
      rows: [
        {
          kind: 'custom',
          key: 'aiKey',
          label: 'AI',
          description: 'Your own AI key, and your teams’, used by every app’s AI features.',
          keywords: AI_KEYWORDS,
          section: 'AI',
          render: renderAi,
        },
      ],
    });
  }
  const data: SettingsRow | null = renderDataExport
    ? {
        kind: 'custom',
        key: 'dataExport',
        label: DATA_EXPORT_CATEGORY.label,
        description: DATA_EXPORT_CATEGORY.description,
        keywords: DATA_EXPORT_CATEGORY.keywords,
        section: DATA_EXPORT_CATEGORY.label,
        render: renderDataExport,
      }
    : null;
  if (data) {
    categories.push({
      id: 'data',
      label: DATA_EXPORT_CATEGORY.label,
      icon: accountCategoryTile('data'),
      rows: [data],
    });
  }
  if (renderExtension) {
    categories.push({
      id: 'extension',
      label: EXTENSION_CATEGORY.label,
      icon: accountCategoryTile('extension'),
      rows: [
        {
          kind: 'custom',
          key: 'browserExtension',
          label: EXTENSION_CATEGORY.label,
          description: EXTENSION_CATEGORY.description,
          keywords: EXTENSION_CATEGORY.keywords,
          section: EXTENSION_CATEGORY.label,
          render: renderExtension,
        },
      ],
    });
  }
  const tokens: SettingsRow | null = renderTokens
    ? {
        kind: 'custom',
        key: 'apiTokens',
        label: 'API Tokens',
        description: 'One token works on every app’s API and MCP server.',
        keywords: TOKENS_KEYWORDS,
        section: 'API Tokens',
        render: renderTokens,
      }
    : null;
  if (tokens) {
    categories.push({
      id: 'tokens',
      label: 'API Tokens',
      icon: accountCategoryTile('tokens'),
      rows: [tokens],
    });
  }
  return categories;
}
