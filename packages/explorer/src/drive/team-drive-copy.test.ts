// A team's Google Drive card's words (liveworkspace/docs/specs/005-drive/drive.md "The space's card"): every phase's
// status and problem line, who connected it, why it paused, when it reads again, and a refusal's words.
import { describe, expect, it } from 'vitest';
import {
  canReconnect,
  connectedByText,
  memberDriveText,
  pausedText,
  sharingDriveText,
  teamDriveBusy,
  teamDriveCopy,
  teamDriveSeen,
  teamDriveError,
  teamDriveExpected,
  teamDriveMood,
  teamDriveNeedsPro,
  teamDrivePicture,
  teamDriveRowOf,
  teamDriveSince,
  teamDriveStatusOptions,
  whoseDrive,
  TEAM_DRIVE_ADMIN_PAUSED,
  TEAM_DRIVE_CANCELLED,
  TEAM_DRIVE_FAILED,
  TEAM_DRIVE_NEEDS_PRO,
  TEAM_DRIVE_NOT_ADMIN,
  TEAM_DRIVE_OFFLINE,
  TEAM_DRIVE_PLAN_PAUSED,
  TEAM_DRIVE_TAKEN,
  type TeamDriveConnection,
  type TeamDriveRow,
} from './team-drive-copy';

const NOW = 1_800_000_000_000;
const C: TeamDriveConnection = {
  connected: true,
  included: true,
  status: 'ok',
  reason: null,
  connectedBy: { id: 'u', name: 'Ann', you: false },
  rootFolderName: 'F',
  rootFolderUrl: 'https://drive.google.com/drive/folders/x',
  connectedAt: 1,
  lastSyncedAt: NOW - 5_000,
  syncing: false,
  progress: null,
  items: 1,
};
const idle = { connecting: false, returned: false, cancelled: false, error: null };
const row = (over: Partial<TeamDriveConnection> = {}, unreachable = false): TeamDriveRow => ({
  kind: 'connected',
  connection: { ...C, ...over },
  unreachable,
});
const text = (r: TeamDriveRow, connect = idle) => {
  const copy = teamDriveCopy(r, connect, NOW);
  return [copy.phase, copy.status.text, copy.problem?.text ?? null];
};

describe('teamDriveCopy', () => {
  it('words not connected, checking, connecting, offline, cancelled and a refusal', () => {
    expect(text({ kind: 'not_connected' })).toEqual(['not-connected', 'Not connected', null]);
    expect(text({ kind: 'checking' })).toEqual(['not-connected', 'Checking…', null]);
    expect(text({ kind: 'checking' }, { ...idle, returned: true })[1]).toBe('Connecting…');
    expect(text({ kind: 'not_connected' }, { ...idle, returned: true })[1]).toBe('Connecting…');
    expect(text({ kind: 'not_connected' }, { ...idle, connecting: true })[1]).toBe('Connecting…');
    // The card says so in its body, with Try Again: no line under it.
    expect(text({ kind: 'unreachable' })).toEqual(['not-connected', 'Offline', null]);
    expect(text({ kind: 'not_connected' }, { ...idle, cancelled: true })[2]).toBe(
      TEAM_DRIVE_CANCELLED,
    );
    expect(
      text({ kind: 'not_connected' }, { ...idle, cancelled: true, connecting: true })[2],
    ).toBeNull();
    const refused = teamDriveCopy({ kind: 'not_connected' }, { ...idle, error: 'No' }, NOW);
    expect(refused.problem).toEqual({ text: 'No', failed: true });
  });

  it('words a connection’s sync: just now, under a minute, later, copying, syncing, not yet, offline', () => {
    expect(text(row())).toEqual(['connected', 'Last synced just now', null]);
    expect(text(row({ lastSyncedAt: NOW - 30_000 }))[1]).toBe('Last synced < 1 min ago');
    expect(text(row({ lastSyncedAt: NOW - 120_000 }))[1]).toBe('Last synced 2 min ago');
    expect(text(row({ progress: { done: 3, total: 12 } }))[1]).toBe('Copying 3 of 12…');
    expect(text(row({ syncing: true }))[1]).toBe('Syncing…');
    expect(text(row({ lastSyncedAt: null }))[1]).toBe('Not synced yet');
    expect(text(row({ status: 'error' }))).toEqual(['connected', 'Offline', TEAM_DRIVE_OFFLINE]);
    expect(text(row({}, true))[1]).toBe('Offline');
    expect(teamDriveCopy(row(), { ...idle, error: 'E' }, NOW).problem).toEqual({
      text: 'E',
      failed: true,
    });
  });

  it('words a pause, and Connecting… while its admin reconnects', () => {
    const paused = row({ status: 'needs_reconnect', reason: 'revoked' });
    expect(text(paused)[0]).toBe('paused');
    expect(text(paused)[1]).toBe('Paused');
    expect(text(paused, { ...idle, connecting: true })[1]).toBe('Connecting…');
    expect(teamDriveCopy(paused, { ...idle, error: 'E' }, NOW).problem?.failed).toBe(true);
  });

  // Work Tracker 1973 (drive.md "Pro").
  it('offers Pro in place of Connect, and words the plan’s pause with its folder kept', () => {
    const pro: TeamDriveRow = { kind: 'not_connected', included: false };
    expect(text(pro)).toEqual(['pro', 'Pro', null]);
    expect(teamDriveNeedsPro(pro)).toBe(true);
    expect(teamDriveNeedsPro({ kind: 'not_connected', included: true })).toBe(false);
    expect(teamDriveNeedsPro({ kind: 'not_connected' })).toBe(false);
    expect(teamDriveCopy(pro, { ...idle, error: 'E' }, NOW).problem).toEqual({
      text: 'E',
      failed: true,
    });
    const plan = row({ included: false, reason: 'plan' });
    expect(text(plan)).toEqual(['paused', 'Paused', TEAM_DRIVE_PLAN_PAUSED]);
    expect(teamDriveNeedsPro(plan)).toBe(true);
    expect(teamDriveNeedsPro(row())).toBe(false);
    // Never Reconnect: an upgrade ends the pause.
    expect(
      canReconnect({ ...C, reason: 'plan', connectedBy: { id: 'u', name: 'Me', you: true } }),
    ).toBe(false);
    expect(teamDriveBusy(row({ reason: 'plan', lastSyncedAt: null }), idle)).toBe(false);
    expect(teamDriveStatusOptions('pro').map((s) => s.text)).toEqual(['Pro']);
  });
});

// drive.md "Pausing": nothing is wrong, so it is said calmly, with no warning.
describe('paused by an admin', () => {
  const paused = row({ reason: 'admin' });

  it('is the paused phase, calm, never a reconnect, and reads nothing more', () => {
    const copy = teamDriveCopy(paused, idle, NOW);
    expect(copy.phase).toBe('paused');
    expect(copy.status).toEqual({ text: 'Paused', warn: false });
    expect(copy.problem).toEqual({ text: TEAM_DRIVE_ADMIN_PAUSED, failed: false, calm: true });
    expect(teamDriveNeedsPro(paused)).toBe(false);
    expect(teamDriveBusy(row({ reason: 'admin', lastSyncedAt: null }), idle)).toBe(false);
    expect(
      canReconnect({ ...C, reason: 'admin', connectedBy: { id: 'u', name: 'Me', you: true } }),
    ).toBe(false);
  });
});

describe('the service’s answer', () => {
  it('keeps an admin’s, with why the last sync stopped', () => {
    expect(teamDriveRowOf(C)).toEqual({ kind: 'connected', connection: C });
    expect(teamDriveRowOf({ connected: false, included: true })).toEqual({
      kind: 'not_connected',
      included: true,
    });
    expect(teamDriveRowOf({ connected: false, included: true, stopped: 'left' })).toEqual({
      kind: 'not_connected',
      included: true,
      stopped: 'left',
    });
  });

  it('keeps a member’s as theirs, and none where there is no sync', () => {
    const member = {
      view: 'member',
      connected: true,
      paused: false,
      connectedBy: { name: 'Ann', you: false },
    } as const;
    expect(teamDriveRowOf(member)).toEqual({ kind: 'member', connection: member });
    expect(teamDriveRowOf({ view: 'member', connected: false })).toEqual({
      kind: 'member',
      connection: null,
    });
    expect(memberDriveText(member)).toBe(
      'Files in this space are copied to \u2068Ann\u2069’s Google Drive.',
    );
    expect(memberDriveText({ ...member, paused: true })).toMatch(/Syncing is paused for now\.$/);
  });

  it('says whose Drive, by name, yours, or nobody’s it can name', () => {
    expect(whoseDrive({ name: 'Ann', you: true })).toBe('your Google Drive');
    expect(whoseDrive({ name: '', you: false })).toBe('another person’s Google Drive');
    expect(sharingDriveText({ name: 'Me', you: true }, 'My Work')).toBe(
      'Google Drive sync is on: everything in My Work, what they add included, is copied to your Google Drive.',
    );
  });
});

describe('who and why', () => {
  it('names who connected it, isolated, or you', () => {
    expect(connectedByText(C)).toBe('Connected by \u2068Ann\u2069');
    expect(connectedByText({ ...C, connectedBy: { id: 'u', name: '', you: false } })).toBe(
      'Connected by \u2068another admin\u2069',
    );
    expect(connectedByText({ ...C, connectedBy: { id: 'u', name: 'Me', you: true } })).toBe(
      'Connected by you',
    );
  });

  it('says why it paused, and who may reconnect', () => {
    const left = { ...C, status: 'needs_reconnect' as const, reason: 'admin_left' as const };
    expect(pausedText(left)).toContain('\u2068Ann\u2069 is no longer an admin');
    expect(pausedText({ ...left, connectedBy: { id: 'u', name: 'Me', you: true } })).toBe(
      'Syncing is paused. You’re no longer an admin of this space.',
    );
    const revoked = { ...left, reason: 'revoked' as const };
    expect(pausedText(revoked)).toContain('needs reconnecting by \u2068Ann\u2069');
    expect(pausedText({ ...revoked, connectedBy: { id: 'u', name: '', you: false } })).toContain(
      '\u2068the admin who connected it\u2069',
    );
    expect(canReconnect(revoked)).toBe(false);
    expect(canReconnect({ ...revoked, connectedBy: { id: 'u', name: 'Me', you: true } })).toBe(
      true,
    );
    expect(canReconnect({ ...left, connectedBy: { id: 'u', name: 'Me', you: true } })).toBe(false);
  });
});

describe('when it reads again, and its widths', () => {
  it('reads while a connect just made hasn’t shown, or a pass or first copy runs; never while paused', () => {
    expect(teamDriveBusy({ kind: 'not_connected' }, { ...idle, returned: true })).toBe(true);
    expect(teamDriveBusy({ kind: 'not_connected' }, idle)).toBe(false);
    expect(teamDriveBusy({ kind: 'checking' }, { ...idle, returned: true })).toBe(false);
    expect(teamDriveBusy(row(), idle)).toBe(false);
    expect(teamDriveBusy(row({ syncing: true }), idle)).toBe(true);
    expect(teamDriveBusy(row({ progress: { done: 1, total: 2 } }), idle)).toBe(true);
    expect(teamDriveBusy(row({ lastSyncedAt: null }), idle)).toBe(true);
    expect(teamDriveBusy(row({ status: 'needs_reconnect', lastSyncedAt: null }), idle)).toBe(false);
  });

  it('lists every status a phase shows', () => {
    expect(teamDriveStatusOptions('not-connected').map((s) => s.text)).toContain('Checking…');
    expect(teamDriveStatusOptions('paused').map((s) => s.text)).toEqual(['Paused', 'Connecting…']);
    expect(teamDriveStatusOptions('connected').length).toBeGreaterThan(4);
    expect(teamDriveSince(NOW - 3 * 3_600_000, NOW)).toBe('3 hours ago');
  });

  it('words each refusal', () => {
    expect(teamDriveError('team_already_connected')).toBe(TEAM_DRIVE_TAKEN);
    expect(teamDriveError('not_team_admin')).toBe(TEAM_DRIVE_NOT_ADMIN);
    expect(teamDriveError('team_needs_pro')).toBe(TEAM_DRIVE_NEEDS_PRO);
    for (const e of ['offline', 'google_failed', 'team_unavailable'] as const)
      expect(teamDriveError(e)).toBe(TEAM_DRIVE_OFFLINE);
    expect(teamDriveError('failed')).toBe(TEAM_DRIVE_FAILED);
  });
});

describe('teamDriveSeen', () => {
  it('changes with what the pill shows, and is nothing while the row isn’t known', () => {
    expect(teamDriveSeen({ kind: 'checking' })).toBeNull();
    expect(teamDriveSeen({ kind: 'unreachable' })).toBeNull();
    expect(teamDriveSeen({ kind: 'off' })).toBeNull();
    expect(teamDriveSeen({ kind: 'not_connected' })).toBe('none');
    expect(teamDriveSeen(row())).not.toBe(teamDriveSeen(row({ reason: 'admin' })));
    expect(teamDriveSeen(row())).toBe(teamDriveSeen(row({ lastSyncedAt: 1, syncing: true })));
    const member = { view: 'member', connected: true, connectedBy: { name: 'Ann', you: false } };
    expect(
      teamDriveSeen({ kind: 'member', connection: { ...member, paused: false } as never }),
    ).not.toBe(teamDriveSeen({ kind: 'member', connection: { ...member, paused: true } as never }));
    expect(teamDriveSeen({ kind: 'member', connection: null })).toBe('none');
  });
});

// Work Tracker 2188: the picture over the card for each plan, connection and pause.
describe('the card’s picture', () => {
  const at = (over: Partial<TeamDriveConnection>): TeamDriveRow => ({
    kind: 'connected',
    connection: { ...C, ...over },
  });
  it.each([
    ['not set up', { kind: 'not_connected', included: true }, 'quiet', false],
    ['still asking', { kind: 'checking' }, 'quiet', false],
    ['on Free', { kind: 'not_connected', included: false }, 'offer', false],
    ['syncing', at({}), 'calm', false],
    ['back on Free', at({ reason: 'plan' }), 'offer', true],
    ['paused by an admin', at({ reason: 'admin' }), 'quiet', true],
    ['needing its connector', at({ reason: 'revoked', status: 'needs_reconnect' }), 'warn', true],
    ['its connector no longer an admin', at({ reason: 'admin_left' }), 'warn', true],
    ['not read', { kind: 'unreachable' }, 'warn', true],
  ] as [string, TeamDriveRow, string, boolean][])('%s', (_, row, tone, stopped) => {
    expect(teamDrivePicture(row, false)).toEqual({ tone, stopped });
  });

  it('warns while Google Drive can’t be reached, and shows a member a sync on or held', () => {
    expect(teamDrivePicture(at({}), true)).toEqual({ tone: 'warn', stopped: true });
    const member = (paused: boolean): TeamDriveRow => ({
      kind: 'member',
      connection: {
        view: 'member',
        connected: true,
        paused,
        connectedBy: { name: 'Ann', you: false },
      },
    });
    expect(teamDrivePicture(member(false), false)).toEqual({ tone: 'calm', stopped: false });
    expect(teamDrivePicture(member(true), false)).toEqual({ tone: 'calm', stopped: true });
  });

  it('says how each status reads beside its words', () => {
    const mood = (text: string, warn = false) => teamDriveMood({ text, warn });
    expect(mood('Syncing…')).toBe('live');
    expect(mood('Copying 3 of 12…')).toBe('live');
    expect(mood('Last synced 2 min ago')).toBe('good');
    expect(mood('Not connected')).toBe('plain');
    expect(mood('Paused', true)).toBe('warn');
  });

  it('expects what the page already knows', () => {
    expect(teamDriveExpected(true, true)).toBe('synced');
    expect(teamDriveExpected(false, true)).toBe('pro');
    expect(teamDriveExpected(false, false)).toBe('setup');
  });
});
