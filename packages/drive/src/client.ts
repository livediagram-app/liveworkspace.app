// The browser's side of the Drive service (liveworkspace/docs/specs/005-drive/drive.md "The service"): one typed method per browser
// route, for Cloud Sync's row (@liveworkspace/settings-ui), the site's /drive pages and the Explorer's marks. A page
// calls its own origin's `/api/drive` (liveworkspace.app, or an app's router, which forwards it), with the
// person's account access token. Nothing here throws: every answer is a result, so a row can say what went wrong.
//
// Browser-safe and dependency-free beyond the wire shapes: it never imports the server side.

import { DRIVE_API_PATH, type DriveErrorCode } from './wire';
import type {
  DriveConfigAnswer,
  DriveConnectAnswer,
  DriveConnectionAnswer,
  DriveImportAnswer,
  DriveMarksAnswer,
  DriveOpenAnswer,
  DrivePickerTokenAnswer,
  DriveStateAnswer,
  DriveTeamConnectionAnswer,
} from './wire';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';

// `offline`: no answer at all (no network, or the page is leaving); `signed_out`: no token to send; `failed`: an
// answer that wasn't one of ours.
export type DriveCallError = DriveErrorCode | 'offline' | 'signed_out' | 'failed';

export type DriveResult<T> =
  { ok: true; data: T } | { ok: false; status: number; error: DriveCallError };

export type DriveClientOptions = {
  // The service's browser routes; this origin's `/api/drive` by default.
  baseUrl?: string;
  // The person's account access token, asked for per call (a guest's is refused by the service).
  getToken: () => string | null | Promise<string | null>;
  fetch?: typeof fetch;
};

const KNOWN_ERRORS = new Set<string>([
  'drive_not_configured',
  'unauthorised',
  'not_connected',
  'needs_reconnect',
  'invalid_request',
  'invalid_state',
  'rate_limited',
  'not_found',
  'file_too_large',
  'google_failed',
  'team_already_connected',
  'not_team_admin',
  'team_unavailable',
  'team_needs_pro',
  'needs_pro',
  'plan_unavailable',
] satisfies DriveErrorCode[]);

/** A team's Connect: which team, and the folder name the admin chose (drive.md "A team's mirror"). */
export type DriveTeamConsent = { teamId: string; folderName: string };

export function createDriveClient({
  baseUrl = DRIVE_API_PATH,
  getToken,
  fetch: doFetch,
}: DriveClientOptions) {
  const base = withoutTrailingSlashes(baseUrl);

  async function call<T>(path: string, method = 'GET', body?: unknown): Promise<DriveResult<T>> {
    let token: string | null;
    try {
      token = await getToken();
    } catch {
      token = null;
    }
    if (!token) return { ok: false, status: 401, error: 'signed_out' };
    const headers = new Headers({ accept: 'application/json', authorization: `Bearer ${token}` });
    if (body !== undefined) headers.set('content-type', 'application/json');
    let res: Response;
    try {
      // Looked up per call, so a test's stub installed later is used.
      res = await (doFetch ?? fetch)(`${base}${path}`, {
        method,
        headers,
        credentials: 'omit',
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      return { ok: false, status: 0, error: 'offline' };
    }
    if (res.status === 204) return { ok: true, data: undefined as T };
    const parsed = (await res.json().catch(() => null)) as { error?: unknown } | null;
    if (res.ok) return { ok: true, data: (parsed ?? {}) as T };
    const code =
      typeof parsed?.error === 'string' && KNOWN_ERRORS.has(parsed.error) ? parsed.error : 'failed';
    return { ok: false, status: res.status, error: code as DriveCallError };
  }

  return {
    /** Whether the deployment offers Drive, and whether the person is connected. Cheap. */
    config: () => call<DriveConfigAnswer>('/config'),
    /** Cloud Sync's row: the connection and its status. */
    connection: () => call<DriveConnectionAnswer>('/connection'),
    /** A signed consent state for a return page, and Google's consent address; for a team's mirror, with the team and
     *  its folder's name (an admin's only; `409 team_already_connected` when another admin's is there). */
    state: (returnTo: string, team?: DriveTeamConsent) =>
      call<DriveStateAnswer>('/state', 'POST', team ? { returnTo, ...team } : { returnTo }),
    /** Google's code and the state it came back with. */
    connect: (code: string, state: string) =>
      call<DriveConnectAnswer>('/connect', 'POST', { code, state }),
    /** Confirm a pending switch to another Google account. */
    confirmSwitch: () => call<unknown>('/account-switch', 'POST', {}),
    /** Cancel a pending switch: the connection stays as it was. */
    cancelSwitch: () => call<unknown>('/account-switch', 'DELETE'),
    /** Disconnect: the grant revoked, the rows forgotten, the Drive files left. */
    disconnect: () => call<unknown>('/connection', 'DELETE'),
    /** Run a pass now (Cloud Sync opened); the service skips it within 30 s of the last. */
    check: () => call<unknown>('/check', 'POST', {}),
    /** Each mirrored item's mark and notice. */
    marks: () => call<DriveMarksAnswer>('/marks'),
    pickerToken: () => call<DrivePickerTokenAnswer>('/picker-token', 'POST', {}),
    adopt: (folderId: string, itemId?: string) =>
      call<unknown>('/adopt', 'POST', itemId ? { folderId, itemId } : { folderId }),
    /** A team's one connection, for its admins. */
    teamConnection: (teamId: string) =>
      call<DriveTeamConnectionAnswer>(`/team-connection?team=${encodeURIComponent(teamId)}`),
    /** Rename the team's Drive folder. */
    renameTeamFolder: (teamId: string, folderName: string) =>
      call<DriveTeamConnectionAnswer>('/team-connection', 'PATCH', { teamId, folderName }),
    /** Disconnect the team's mirror, whoever connected it: the Drive folder and files stay. */
    disconnectTeam: (teamId: string) =>
      call<unknown>(`/team-connection?team=${encodeURIComponent(teamId)}`, 'DELETE'),
    /** A pass now for the team (its card opened); skipped within 30 s of the last. */
    checkTeam: (teamId: string) => call<DriveTeamConnectionAnswer>('/check', 'POST', { teamId }),
    /** What Drive's Open with should do with a file. */
    open: (fileId: string) => call<DriveOpenAnswer>('/open', 'POST', { fileId }),
    /** Import a copy of a file into its app. */
    importFile: (fileId: string) => call<DriveImportAnswer>('/import', 'POST', { fileId }),
  };
}

export type DriveClient = ReturnType<typeof createDriveClient>;

// ---------- Connecting ------------------------------------------------------------------------------------------

/** The page every Connect leaves for (liveworkspace/docs/specs/005-drive/drive.md "Connecting"). */
export const DRIVE_CONNECT_PATH = '/drive/connect';
/** The help article on Google Drive sync (the one help centre's, every app's and All Apps'), on whichever address
 *  links it. */
export const DRIVE_HELP_PATH = '/help/account-and-data/google-drive/';
/** The query parameter /drive/connect reads the return page from. */
export const DRIVE_RETURN_PARAM = 'return';
/** A team's Connect (drive.md "A team's mirror"): the team, and its folder's name, on /drive/connect. */
export const DRIVE_TEAM_PARAM = 'team';
export const DRIVE_FOLDER_PARAM = 'folder';

/** Set by /drive/connected on the page it returns to, once: `connected` (a consent was taken) or `cancelled` (the
 *  person cancelled at Google). Cloud Sync's row reads it and takes it away. */
export const DRIVE_OUTCOME_PARAM = 'drive';
// `failed`: a connect the service refused, sent back only to a page that says so in place (the welcome's Connect step).
export type DriveReturnOutcome = 'connected' | 'cancelled' | 'failed';

/** `href` with the outcome set on it. */
export function withDriveOutcome(href: string, outcome: DriveReturnOutcome): string {
  const url = new URL(href);
  url.searchParams.set(DRIVE_OUTCOME_PARAM, outcome);
  return url.toString();
}

/** The outcome a page was returned to with, if any. */
export function driveOutcomeOf(search: string): DriveReturnOutcome | null {
  const value = new URLSearchParams(search).get(DRIVE_OUTCOME_PARAM);
  return value === 'connected' || value === 'cancelled' || value === 'failed' ? value : null;
}

/** The Settings section Cloud Sync is, as a deep link's `section` names it (settingsSectionId("Cloud Sync")). */
export const CLOUD_SYNC_SECTION = 'Cloud Sync';
export const CLOUD_SYNC_SECTION_ID = 'cloud-sync';

/** `href` with Settings named on it, open on Cloud Sync: `?settings=<settings>&section=cloud-sync`, any earlier
 *  pair replaced, the fragment kept. */
export function withCloudSyncOpen(href: string, settings: string): string {
  const url = new URL(href);
  url.searchParams.delete('settings');
  url.searchParams.delete('section');
  url.searchParams.set('settings', settings);
  url.searchParams.set('section', CLOUD_SYNC_SECTION_ID);
  return url.toString();
}

/** Where Connect goes: liveworkspace's /drive/connect, carrying the page to come back to, and for a team's mirror the
 *  team and the folder's name. */
export function driveConnectUrl(
  workspaceOrigin: string,
  returnTo: string,
  team?: DriveTeamConsent,
): string {
  const origin = withoutTrailingSlashes(workspaceOrigin);
  const base = `${origin}${DRIVE_CONNECT_PATH}?${DRIVE_RETURN_PARAM}=${encodeURIComponent(returnTo)}`;
  if (!team) return base;
  return `${base}&${DRIVE_TEAM_PARAM}=${encodeURIComponent(team.teamId)}&${DRIVE_FOLDER_PARAM}=${encodeURIComponent(team.folderName)}`;
}

/** Where a team's Connect comes back to: the team's page on People with its Google Drive card named (`at=drive`),
 *  any earlier outcome taken away. */
export const DRIVE_TEAM_AT = 'drive';
export function teamDriveReturn(href: string): string {
  const url = new URL(href);
  url.searchParams.delete(DRIVE_OUTCOME_PARAM);
  url.searchParams.set('tab', 'people');
  url.searchParams.set('at', DRIVE_TEAM_AT);
  return url.toString();
}

/** Whether a return page is a team's Google Drive card (teamDriveReturn). */
export function isTeamDriveReturn(href: string): boolean {
  try {
    const url = new URL(href);
    return url.searchParams.get('tab') === 'people' && url.searchParams.get('at') === DRIVE_TEAM_AT;
  } catch {
    return false;
  }
}

/** The team a /drive/connect address names, or null for a person's own Connect (or a team without a folder name). */
export function driveTeamConsentOf(search: string): DriveTeamConsent | null {
  const query = new URLSearchParams(search);
  const teamId = query.get(DRIVE_TEAM_PARAM)?.trim() ?? '';
  const folderName = query.get(DRIVE_FOLDER_PARAM)?.trim() ?? '';
  return teamId && folderName ? { teamId, folderName } : null;
}

// ---------- Open with -------------------------------------------------------------------------------------------

/** Drive's `state` on the Open URL: `{"ids":["<file id>"],"action":"open","userId":"…","resourceKeys":{…}}`. */
export type DriveOpenState = { fileId: string; userId: string | null };

const FILE_ID = /^[A-Za-z0-9_-]{1,200}$/;

/** The file Drive asks to open, or null for a `state` that isn't one (missing, not JSON, another action, no id). */
export function parseDriveOpenState(search: string): DriveOpenState | null {
  const raw = new URLSearchParams(search).get('state');
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const { ids, action, userId } = value as { ids?: unknown; action?: unknown; userId?: unknown };
  if (action !== 'open' || !Array.isArray(ids)) return null;
  const fileId = (ids as unknown[])[0];
  if (typeof fileId !== 'string' || !FILE_ID.test(fileId)) return null;
  return { fileId, userId: typeof userId === 'string' ? userId : null };
}
