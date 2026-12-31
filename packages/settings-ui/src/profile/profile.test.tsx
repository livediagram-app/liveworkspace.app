// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetPictureFailures } from '@liveworkspace/ui';
import { accountCategories } from '../account-model';
import type { SettingsRow } from '../model';
import { ProfileHeaderCard } from './ProfileHeader';
import { ProfileEditor } from './ProfileEditor';
import { PROFILE_SCENE_APPS, ProfileSceneProvider } from './banner-scenes';
import { onProfileSaved } from './profile-events';
import { profilePathNotingZone, requestProfileHost, type ProfileHost } from './profile-host';
import { guestProfileRows, profileRows } from './profile-rows';
import { deviceName, type AccountSecurity, type AccountSession } from './SecurityRows';

// Settings › Profile (liveworkspace/docs/specs/010-site/site.md "Settings", "Profile"): the header card, Name and Colour, Sign-in
// Methods, Where You're Signed In and Your Account for someone signed in; the guest's card and the way in for a guest.

const base = { all: {}, set: () => {} };
const ada = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  colour: '#8b5cf6',
  joined: '2026-10-23T15:13:54Z',
};

// A host as an app's address or an editor gives it: the profile read and saved over its door.
function fakeProfile(overrides: Partial<ProfileHost> = {}): ProfileHost {
  return {
    accountName: 'Ada Lovelace',
    load: vi.fn(async () => ({
      ok: true as const,
      data: { id: 'user_ada', name: 'Ada Lovelace', color: '#8b5cf6' },
    })),
    save: vi.fn(async () => ({ ok: true as const, data: null })),
    onColour: vi.fn(),
    ...overrides,
  };
}

const drawn = (row: SettingsRow | undefined) => {
  if (!row || row.kind !== 'custom') throw new Error(`not a custom row: ${row?.key}`);
  return render(<>{row.render()}</>);
};

const session = (id: string, current: boolean, userAgent: string): AccountSession => ({
  id,
  token: `token-${id}`,
  current,
  userAgent,
  createdAt: '2026-10-20T10:00:00Z',
  updatedAt: '2026-10-24T10:00:00Z',
});

function fakeSecurity(overrides: Partial<AccountSecurity> = {}): AccountSecurity {
  return {
    sessions: vi.fn(async () => [
      session(
        'mine',
        true,
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/156.0 Safari/537.36',
      ),
      session(
        'phone',
        false,
        'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile Safari/604.1',
      ),
    ]),
    revokeSession: vi.fn(async () => true),
    revokeOtherSessions: vi.fn(async () => true),
    signInMethods: vi.fn(async () => ({ google: 'available' as const, github: 'off' as const })),
    connectGoogle: vi.fn(async () => true),
    connectGitHub: vi.fn(async () => true),
    ...overrides,
  };
}

// The banner's name tag, drawn in the presence colour (the header has no colour chip).
const tagColour = () =>
  document.querySelector<HTMLElement>('[data-profile-banner] [style*="background-color"]')?.style
    .backgroundColor;
// Painted in each colour's deep shade, so white reads on it (avatarFill).
const VIOLET = 'rgb(109, 40, 217)';
const EMERALD = 'rgb(4, 120, 87)';

describe('the Profile header card', () => {
  it('shows the avatar’s initials, the name, email, when they joined and their colour, with no account or colour chip', () => {
    render(<ProfileHeaderCard identity={ada} />);
    expect(screen.getByRole('heading', { name: 'Ada Lovelace' })).toBeTruthy();
    expect(screen.getByText('ada@example.com')).toBeTruthy();
    expect(document.querySelector('[data-profile-avatar]')?.textContent).toBe('AL');
    const about = screen.getByRole('list', { name: 'About this account' });
    expect(within(about).queryByText('liveworkspace account')).toBeNull();
    expect(within(about).getByText(/^Joined /)).toBeTruthy();
    expect(within(about).queryByText(/^Colour:/)).toBeNull();
    expect(tagColour()).toBe(VIOLET);
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
  });

  it('keeps the name wide enough on a phone that the Joined chip wraps under it rather than cutting it', () => {
    render(<ProfileHeaderCard identity={ada} />);
    const block = document.querySelector('[data-profile-name]');
    // flex-1 alone is a basis of 0: the row never wrapped, and the name shrank to a few letters beside the chip.
    expect(block?.className).toMatch(/\bmin-w-40\b/);
    expect(block?.className).toMatch(/\bflex-1\b/);
  });

  it('reads the colour from the profile, not the host’s identity, and follows each save', async () => {
    // An editor's identity carries no colour: the card still shows the one the profile holds.
    const profile = fakeProfile({
      load: vi.fn(async () => ({
        ok: true as const,
        data: { id: 'user_ada', name: 'Countess Ada', color: '#10b981' },
      })),
    });
    render(<ProfileHeaderCard identity={{ name: 'Ada Lovelace' }} profile={profile} />);
    await waitFor(() => expect(tagColour()).toBe(EMERALD));
    expect(screen.getByRole('heading', { name: 'Countess Ada' })).toBeTruthy();
    const request = vi.fn(async () => ({
      ok: true as const,
      data: { profile: { id: 'user_ada', name: null, color: null } },
    }));
    await act(async () => {
      await requestProfileHost(request as never, { accountName: 'Ada Lovelace' }).save({
        color: null,
      });
    });
    expect(tagColour()).not.toBe(EMERALD);
    expect(screen.getByRole('heading', { name: 'Ada Lovelace' })).toBeTruthy();
  });

  it('keeps the identity’s colour when the profile can’t be read', async () => {
    const profile = fakeProfile({
      load: vi.fn(async () => ({ ok: false as const, error: 'offline' })),
    });
    render(<ProfileHeaderCard identity={ada} profile={profile} />);
    await waitFor(() => expect(profile.load).toHaveBeenCalled());
    expect(tagColour()).toBe(VIOLET);
  });

  it('shows a guest as a guest, with the way to sign in and what an account adds', () => {
    render(
      <ProfileHeaderCard
        guest={{ signInHref: '/sign-in', signUpHref: '/get-started', things: 'plans' }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Guest' })).toBeTruthy();
    expect(screen.getByText('Guest · This browser only')).toBeTruthy();
    expect(screen.getByText(/Keep your plans and settings on every device/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/sign-in');
    expect(screen.getByRole('link', { name: 'Create Account' }).getAttribute('href')).toBe(
      '/get-started',
    );
  });
});

// Work Tracker 1772: Cloud Sync once sat before Sign Out, so Your Account's heading showed twice, Onboarding Screen cut
// off from Sign Out and Delete Account. A heading is drawn where a row's section differs from the row above, so a
// section split by another is a heading drawn twice: none may be.
function headings(rows: readonly SettingsRow[]): string[] {
  const drawn: string[] = [];
  let last: string | undefined;
  for (const row of rows) {
    if (row.section && row.section !== last) drawn.push(row.section);
    last = row.section;
  }
  return drawn;
}

describe('the Profile’s sections, each once (Work Tracker 1772)', () => {
  const everything = {
    ...base,
    identity: ada,
    profile: fakeProfile(),
    security: fakeSecurity(),
    onSignOut: vi.fn(),
    deleteAccount: vi.fn(),
    setupHref: '/welcome',
  };
  const cloudSync = {} as Parameters<typeof accountCategories>[0]['cloudSync'];
  const profileOf = (section: Parameters<typeof accountCategories>[0]) =>
    accountCategories(section).find((c) => c.id === 'account')!.rows;

  for (const [name, section] of [
    ['with Cloud Sync (Drive offered)', { ...everything, cloudSync }],
    ['without Cloud Sync', everything],
  ] as const) {
    it(`draws no heading twice in any category, ${name}`, () => {
      for (const category of accountCategories(section)) {
        const drawn = headings(category.rows);
        expect(drawn, category.id).toEqual([...new Set(drawn)]);
      }
    });
  }

  it('keeps Your Account whole, Cloud Sync right after it and Your Devices last', () => {
    const rows = profileOf({ ...everything, cloudSync });
    expect(headings(rows)).toEqual([
      'Your Profile',
      'Sign-in Methods',
      'Your Account',
      'Cloud Sync',
      'Your Devices',
    ]);
    expect(rows.filter((r) => r.section === 'Your Account').map((r) => r.key)).toEqual([
      'setUp',
      'signOut',
      'deleteAccount',
    ]);
    expect(rows.map((r) => r.key).slice(-2)).toEqual(['googleDrive', 'sessions']);
  });

  it('puts Cloud Sync before Your Devices where there is no Your Account, and last with neither', () => {
    const noAccount = { ...base, identity: ada, profile: fakeProfile(), security: fakeSecurity() };
    expect(headings(profileOf({ ...noAccount, cloudSync }))).toEqual([
      'Your Profile',
      'Sign-in Methods',
      'Cloud Sync',
      'Your Devices',
    ]);
    expect(
      profileOf({ ...base, identity: ada, profile: fakeProfile(), cloudSync }).map((r) => r.key),
    ).toEqual(['identity', 'profile', 'timeZone', 'googleDrive']);
  });
});

describe('the Profile category', () => {
  it('on liveworkspace.app: the header, Your Profile, Sign-in Methods, Your Account, then Your Devices, in that order', () => {
    const rows = profileRows({
      ...base,
      identity: ada,
      profile: fakeProfile(),
      security: fakeSecurity(),
      onSignOut: vi.fn(),
    });
    expect(rows.map((r) => [r.key, r.section])).toEqual([
      ['identity', undefined],
      ['profile', 'Your Profile'],
      ['timeZone', 'Your Profile'],
      ['signInMethods', 'Sign-in Methods'],
      ['signOut', 'Your Account'],
      ['sessions', 'Your Devices'],
    ]);
  });

  it('with no sign-in and devices handed in: the header and Name and Colour, and nothing that leaves the panel', async () => {
    const profile = fakeProfile();
    const rows = profileRows({ ...base, identity: ada, profile });
    expect(rows.map((r) => r.key)).toEqual(['identity', 'profile', 'timeZone']);
    const { container } = drawn(rows[1]);
    expect(await screen.findByRole('textbox', { name: 'Display name' })).toBeTruthy();
    expect(screen.getByRole('radiogroup')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(11);
    expect(screen.getByRole('radio', { name: 'Violet' }).getAttribute('aria-checked')).toBe('true');
    // No How Others See You: the profile card above shows it (owner, 2026-12-12).
    expect(screen.queryByText('How others see you')).toBeNull();
    // Nothing in Name and Colour leaves the panel.
    expect(container.querySelector('a')).toBeNull();
    expect(profile.load).toHaveBeenCalledTimes(1);
  });

  it('has no Name and Colour row that links away, on any host', () => {
    for (const host of [
      { ...base, identity: ada },
      { ...base, identity: ada, renderTokens: () => null },
      { ...base, identity: ada, profile: fakeProfile() },
    ]) {
      for (const row of profileRows(host).filter((r) => r.key === 'profile')) {
        const { container, unmount } = drawn(row);
        expect(container.querySelector('a')).toBeNull();
        unmount();
      }
    }
  });

  it('is left out where the host has nothing to show, and leads the account’s categories otherwise', () => {
    expect(accountCategories(base).some((c) => c.id === 'account')).toBe(false);
    const categories = accountCategories({ ...base, identity: ada });
    expect(categories[0]).toMatchObject({ id: 'account', label: 'Profile' });
    // Nothing nests under it: each of the account's categories stands on its own, with its own tile.
    expect(categories.every((c) => c.parent === undefined)).toBe(true);
    expect(categories.map((c) => c.id)).toEqual([
      'account',
      'notifications',
      'privacy',
      'accessibility',
    ]);
  });

  it('a guest’s Profile is the guest card', () => {
    const [row] = guestProfileRows({ signInHref: '/sign-in' });
    drawn(row);
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeTruthy();
  });
});

describe('Sign-in Methods and Where You’re Signed In', () => {
  it('lists the email code, connects Google, and shows Connected once it is linked', async () => {
    const security = fakeSecurity();
    drawn(profileRows({ ...base, identity: ada, security }).find((r) => r.key === 'signInMethods'));
    expect(screen.getByText('Email Code')).toBeTruthy();
    expect(screen.getByText(/A one-time code sent to ada@example.com/)).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Connect Google' }));
    await waitFor(() => expect(security.connectGoogle).toHaveBeenCalledTimes(1));
  });

  it('shows Google as Connected, and leaves it out where the deployment has no Google', async () => {
    const connected = fakeSecurity({
      signInMethods: vi.fn(async () => ({ google: 'connected' as const, github: 'off' as const })),
    });
    const { unmount } = drawn(
      profileRows({ ...base, identity: ada, security: connected }).find(
        (r) => r.key === 'signInMethods',
      ),
    );
    expect(await screen.findByText('Connected')).toBeTruthy();
    unmount();
    const off = fakeSecurity({
      signInMethods: vi.fn(async () => ({ google: 'off' as const, github: 'off' as const })),
    });
    drawn(
      profileRows({ ...base, identity: ada, security: off }).find((r) => r.key === 'signInMethods'),
    );
    await waitFor(() => expect(off.signInMethods).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText('Google')).toBeNull());
  });

  it('lists each session, this device first, and signs out of another or all the others', async () => {
    const mine = session(
      'mine',
      true,
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/156.0',
    );
    const phone = session(
      'phone',
      false,
      'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Mobile Safari/604.1',
    );
    const pc = session('pc', false, 'Mozilla/5.0 (Windows NT 10.0) Edg/120.0');
    // The server's answer, before and after the phone is signed out.
    let live = [mine, phone, pc];
    const security = fakeSecurity({ sessions: vi.fn(async () => live) });
    drawn(profileRows({ ...base, identity: ada, security }).find((r) => r.key === 'sessions'));
    expect(await screen.findByText('Chrome on macOS')).toBeTruthy();
    expect(screen.getByText('This device')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out of Safari on iOS' }));
    await waitFor(() => expect(security.revokeSession).toHaveBeenCalledWith('token-phone'));
    live = [mine, pc];
    // Read again after the change.
    await waitFor(() => expect(security.sessions).toHaveBeenCalledTimes(2));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign Out Others' }));
    await waitFor(() => expect(security.revokeOtherSessions).toHaveBeenCalledTimes(1));
  });

  it('drops a signed-out session at once, so it cannot be signed out twice while the list is read again', async () => {
    let answer: (value: AccountSession[]) => void = () => {};
    const first = fakeSecurity();
    const initial = await first.sessions();
    const security = fakeSecurity({
      sessions: vi
        .fn<() => Promise<AccountSession[]>>()
        .mockResolvedValueOnce(initial!)
        .mockImplementation(() => new Promise((resolve) => (answer = resolve))),
    });
    drawn(profileRows({ ...base, identity: ada, security }).find((r) => r.key === 'sessions'));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out of Safari on iOS' }));
    await waitFor(() => expect(security.sessions).toHaveBeenCalledTimes(2));
    // The read after it is still on its way: the row has gone already.
    expect(screen.queryByRole('button', { name: 'Sign out of Safari on iOS' })).toBeNull();
    expect(security.revokeSession).toHaveBeenCalledTimes(1);
    await act(async () => answer(initial!.filter((s) => s.current)));
    expect(screen.getByText('This device')).toBeTruthy();
  });

  it('says so when a sign-out is refused', async () => {
    const security = fakeSecurity({ revokeSession: vi.fn(async () => false) });
    drawn(profileRows({ ...base, identity: ada, security }).find((r) => r.key === 'sessions'));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out of Safari on iOS' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('names a device from its browser and system', () => {
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0) Edg/120.0')).toBe('Edge on Windows');
    expect(deviceName('Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko Firefox/120.0')).toBe(
      'Firefox on Linux',
    );
    expect(deviceName(null)).toBe('Unknown device');
    const phone = (app: string) =>
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 ${app} Mobile/15E148 Safari/604.1`;
    expect(deviceName(phone('Version/18.0'))).toBe('Safari on iOS');
    expect(deviceName(phone('CriOS/130.0'))).toBe('Chrome on iOS');
    expect(deviceName(phone('FxiOS/130.0'))).toBe('Firefox on iOS');
    expect(deviceName(phone('Version/18.0 EdgiOS/130.0'))).toBe('Edge on iOS');
    expect(
      deviceName('Mozilla/5.0 (Linux; Android 10; K) Chrome/130.0 Mobile Safari/537.36 EdgA/130.0'),
    ).toBe('Edge on Android');
  });
});

describe('Sign Out', () => {
  it('signs out through the host, and says so when it is refused', async () => {
    const onSignOut = vi.fn(async () => false);
    drawn(
      profileRows({ ...base, identity: ada, profile: fakeProfile(), onSignOut }).find(
        (r) => r.key === 'signOut',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    await waitFor(() => expect(onSignOut).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});

// Work Tracker 1693: the first-run setup, opened again from Settings › Profile (onboarding.md "Reopening").
describe('Set Up liveworkspace', () => {
  it('starts Your Account with a link to the setup, where the host hands one', () => {
    const rows = profileRows({
      ...base,
      identity: ada,
      security: fakeSecurity(),
      onSignOut: vi.fn(),
      setupHref: 'https://liveworkspace.app/welcome?again=1',
    });
    const at = rows.findIndex((r) => r.key === 'setUp');
    expect(rows[at]?.section).toBe('Your Account');
    expect(rows[at + 1]?.key).toBe('signOut');
    drawn(rows[at]);
    // The whole row is the link, named by the row.
    const link = screen.getByRole('link', { name: 'Onboarding Screen' });
    expect(link.getAttribute('href')).toBe('https://liveworkspace.app/welcome?again=1');
  });

  it('is left out where the host hands none (an editor), or has nothing else to show', () => {
    expect(profileRows({ ...base, identity: ada }).some((r) => r.key === 'setUp')).toBe(false);
    expect(profileRows({ ...base, setupHref: '/welcome?again=1' })).toEqual([]);
  });
});

// Work Tracker 1228 and 1758: the Explorer on an app's own address, and liveworkspace.app's own Settings, open their
// host's Delete Account dialog from a Danger Zone after Your Account, as every editor's Settings has.
describe('Delete Account, where the host opens its own dialog', () => {
  it('ends Your Account with Delete Account under Sign Out, its button opening the host’s dialog', () => {
    const deleteAccount = vi.fn();
    const rows = profileRows({
      ...base,
      identity: ada,
      security: fakeSecurity(),
      onSignOut: vi.fn(),
      deleteAccount,
    });
    // Your Devices follows Your Account.
    expect(rows.slice(-3).map((r) => [r.key, r.section])).toEqual([
      ['signOut', 'Your Account'],
      ['deleteAccount', 'Your Account'],
      ['sessions', 'Your Devices'],
    ]);
    drawn(rows.at(-2));
    expect(
      screen.getByText(
        'Permanently deletes your liveworkspace account and everything you own in every liveworkspace app.',
      ),
    ).toBeTruthy();
    // Nothing is deleted from the row: it only opens the dialog, which asks for the email and the code.
    expect(deleteAccount).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('is left out where the host hands none (an editor draws its own Delete Account)', () => {
    const editor = profileRows({ ...base, identity: ada, onSignOut: vi.fn() });
    expect(editor.some((r) => r.key === 'deleteAccount' || r.section === 'Danger Zone')).toBe(
      false,
    );
  });

  it('shows neither Sign Out nor Delete Account to a host with nothing signed in', () => {
    expect(profileRows({ ...base, onSignOut: vi.fn(), deleteAccount: vi.fn() })).toEqual([]);
    expect(
      guestProfileRows({ signInHref: '/sign-in', things: 'work' }).map((r) => r.key),
    ).not.toEqual(expect.arrayContaining(['signOut', 'deleteAccount']));
  });
});

describe('Name and Colour, in place', () => {
  const editor = async (profile: ProfileHost) => {
    drawn(profileRows({ ...base, identity: ada, profile }).find((r) => r.key === 'profile'));
    return screen.findByRole('textbox', { name: 'Display name' });
  };

  it('shows a skeleton while the profile loads, and Try again when the read fails', async () => {
    let fail = true;
    const load = vi.fn(async () =>
      fail
        ? { ok: false as const, error: 'offline' }
        : { ok: true as const, data: { id: 'user_ada', name: null, color: null } },
    );
    drawn(
      profileRows({ ...base, identity: ada, profile: fakeProfile({ load }) }).find(
        (r) => r.key === 'profile',
      ),
    );
    expect(screen.getByLabelText('Loading your profile')).toBeTruthy();
    expect(await screen.findByRole('alert')).toBeTruthy();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('textbox', { name: 'Display name' })).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('saves the name once typing pauses, and on leaving the field, as one patch', async () => {
    const profile = fakeProfile();
    const field = await editor(profile);
    fireEvent.change(field, { target: { value: '  Ada L ' } });
    expect(profile.save).not.toHaveBeenCalled();
    fireEvent.blur(field);
    await waitFor(() => expect(profile.save).toHaveBeenCalledWith({ name: 'Ada L' }));
    expect(await screen.findByText('Saved')).toBeTruthy();
    // Emptied, it goes back to the sign-up name.
    fireEvent.change(field, { target: { value: '' } });
    fireEvent.blur(field);
    await waitFor(() => expect(profile.save).toHaveBeenLastCalledWith({ name: null }));
  });

  it('saves a colour at once, and Automatic as none', async () => {
    const profile = fakeProfile();
    await editor(profile);
    fireEvent.click(screen.getByRole('radio', { name: 'Sky' }));
    expect(profile.onColour).toHaveBeenCalledWith('#0ea5e9');
    await waitFor(() => expect(profile.save).toHaveBeenCalledWith({ color: '#0ea5e9' }));
    expect(screen.getByRole('radio', { name: 'Sky' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Automatic: picked from your name' }));
    await waitFor(() => expect(profile.save).toHaveBeenLastCalledWith({ color: null }));
  });

  it('puts a colour back when its write fails, and says why', async () => {
    const profile = fakeProfile({
      save: vi.fn(async () => ({ ok: false as const, error: 'invalid_color' })),
    });
    await editor(profile);
    fireEvent.click(screen.getByRole('radio', { name: 'Sky' }));
    expect(await screen.findByText(/That colour can’t be used/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Violet' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'Sky' }).getAttribute('aria-checked')).toBe('false');
    expect(profile.onColour).toHaveBeenLastCalledWith('#8b5cf6');
  });

  it('clears a refused name’s error once the stored name is typed back', async () => {
    const profile = fakeProfile({
      save: vi.fn(async () => ({ ok: false as const, error: 'invalid_name' })),
    });
    const field = await editor(profile);
    fireEvent.change(field, { target: { value: 'Ada B' } });
    fireEvent.blur(field);
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.change(field, { target: { value: 'Ada Lovelace' } });
    fireEvent.blur(field);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(profile.save).toHaveBeenCalledTimes(1);
  });

  it('puts back the colour the server took when two colour writes are refused', async () => {
    const answers: ((r: { ok: false; error: string }) => void)[] = [];
    const profile = fakeProfile({
      save: vi.fn(
        () =>
          new Promise<{ ok: false; error: string }>((resolve) => {
            answers.push(resolve);
          }),
      ),
    });
    await editor(profile);
    fireEvent.click(screen.getByRole('radio', { name: 'Sky' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Pink' }));
    await act(async () => answers[0]!({ ok: false, error: 'offline' }));
    await act(async () => answers[1]!({ ok: false, error: 'offline' }));
    // Violet, as loaded: never Sky, which the server never stored.
    expect(screen.getByRole('radio', { name: 'Violet' }).getAttribute('aria-checked')).toBe('true');
    expect(profile.onColour).toHaveBeenLastCalledWith('#8b5cf6');
  });

  it('sends the old name typed back as the panel goes while the new one is on its way', async () => {
    const saveOnLeave = vi.fn();
    const profile = fakeProfile({ saveOnLeave, save: vi.fn(() => new Promise(() => {})) as never });
    const field = (await editor(profile)) as HTMLInputElement;
    const old = field.value;
    fireEvent.change(field, { target: { value: 'Ada Byron' } });
    fireEvent.blur(field);
    fireEvent.change(field, { target: { value: old } });
    window.dispatchEvent(new Event('pagehide'));
    expect(saveOnLeave).toHaveBeenCalledWith({ name: old });
  });

  it('saves a name still waiting when the page is hidden', async () => {
    const save = vi.fn(async () => ({ ok: true }));
    const profile = fakeProfile({ save: save as never });
    const field = await editor(profile);
    fireEvent.change(field, { target: { value: 'New Name' } });
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    hidden.mockRestore();
    await waitFor(() => expect(save).toHaveBeenCalledExactlyOnceWith({ name: 'New Name' }));
  });

  it('sends a name still waiting as the panel goes', async () => {
    const saveOnLeave = vi.fn();
    const profile = fakeProfile({ saveOnLeave });
    const field = await editor(profile);
    fireEvent.change(field, { target: { value: 'Ada Byron' } });
    window.dispatchEvent(new Event('pagehide'));
    expect(saveOnLeave).toHaveBeenCalledWith({ name: 'Ada Byron' });
  });
});

describe('a host over a request', () => {
  it('reads and patches /profile, and tells the page what was saved', async () => {
    const request = vi.fn(async (_path: string, method?: string) => ({
      ok: true as const,
      data: {
        profile:
          method === 'PATCH'
            ? { id: 'user_ada', name: 'Ada', color: '#0ea5e9' }
            : { id: 'user_ada', name: 'Ada', color: null },
      },
    }));
    const heard = vi.fn();
    const stop = onProfileSaved(heard);
    const host = requestProfileHost(request as never, { accountName: 'Ada' });
    expect(await host.load()).toEqual({
      ok: true,
      data: { id: 'user_ada', name: 'Ada', color: null },
    });
    // The read carries the browser's zone, for the send window's Automatic.
    expect(request).toHaveBeenLastCalledWith(profilePathNotingZone());
    expect(profilePathNotingZone('America/New_York')).toBe('/profile?timeZone=America%2FNew_York');
    expect(profilePathNotingZone(null)).toBe('/profile');
    await host.save({ color: '#0ea5e9' });
    expect(request).toHaveBeenLastCalledWith('/profile', 'PATCH', { color: '#0ea5e9' });
    expect(heard).toHaveBeenCalledWith({
      patch: { color: '#0ea5e9' },
      name: 'Ada',
      color: '#0ea5e9',
      showPicture: true,
    });
    host.saveOnLeave?.({ name: 'Ada B' });
    expect(request).toHaveBeenLastCalledWith(
      '/profile',
      'PATCH',
      { name: 'Ada B' },
      {
        keepalive: true,
      },
    );
    // The page may stay (the dialog closed on a name still waiting), so it is told of that save too.
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(2));
    expect(heard.mock.lastCall![0]).toMatchObject({ patch: { name: 'Ada B' } });
    stop();
  });

  it('sends a name left waiting as the panel closes after the one on its way, never beside it', async () => {
    const answers: (() => void)[] = [];
    const request = vi.fn(
      () =>
        new Promise((resolve) =>
          answers.push(() => resolve({ ok: true, data: { profile: null } })),
        ),
    );
    const host = requestProfileHost(request as never, { accountName: 'Ada' });
    const shown = render(
      <ProfileEditor initial={{ id: 'user_ada', name: 'Ada', color: null }} host={host} />,
    );
    const field = screen.getByLabelText('Display name');
    fireEvent.change(field, { target: { value: 'Ada B' } });
    fireEvent.blur(field);
    fireEvent.change(field, { target: { value: 'Ada Byron' } });
    shown.unmount();
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => answers[0]!());
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(request).toHaveBeenLastCalledWith('/profile', 'PATCH', { name: 'Ada Byron' });
  });

  it('answers reads made together with one request, and reads again once that one is done', async () => {
    const request = vi.fn(async () => ({
      ok: true as const,
      data: { profile: { id: 'user_ada', name: 'Ada', color: null } },
    }));
    const host = requestProfileHost(request as never, { accountName: 'Ada' });
    const [first, second] = await Promise.all([host.load(), host.load()]);
    expect(first).toEqual(second);
    expect(request).toHaveBeenCalledTimes(1);
    await host.load();
    expect(request).toHaveBeenCalledTimes(2);
  });
});

describe('the Google picture', () => {
  const PICTURE = 'https://lh3.googleusercontent.com/a/ACg8ocAda=s96-c';
  afterEach(() => resetPictureFailures());

  it('shows it over the initials on the header card, and the initials again when it fails', () => {
    render(<ProfileHeaderCard identity={{ ...ada, picture: PICTURE }} />);
    const avatar = document.querySelector('[data-profile-avatar]') as HTMLElement;
    const img = avatar.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('https://lh3.googleusercontent.com/a/ACg8ocAda=s72-c');
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(avatar.style.width).toBe('72px');
    fireEvent.error(img);
    expect(avatar.querySelector('img')).toBeNull();
    expect(avatar.textContent).toBe('AL');
  });

  it('offers Show My Google Picture only to an account with a picture, and saves it at once', async () => {
    const save = vi.fn(async () => ({ ok: true as const, data: null }));
    const withPicture = fakeProfile({
      load: vi.fn(async () => ({
        ok: true as const,
        data: {
          id: 'user_ada',
          name: 'Ada Lovelace',
          color: '#8b5cf6',
          googlePicture: PICTURE,
          showPicture: true,
        },
      })),
      save,
    });
    const rows = profileRows({ ...base, identity: ada, profile: withPicture });
    drawn(rows.find((r) => r.key === 'profile'));
    const toggle = await screen.findByRole('switch', { name: /Show My Google Picture/ });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    // The preview shows others' view: the picture while it is on.
    fireEvent.click(toggle);
    expect(save).toHaveBeenCalledWith({ showPicture: false });
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('false'));
  });

  it('puts the switch back to what the server took when two flips are refused', async () => {
    const answers: ((r: { ok: false; error: string }) => void)[] = [];
    const profile = fakeProfile({
      load: vi.fn(async () => ({
        ok: true as const,
        data: {
          id: 'user_ada',
          name: 'Ada Lovelace',
          color: '#8b5cf6',
          googlePicture: PICTURE,
          showPicture: true,
        },
      })),
      save: vi.fn(
        () =>
          new Promise<{ ok: false; error: string }>((resolve) => {
            answers.push(resolve);
          }),
      ),
    });
    drawn(profileRows({ ...base, identity: ada, profile }).find((r) => r.key === 'profile'));
    const toggle = await screen.findByRole('switch', { name: /Show My Google Picture/ });
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    // Off, then on again (newest); both writes are refused, oldest first: on, as the server holds it.
    for (const answer of answers) await act(async () => answer({ ok: false, error: 'offline' }));
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });

  it('has no switch for an account without a picture', async () => {
    const rows = profileRows({ ...base, identity: ada, profile: fakeProfile() });
    drawn(rows.find((r) => r.key === 'profile'));
    await screen.findByRole('textbox', { name: 'Display name' });
    expect(screen.queryByRole('switch', { name: /Show My Google Picture/ })).toBeNull();
  });
});

describe("the Profile banner's scene", () => {
  it("draws each app's own work, and liveworkspace.app's desk without an app", () => {
    expect(PROFILE_SCENE_APPS).toEqual([
      'livediagram.app',
      'liveplanner.app',
      'livedocuments.app',
      'livedesign.app',
      'livehuddle.app',
      'liveknowledge.app',
      'livesites.app',
    ]);
    const drawn = new Set<string>();
    for (const app of [...PROFILE_SCENE_APPS, null]) {
      const { container, unmount } = render(
        <ProfileSceneProvider app={app}>
          <ProfileHeaderCard identity={{ name: 'Ada Quinn' }} />
        </ProfileSceneProvider>,
      );
      const scene = container.querySelector('[data-profile-scene]')!;
      expect(scene.getAttribute('data-profile-scene')).toBe(app ?? 'liveworkspace');
      drawn.add(scene.innerHTML);
      unmount();
    }
    // Eight different drawings, none repeating another app's.
    expect(drawn.size).toBe(8);
  });
});

describe('two saves of one field', () => {
  it('go one at a time, the newest last, one overtaken while waiting never sent', async () => {
    const answers: (() => void)[] = [];
    const request = vi.fn(
      (_path: string, _method: string, patch: Record<string, unknown>) =>
        new Promise((resolve) => {
          answers.push(() => resolve({ ok: true, data: { profile: { id: 'p', ...patch } } }));
        }),
    );
    const host = requestProfileHost(request as never, { accountName: 'Ada' });
    const saves = ['#111111', '#222222', '#333333'].map((color) => host.save({ color }));
    void host.save({ showPicture: false });
    expect(request.mock.calls.map((c) => c[2])).toEqual([
      { color: '#111111' },
      { showPicture: false },
    ]);
    answers[0]!();
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(3));
    expect(request.mock.calls[2]![2]).toEqual({ color: '#333333' });
    answers[2]!();
    const results = await Promise.all(saves);
    expect(results.map((r) => r.ok && r.data?.color)).toEqual(['#111111', '#333333', '#333333']);
  });
});
