// A team's Google Drive card, its words and phases (liveworkspace/docs/specs/005-drive/drive.md "The team's card"):
// pure, so every state is tested; teams/page/TeamDriveCard.tsx draws them. The status keeps the Cloud Sync row's
// words, and one width per phase (the card reserves the widest of the phase). A team not on Pro for Teams (drive.md
// "Pro for Teams") sees the `pro` phase in place of Connect, and a mirror its team dropped off it is paused.
import type { DriveTeamConnectionAnswer } from '@liveworkspace/drive';
import type { DriveCallError } from '@liveworkspace/drive/client';
import { relativeSince } from '../time';

export type TeamDriveConnection = Extract<DriveTeamConnectionAnswer, { connected: true }>;

/** What the card knows: still asking, not connected (`included` false: the team isn't on Pro for Teams), connected
 *  (kept, marked unreachable when a later read failed), unreachable with nothing known, or no Drive in this deployment
 *  (no card). */
export type TeamDriveRow =
  | { kind: 'checking' }
  | { kind: 'not_connected'; included?: boolean }
  | { kind: 'connected'; connection: TeamDriveConnection; unreachable?: boolean }
  | { kind: 'unreachable' }
  | { kind: 'off' };

/** The admin's side of a connect: on the way to Google, back from it (`?drive=`), or refused here. */
export type TeamDriveConnect = {
  connecting: boolean;
  returned: boolean;
  cancelled: boolean;
  error: string | null;
};

export type TeamDrivePhase = 'pro' | 'not-connected' | 'connected' | 'paused';
export type TeamDriveStatus = { text: string; warn: boolean };
export type TeamDriveProblem = { text: string; failed: boolean };

export const TEAM_DRIVE_INTRO =
  'Mirror this team’s files and folders into one Google Drive folder. One admin connects it for the whole team; members don’t need Google.';
export const TEAM_DRIVE_CANCELLED = 'Connection cancelled. Connect whenever you’re ready.';
export const TEAM_DRIVE_OFFLINE = 'Can’t reach Google Drive. Trying again automatically.';
export const TEAM_DRIVE_TAKEN = 'Another admin connected Google Drive first.';
export const TEAM_DRIVE_NOT_ADMIN = 'Only the team’s admins can set up Google Drive.';
export const TEAM_DRIVE_FAILED = 'Couldn’t do that just now. Try again in a moment.';
/** The team isn't on Pro for Teams: what the card offers in place of Connect. */
export const TEAM_DRIVE_PRO_INTRO =
  'Mirror this team’s files and folders into one Google Drive folder. Google Drive sync for teams comes with Pro for Teams.';
export const TEAM_DRIVE_PLAN_PAUSED =
  'Syncing is paused because this team is no longer on Pro for Teams. The folder and files already in Google Drive stay, and syncing picks up where it left off once the team upgrades.';
export const TEAM_DRIVE_NEEDS_PRO = 'Google Drive sync for teams comes with Pro for Teams.';

const plain = (text: string): TeamDriveStatus => ({ text, warn: false });
const warn = (text: string): TeamDriveStatus => ({ text, warn: true });

const STATUS = {
  checking: plain('Checking…'),
  notConnected: plain('Not connected'),
  connecting: plain('Connecting…'),
  syncing: plain('Syncing…'),
  notSynced: plain('Not synced yet'),
  offline: warn('Offline'),
  paused: warn('Paused'),
  pro: plain('Pro for Teams'),
} as const;

const copying = (p: { done: number; total: number }) => plain(`Copying ${p.done} of ${p.total}…`);

// "just now" for the first 15 seconds, "< 1 min ago" until a minute has passed, then the usual wording.
const JUST_NOW_MS = 15_000;
const UNDER_A_MINUTE_MS = 60_000;
export const TEAM_DRIVE_SINCE_STEPS_MS = [JUST_NOW_MS, UNDER_A_MINUTE_MS] as const;

export function teamDriveSince(at: number, now: number): string {
  const ago = now - at;
  if (ago < JUST_NOW_MS) return 'just now';
  if (ago < UNDER_A_MINUTE_MS) return '< 1 min ago';
  return relativeSince(at, now);
}

export function teamDrivePhase(row: TeamDriveRow): TeamDrivePhase {
  if (row.kind === 'not_connected' && row.included === false) return 'pro';
  if (row.kind !== 'connected') return 'not-connected';
  return row.connection.status === 'needs_reconnect' || row.connection.reason === 'plan'
    ? 'paused'
    : 'connected';
}

/** Whether the card offers Upgrade Team: the team isn't on Pro for Teams, connected or not. */
export function teamDriveNeedsPro(row: TeamDriveRow): boolean {
  return (
    (row.kind === 'not_connected' && row.included === false) ||
    (row.kind === 'connected' && row.connection.reason === 'plan')
  );
}

/** Who connected it, as the card says it. The name isolated (FSI … PDI), so a right-to-left one never turns the
 *  sentence around. */
export function connectedByText(connection: TeamDriveConnection): string {
  if (connection.connectedBy.you) return 'Connected by you';
  return `Connected by \u2068${connection.connectedBy.name || 'another admin'}\u2069`;
}

/** Why it paused, and what to do. */
export function pausedText(connection: TeamDriveConnection): string {
  if (connection.reason === 'plan') return TEAM_DRIVE_PLAN_PAUSED;
  const who = connection.connectedBy.you
    ? 'you'
    : `\u2068${connection.connectedBy.name || 'the admin who connected it'}\u2069`;
  if (connection.reason === 'admin_left') {
    return connection.connectedBy.you
      ? 'Syncing is paused. You’re no longer an admin of this team.'
      : `Syncing is paused. ${who} is no longer an admin of this team. Disconnect, then connect your own Google Drive to carry on.`;
  }
  return `Syncing is paused. Google Drive needs reconnecting by ${who}. Files already in Drive stay.`;
}

/** Whether Reconnect shows: only for the admin who connected it, and only for a revoked grant (never for the plan's
 *  pause, which an upgrade ends). */
export function canReconnect(connection: TeamDriveConnection): boolean {
  return (
    connection.connectedBy.you &&
    connection.status === 'needs_reconnect' &&
    connection.reason !== 'admin_left' &&
    connection.reason !== 'plan'
  );
}

/** The card's status at the top right, and the problem line under it while something needs an admin. */
export function teamDriveCopy(
  row: TeamDriveRow,
  connect: TeamDriveConnect,
  now: number,
): { phase: TeamDrivePhase; status: TeamDriveStatus; problem: TeamDriveProblem | null } {
  const phase = teamDrivePhase(row);
  const failed =
    connect.error && !connect.connecting ? { text: connect.error, failed: true } : null;
  if (phase === 'pro') return { phase, status: STATUS.pro, problem: failed };
  if (phase === 'not-connected') {
    const status =
      connect.connecting || (connect.returned && row.kind === 'checking')
        ? STATUS.connecting
        : connect.returned && row.kind === 'not_connected'
          ? STATUS.connecting
          : row.kind === 'checking'
            ? STATUS.checking
            : row.kind === 'unreachable'
              ? STATUS.offline
              : STATUS.notConnected;
    const problem =
      failed ??
      (row.kind === 'unreachable'
        ? { text: TEAM_DRIVE_OFFLINE, failed: false }
        : connect.cancelled && !connect.connecting
          ? { text: TEAM_DRIVE_CANCELLED, failed: false }
          : null);
    return { phase, status, problem };
  }
  const { connection, unreachable = false } = row as Extract<TeamDriveRow, { kind: 'connected' }>;
  if (phase === 'paused') {
    return {
      phase,
      status: connect.connecting ? STATUS.connecting : STATUS.paused,
      problem: failed ?? { text: pausedText(connection), failed: false },
    };
  }
  const offline = unreachable || connection.status === 'error';
  const status = offline
    ? STATUS.offline
    : connection.progress
      ? copying(connection.progress)
      : connection.syncing
        ? STATUS.syncing
        : connection.lastSyncedAt === null
          ? STATUS.notSynced
          : plain(`Last synced ${teamDriveSince(connection.lastSyncedAt, now)}`);
  return {
    phase,
    status,
    problem: failed ?? (offline ? { text: TEAM_DRIVE_OFFLINE, failed: false } : null),
  };
}

/** Every status a phase can show, at their widest: the status keeps one width within a phase. */
export function teamDriveStatusOptions(phase: TeamDrivePhase): TeamDriveStatus[] {
  if (phase === 'pro') return [STATUS.pro];
  if (phase === 'not-connected')
    return [STATUS.checking, STATUS.notConnected, STATUS.connecting, STATUS.offline];
  if (phase === 'paused') return [STATUS.paused, STATUS.connecting];
  return [
    STATUS.syncing,
    STATUS.notSynced,
    STATUS.offline,
    copying({ done: 999, total: 999 }),
    plain('Last synced 59 min ago'),
    plain('Last synced yesterday'),
  ];
}

/** Whether the card reads again soon: a pass or a first copy runs, or a connect just made hasn't shown yet. */
export function teamDriveBusy(row: TeamDriveRow, connect: TeamDriveConnect): boolean {
  if (row.kind !== 'connected') return connect.returned && row.kind === 'not_connected';
  const { connection } = row;
  if (connection.status === 'needs_reconnect' || connection.reason === 'plan') return false;
  return connection.syncing || connection.progress !== null || connection.lastSyncedAt === null;
}

/** A refused call's words on the card. */
export function teamDriveError(error: DriveCallError): string {
  if (error === 'team_already_connected') return TEAM_DRIVE_TAKEN;
  if (error === 'not_team_admin') return TEAM_DRIVE_NOT_ADMIN;
  if (error === 'team_needs_pro') return TEAM_DRIVE_NEEDS_PRO;
  if (error === 'offline' || error === 'google_failed' || error === 'team_unavailable')
    return TEAM_DRIVE_OFFLINE;
  return TEAM_DRIVE_FAILED;
}
