// Every timing and size the Drive mirror runs on, in one place (liveworkspace/docs/specs/005-drive/drive.md "Cadence"). Tune here,
// never in the service.

import { cutText } from '@liveworkspace/model-core/text-cut';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
] as const;

// appProperties keys (each key plus value at most 124 bytes).
export const DRIVE_PROP_ITEM_ID = 'lwItemId';
export const DRIVE_PROP_APP = 'lwApp';
export const DRIVE_PROP_FOLDER_ID = 'lwFolderId';
export const DRIVE_PROP_ORIGIN = 'lwOrigin';
// A space's folder carries the space's id here, and every file and folder its sync writes the space's id in lwTeam, so
// each sync adopts only its own (liveworkspace/docs/specs/005-drive/drive.md "The file").
export const DRIVE_PROP_TEAM_ROOT = 'lwTeamRoot';
export const DRIVE_PROP_TEAM = 'lwTeam';
// The folder of a My Work sync made before syncs belonged to spaces (drive.md "Moving a My Work sync"): the origin, and
// its files name no space.
export const DRIVE_PROP_ROOT = 'lwRoot';

// The most a space's Drive folder name may be.
export const DRIVE_TEAM_FOLDER_NAME_MAX = 100;

// How long a consent `state` may be redeemed.
export const DRIVE_STATE_TTL_MS = 10 * MINUTE;

// A pass runs this long after the last change signal, so a burst of edits is one pass. Safe range: 5 s to 2 min.
export const DRIVE_PASS_DEBOUNCE_MS = 30 * SECOND;
// At most one content write per item per interval; renames, moves and the bin are not throttled.
export const DRIVE_ITEM_MIN_WRITE_INTERVAL_MS = 5 * MINUTE;
// The write interval's ceiling under back-off.
export const DRIVE_ITEM_MIN_WRITE_INTERVAL_MAX_MS = 30 * MINUTE;
// A pass runs at least this often, to catch a missed signal and put back what changed in Drive.
export const DRIVE_FALLBACK_CHECK_MS = 30 * MINUTE;
// The fallback check's ceiling under back-off.
export const DRIVE_FALLBACK_CHECK_MAX_MS = 6 * HOUR;
// Opening a space's Google Drive card runs a pass unless one finished this recently.
export const DRIVE_CHECK_MIN_GAP_MS = 30 * SECOND;
// Files a pass writes before it hands over to the next alarm, so a first mirror of thousands of items stays inside
// a Worker invocation's subrequest and CPU limits (each write is an export, maybe a thumbnail, and an upload).
export const DRIVE_PASS_MAX_WRITES = 40;
// How soon the next batch of a pass that stopped at DRIVE_PASS_MAX_WRITES runs.
export const DRIVE_PASS_CONTINUE_MS = 1 * SECOND;
// Passes in a row that stop short with nothing moved on (no row or file written, the page token and the root
// where they were) before the next waits the write interval instead of DRIVE_PASS_CONTINUE_MS: a pass that can't get
// past the same work within its budget would otherwise repeat it every second. Safe range: 2 to 5.
export const DRIVE_PASS_STALLS_MAX = 3;
// The most subrequests (Google, the index, the apps' doors) one pass, or one call to the object, may make. Every one
// is counted before it is sent; a pass that reaches the budget stops cleanly and continues in DRIVE_PASS_CONTINUE_MS.
// Sized against Cloudflare's per-invocation limit of 1,000 on the paid plan's default, with room for what isn't
// counted (an access-token refresh, a revoke). Safe range: 300 to 900.
export const DRIVE_PASS_SUBREQUEST_BUDGET = 800;
// Google's maximum, so a catch-up is usually one call.
export const DRIVE_CHANGES_PAGE_SIZE = 1000;
// Back-off returns to the base intervals after this long without errors.
export const DRIVE_BACKOFF_CALM_MS = HOUR;
// 2^5 already passes every ceiling.
export const DRIVE_BACKOFF_MAX_LEVEL = 5;
// Refresh the access token this long before it expires.
export const DRIVE_TOKEN_RENEW_BEFORE_MS = MINUTE;
// Google's multipart upload ceiling; larger contents go resumable.
export const DRIVE_MULTIPART_MAX_BYTES = 5 * 1024 * 1024;
// The largest Drive file Import as a copy downloads: an app's import door takes no bigger body
// (@liveworkspace/index-app IMPORT_MAX_BYTES, a Durable Object message's cap), so anything larger could never be
// imported. A bigger file is refused `file_too_large` without reading past the cap.
export const DRIVE_IMPORT_MAX_BYTES = 32 * 1024 * 1024;
// The thumbnail's long side (Google requires 220 or more), and Google's size ceiling for it.
export const DRIVE_THUMBNAIL_PX = 440;
export const DRIVE_THUMBNAIL_MAX_BYTES = 2 * 1000 * 1000;
// The longest one call to Google may take (it answers in well under a second): past it the call fails as a network
// failure would. Safe range: 3 s to 30 s.
export const GOOGLE_CALL_TIMEOUT_MS = 10 * SECOND;
// The most index pages a list reads. The mirror takes an item or folder missing from a list as gone and removes its
// Drive file, so a list that would be cut short throws instead: the pass stops and the next one tries again.
export const DRIVE_LIST_PAGES_MAX = 100;
// The most of a person's synced spaces one marks answer reads, an object each.
export const DRIVE_MARKS_SPACES_MAX = 20;
const DRIVE_ID_MAX = 200;
export const DRIVE_NAME_MAX = 1024;

const DRIVE_ID_RE = /^[A-Za-z0-9_-]+$/;

/** A Drive file id, or a liveworkspace item or folder id: the same url-safe charset. */
export function isDriveId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= DRIVE_ID_MAX &&
    DRIVE_ID_RE.test(value)
  );
}

export type DriveEnvironment = 'production' | 'staging' | 'development';

/** What a space's Drive folder is called when nothing better is known, one per environment. */
export function driveRootName(environment: DriveEnvironment): string {
  return environment === 'production' ? 'liveworkspace' : `liveworkspace (${environment})`;
}

/** A space's Drive folder as Connect first offers it: "<space> (liveworkspace)", kept within
 *  DRIVE_TEAM_FOLDER_NAME_MAX (the space's name cut, never the suffix). */
export function driveTeamFolderName(teamName: string): string {
  const suffix = ' (liveworkspace)';
  const name = teamName.trim() || 'Space';
  return `${cutText(name, DRIVE_TEAM_FOLDER_NAME_MAX - suffix.length).trim()}${suffix}`;
}

/** A space's folder name as typed, trimmed, or null when empty or longer than DRIVE_TEAM_FOLDER_NAME_MAX. */
export function readTeamFolderName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 && name.length <= DRIVE_TEAM_FOLDER_NAME_MAX ? name : null;
}

/** Where a Connect with no usable return page ends, and where a page with no space of its own points: My Work's Google
 *  Drive card on liveworkspace.app (`at` is the client's DRIVE_TEAM_AT). */
export const MY_WORK_DRIVE_PATH = '/explorer/people?at=drive';
