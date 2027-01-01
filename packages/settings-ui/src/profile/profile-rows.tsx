'use client';

import { useState, type ReactNode } from 'react';
import type { AccountSection } from '../account-model';
import type { SettingsRow } from '../model';
import { SettingsRowShell } from '../SettingsRowShell';
import { NavChevron } from '../glyphs';
import { ProfileHeaderCard, type AccountGuest } from './ProfileHeader';
import { ProfileSection } from './ProfileEditor';
import { SessionsRows, SignInMethodsRows } from './SecurityRows';
import { TIME_ZONE_DESCRIPTION, TIME_ZONE_LABEL, TimeZoneSection } from './TimeZonePicker';
import { Callout } from '@liveworkspace/ui/callout';

// The Profile category's rows (liveworkspace/docs/specs/010-site/site.md "Settings", "Profile"), grouped as the old livediagram
// Profile page was: the header card, Name and Colour, Time Zone, Sign-in and Security, then Your Account. Name and Colour is
// edited in place wherever the panel opens (the host's ProfileHost); only sign-in and devices, which are
// liveworkspace.app's session's, link there from elsewhere.

const PROFILE_SECTIONS = {
  // Name, colour and time zone in one card (owner, 2026-12-12).
  name: 'Your Profile',
  timeZone: 'Your Profile',
  files: 'New Files',
  security: 'Sign-in Methods',
  devices: 'Your Devices',
  account: 'Your Account',
} as const;

const PROFILE_KEYWORDS = 'name display colour color cursor avatar presence profile';
const TIME_ZONE_KEYWORDS =
  'time zone timezone zone clock city offset gmt utc email emails daytime weekdays send window automatic';
const SECURITY_KEYWORDS =
  'sign in sign-in login method google email code session device browser sign out security connected';

// Several cells drawn by one row, split by the card's hairline.
function Cells({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col divide-y divide-slate-100 rounded-[inherit] dark:divide-slate-700/70">
      {children}
    </div>
  );
}

// A row that does one thing when pressed (owner, 2026-12-12): no button of its own, the whole row answers, with the
// navigation chevron on its right, as Set Up liveworkspace has. Named by the row's label and description.
const STRETCHED =
  'absolute inset-0 rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-500';
function RowChevron() {
  return <NavChevron className="text-slate-400 dark:text-slate-500" />;
}
function RowPress({
  rowKey,
  onPress,
  busy,
}: {
  rowKey: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      aria-labelledby={`${rowKey}-label`}
      aria-describedby={`${rowKey}-description`}
      aria-busy={busy || undefined}
      disabled={busy}
      onClick={onPress}
      className={`${STRETCHED} cursor-pointer disabled:cursor-wait`}
    />
  );
}

function SignOutRow({ onSignOut }: { onSignOut: NonNullable<AccountSection['onSignOut']> }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const signOut = async () => {
    setState('busy');
    const result = await Promise.resolve(onSignOut()).catch(() => false);
    setState(result === false ? 'failed' : 'idle');
  };
  return (
    <SettingsRowShell
      row={{
        key: 'signOut',
        label: 'Sign Out',
        description:
          'Sign out of every liveworkspace app in this browser. Your work stays in your account.',
      }}
      interactive
      control={
        <>
          {state === 'busy' ? (
            <span className="text-xs text-slate-500 dark:text-slate-400">Signing out…</span>
          ) : (
            <RowChevron />
          )}
          <RowPress rowKey="signOut" busy={state === 'busy'} onPress={() => void signOut()} />
        </>
      }
    >
      {state === 'failed' ? (
        <Callout tone="error" role="alert">
          Couldn’t sign out just now. Try again in a moment.
        </Callout>
      ) : null}
    </SettingsRowShell>
  );
}

/** The signed-in Profile's rows; none when the host has nothing to show. */
export function profileRows(section: AccountSection): SettingsRow[] {
  const { identity, profile, security, onSignOut, deleteAccount, setupHref, renderDefaultSpace } =
    section;
  const rows: SettingsRow[] = [];
  if (identity) {
    rows.push({
      kind: 'custom',
      key: 'identity',
      label: identity.name,
      description: identity.email ?? '',
      keywords: 'account profile identity name email avatar joined',
      render: () => (
        <HeaderCell>
          <ProfileHeaderCard identity={identity} {...(profile ? { profile } : {})} />
        </HeaderCell>
      ),
    });
  }
  if (profile) {
    rows.push({
      kind: 'custom',
      key: 'profile',
      label: 'Name and Colour',
      description:
        'Your display name and presence colour, as collaborators see them on your cursor, comments and avatar in every app.',
      keywords: PROFILE_KEYWORDS,
      section: PROFILE_SECTIONS.name,
      render: () => <ProfileSection host={profile} />,
    });
    // The zone the emails that can wait keep to, set in place over the same host.
    rows.push({
      kind: 'custom',
      key: 'timeZone',
      label: TIME_ZONE_LABEL,
      description: TIME_ZONE_DESCRIPTION,
      keywords: TIME_ZONE_KEYWORDS,
      section: PROFILE_SECTIONS.timeZone,
      render: () => <TimeZoneSection host={profile} />,
    });
  }
  if (renderDefaultSpace) {
    rows.push({
      kind: 'custom',
      key: 'defaultSpace',
      label: 'Default Space',
      description: 'Where a new file goes in every app when you don’t choose a place for it.',
      keywords: 'default space new files where save saved location team my work',
      section: PROFILE_SECTIONS.files,
      render: renderDefaultSpace,
    });
  }
  if (security) {
    rows.push({
      kind: 'custom',
      key: 'signInMethods',
      label: 'Sign-in Methods',
      description: 'An emailed code, and Google.',
      keywords: SECURITY_KEYWORDS,
      section: PROFILE_SECTIONS.security,
      render: () => (
        <Cells>
          <SignInMethodsRows security={security} email={identity?.email ?? null} />
        </Cells>
      ),
    });
  }
  if (setupHref && rows.length > 0) rows.push(setupRow(setupHref));
  if (onSignOut && rows.length > 0) {
    rows.push({
      kind: 'custom',
      key: 'signOut',
      label: 'Sign Out',
      description: 'Sign out of every liveworkspace app in this browser.',
      keywords: 'sign out log out logout leave',
      section: PROFILE_SECTIONS.account,
      render: () => <SignOutRow onSignOut={onSignOut} />,
    });
  }
  if (deleteAccount && rows.length > 0) rows.push(deleteAccountRow(deleteAccount));
  // Where You're Signed In last, below Your Account (owner, 2026-12-12).
  if (security)
    rows.push({
      kind: 'custom',
      key: 'sessions',
      label: 'Where You’re Signed In',
      description: 'Each browser signed in to your account, and signing out of the others.',
      keywords: SECURITY_KEYWORDS,
      section: PROFILE_SECTIONS.devices,
      render: () => (
        <Cells>
          <SessionsRows security={security} />
        </Cells>
      ),
    });
  return rows;
}

// The first-run setup again (liveworkspace/docs/specs/003-accounts/onboarding.md "Reopening"): its six steps from the
// start, whatever was done before.
function setupRow(href: string): SettingsRow {
  const row = {
    key: 'setUp',
    label: 'Onboarding Screen',
    description: 'Go through the welcome again, from your profile to your first piece of work.',
  };
  return {
    kind: 'custom',
    ...row,
    keywords: 'set up setup welcome onboarding start again tour first run getting started',
    section: PROFILE_SECTIONS.account,
    // It goes somewhere rather than setting something (owner, 2026-12-12): the whole row is the link, with the
    // navigation chevron on its right, as a row that pushes a screen has.
    render: () => (
      <SettingsRowShell
        row={row}
        interactive
        // The stretched link rides with the chevron, not in the row's children: children get a block of their own
        // under the name, which left a gap at the foot of the row.
        control={
          <>
            <RowChevron />
            <a
              href={href}
              aria-labelledby={`${row.key}-label`}
              aria-describedby={`${row.key}-description`}
              className={STRETCHED}
            />
          </>
        }
      />
    ),
  };
}

// Delete Account where the host can close the account but draws no row for it (liveworkspace.app's Settings, Work
// Tracker 1758, and the Explorer on an app's address, Work Tracker 1228; liveworkspace/docs/specs/010-site/site.md
// "Settings", "Your Account"): the editors' row in its own Danger Zone, as theirs is, its button opening the host's
// own dialog, which asks for the typed email and the emailed code as it does in the editor.
const DELETE_ACCOUNT_DESCRIPTION =
  'Permanently deletes your liveworkspace account and everything that is only yours. A space with other people in it carries on without you.';

function deleteAccountRow(open: () => void): SettingsRow {
  const row = {
    key: 'deleteAccount',
    label: 'Delete Account',
    description: DELETE_ACCOUNT_DESCRIPTION,
  };
  return {
    kind: 'custom',
    ...row,
    keywords: 'delete close remove erase account data leave danger',
    // Under Sign Out, in Your Account (owner, 2026-12-12), not a Danger Zone of its own.
    section: PROFILE_SECTIONS.account,
    render: () => (
      <SettingsRowShell
        row={row}
        interactive
        control={
          <>
            <RowChevron />
            <RowPress rowKey={row.key} onPress={open} />
          </>
        }
      />
    ),
  };
}

/** A guest's Profile: their header card and the way in, in place of the account's rows. */
export function guestProfileRows(guest: AccountGuest): SettingsRow[] {
  return [
    {
      kind: 'custom',
      key: 'identity',
      label: guest.name ?? 'Guest',
      description: 'Sign in to keep your work and settings on every device.',
      keywords: 'account profile guest sign in create account name colour',
      render: () => (
        <HeaderCell>
          <ProfileHeaderCard guest={guest} />
        </HeaderCell>
      ),
    },
  ];
}

// The header's cell in its card, marked as every row's cell is (the scroll memory's anchor).
function HeaderCell({ children }: { children: ReactNode }) {
  return (
    <div data-settings-cell="identity" className="rounded-[inherit]">
      {children}
    </div>
  );
}
