// A space's Google Drive card, its words and phases (liveworkspace/docs/specs/005-drive/drive.md "The space's card"):
// pure, so every state is tested; teams/page/TeamDriveCard.tsx draws them. The status keeps one width per phase (the card
// reserves the widest of the phase). A space on Free (drive.md "Pro") sees the `pro` phase in place of Connect, and a
// sync its space left on Free is paused, as is one an admin paused. Members get their own few words.
import type {
  DriveAdminConnectionAnswer,
  DriveMemberConnectionAnswer,
  DriveStoppedReason,
  DriveTeamConnectionAnswer,
} from '@liveworkspace/drive';
import type { DriveCallError } from '@liveworkspace/drive/client';
import { relativeSince } from '../time';

export type TeamDriveConnection = Extract<DriveAdminConnectionAnswer, { connected: true }>;
export type MemberDriveConnection = Extract<DriveMemberConnectionAnswer, { connected: true }>;

/** What the card knows: still asking, not connected (`included` false: the space is on Free; `stopped` why the last sync
 *  ended by itself), connected (kept, marked unreachable when a later read failed), unreachable with nothing known, a
 *  member's view, or no Drive in this deployment (no card). */
export type TeamDriveRow =
  | { kind: 'checking' }
  | { kind: 'not_connected'; included?: boolean; stopped?: DriveStoppedReason }
  | { kind: 'connected'; connection: TeamDriveConnection; unreachable?: boolean }
  | { kind: 'member'; connection: MemberDriveConnection | null }
  | { kind: 'unreachable' }
  | { kind: 'off' };

/** The service's answer as the card keeps it. */
export function teamDriveRowOf(answer: DriveTeamConnectionAnswer): TeamDriveRow {
  if ('view' in answer) return { kind: 'member', connection: answer.connected ? answer : null };
  if (answer.connected) return { kind: 'connected', connection: answer };
  return {
    kind: 'not_connected',
    included: answer.included,
    ...(answer.stopped ? { stopped: answer.stopped } : {}),
  };
}

/** The admin's side of a connect: on the way to Google, back from it (`?drive=`), or refused here. */
export type TeamDriveConnect = {
  connecting: boolean;
  returned: boolean;
  cancelled: boolean;
  error: string | null;
};

export type TeamDrivePhase = 'pro' | 'not-connected' | 'connected' | 'paused';
export type TeamDriveStatus = { text: string; warn: boolean };
/** `calm`: said in the card's own quiet text, nothing being wrong. */
export type TeamDriveProblem = { text: string; failed: boolean; calm?: boolean };

export const TEAM_DRIVE_INTRO =
  'Copy this space’s files and folders into one Google Drive folder. One admin connects it for everyone; nobody else needs Google.';
export const TEAM_DRIVE_CANCELLED = 'Connection cancelled. Connect whenever you’re ready.';
export const TEAM_DRIVE_OFFLINE = 'Can’t reach Google Drive. Trying again automatically.';
/** The first read failed: whether the space has a sync isn't known. */
export const TEAM_DRIVE_UNREAD = 'Couldn’t read this space’s Google Drive sync just now.';
export const TEAM_DRIVE_TAKEN = 'Another admin connected Google Drive first.';
export const TEAM_DRIVE_NOT_ADMIN = 'Only the space’s admins can set up Google Drive.';
export const TEAM_DRIVE_FAILED = 'Couldn’t do that just now. Try again in a moment.';
/** The space is on Free: what the card offers in place of Connect. */
export const TEAM_DRIVE_PRO_INTRO =
  'Copy this space’s files and folders into one Google Drive folder.';
export const TEAM_DRIVE_PLAN_PAUSED =
  'Syncing is paused because this space is on Free. The folder and files already in Google Drive stay, and syncing picks up where it left off once it has Pro.';
export const TEAM_DRIVE_ADMIN_PAUSED =
  'Syncing is paused. The folder and files already in Google Drive stay, and syncing picks up where it left off.';
export const TEAM_DRIVE_NEEDS_PRO = 'Google Drive sync comes with Pro.';

/** Why the last sync ended by itself, above the not-connected card's field. */
export const TEAM_DRIVE_STOPPED: Record<DriveStoppedReason, string> = {
  left: 'Google Drive sync stopped because the person who connected it left this space. Their copy stays in their Google Drive. Connect yours to carry on.',
  closed:
    'Google Drive sync stopped because the person who connected it closed their account. Their copy stays in their Google Drive. Connect yours to carry on.',
};

/** Whose Google Drive a space is copied to, inside a sentence. The name isolated (FSI … PDI), so a right-to-left one
 *  never turns the sentence around. */
export function whoseDrive(by: { name: string; you: boolean }): string {
  if (by.you) return 'your Google Drive';
  return by.name ? `\u2068${by.name}\u2069’s Google Drive` : 'another person’s Google Drive';
}

/** What a member's card says. */
export const memberDriveText = (connection: MemberDriveConnection): string =>
  connection.paused
    ? `Files in this space are copied to ${whoseDrive(connection.connectedBy)}. Syncing is paused for now.`
    : `Files in this space are copied to ${whoseDrive(connection.connectedBy)}.`;

/** The line the first-share warning adds while a sync is on: what is added there goes to that Drive too. */
export const sharingDriveText = (by: { name: string; you: boolean }, space: string): string =>
  `Google Drive sync is on: everything in ${space}, what they add included, is copied to ${whoseDrive(by)}.`;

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
  // An admin's own pause: nothing is wrong, so no warning glyph.
  pausedByAdmin: plain('Paused'),
  pro: plain('Pro'),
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

const isPaused = (connection: TeamDriveConnection): boolean =>
  connection.status === 'needs_reconnect' || connection.reason !== null;

export function teamDrivePhase(row: TeamDriveRow): TeamDrivePhase {
  if (row.kind === 'not_connected' && row.included === false) return 'pro';
  if (row.kind !== 'connected') return 'not-connected';
  return isPaused(row.connection) ? 'paused' : 'connected';
}

/** Whether the card offers Upgrade to Pro: the space is on Free, connected or not. */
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
  if (connection.reason === 'admin') return TEAM_DRIVE_ADMIN_PAUSED;
  const who = connection.connectedBy.you
    ? 'you'
    : `\u2068${connection.connectedBy.name || 'the admin who connected it'}\u2069`;
  if (connection.reason === 'admin_left') {
    return connection.connectedBy.you
      ? 'Syncing is paused. You’re no longer an admin of this space.'
      : `Syncing is paused. ${who} is no longer an admin of this space. Disconnect, then connect your own Google Drive to carry on.`;
  }
  return `Syncing is paused. Google Drive needs reconnecting by ${who}. Files already in Drive stay.`;
}

/** Whether Reconnect shows: only for the admin who connected it, and only for a revoked grant (never for the plan's
 *  pause, which an upgrade ends, or an admin's, which Resume does). */
export function canReconnect(connection: TeamDriveConnection): boolean {
  return (
    connection.connectedBy.you &&
    connection.status === 'needs_reconnect' &&
    connection.reason !== 'admin_left' &&
    connection.reason !== 'plan' &&
    connection.reason !== 'admin'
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
      (connect.cancelled && !connect.connecting && row.kind !== 'unreachable'
        ? { text: TEAM_DRIVE_CANCELLED, failed: false }
        : null);
    return { phase, status, problem };
  }
  const { connection, unreachable = false } = row as Extract<TeamDriveRow, { kind: 'connected' }>;
  if (phase === 'paused') {
    return {
      phase,
      status: connect.connecting
        ? STATUS.connecting
        : connection.reason === 'admin'
          ? STATUS.pausedByAdmin
          : STATUS.paused,
      problem: failed ?? {
        text: pausedText(connection),
        failed: false,
        ...(connection.reason === 'admin' ? { calm: true } : {}),
      },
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

/** How the status reads beside its words: a warning, work under way, all copied, or nothing to remark on. */
export type TeamDriveMood = 'warn' | 'live' | 'good' | 'plain';
export function teamDriveMood({ text, warn: warns }: TeamDriveStatus): TeamDriveMood {
  if (warns) return 'warn';
  if (text.endsWith('…')) return 'live';
  return text.startsWith('Last synced') ? 'good' : 'plain';
}

/** What the picture over the card says: the ground it stands on, and whether the files are on their way or held. */
export type TeamDrivePicture = { tone: 'offer' | 'quiet' | 'calm' | 'warn'; stopped: boolean };
export function teamDrivePicture(row: TeamDriveRow, unreachable: boolean): TeamDrivePicture {
  if (row.kind === 'member') return { tone: 'calm', stopped: Boolean(row.connection?.paused) };
  if (teamDriveNeedsPro(row)) return { tone: 'offer', stopped: row.kind === 'connected' };
  if (row.kind === 'unreachable' || unreachable) return { tone: 'warn', stopped: true };
  if (row.kind !== 'connected') return { tone: 'quiet', stopped: false };
  if (!isPaused(row.connection)) return { tone: 'calm', stopped: false };
  return { tone: row.connection.reason === 'admin' ? 'quiet' : 'warn', stopped: true };
}

/** What a card still asking most likely turns out to be, from what the page already knows: it stands at that height. */
export type TeamDriveExpected = 'synced' | 'pro' | 'setup';
export const teamDriveExpected = (synced: boolean, free: boolean): TeamDriveExpected =>
  synced ? 'synced' : free ? 'pro' : 'setup';

/** Whether the card reads again soon: a pass or a first copy runs, or a connect just made hasn't shown yet. */
export function teamDriveBusy(row: TeamDriveRow, connect: TeamDriveConnect): boolean {
  if (row.kind !== 'connected') return connect.returned && row.kind === 'not_connected';
  const { connection } = row;
  if (isPaused(connection)) return false;
  return connection.syncing || connection.progress !== null || connection.lastSyncedAt === null;
}

/** What the rest of the page shows of a row: whose Drive, whether it is paused and why, and the folder. Null while
 *  nothing is known, so a read in flight or failed changes nothing elsewhere. */
export function teamDriveSeen(row: TeamDriveRow): string | null {
  if (row.kind === 'not_connected') return 'none';
  if (row.kind === 'member') {
    return row.connection
      ? JSON.stringify([row.connection.connectedBy.name, row.connection.paused])
      : 'none';
  }
  if (row.kind !== 'connected') return null;
  const { connectedBy, reason, status, rootFolderName } = row.connection;
  return JSON.stringify([connectedBy.name, reason, status === 'needs_reconnect', rootFolderName]);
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
