// What the service's browser routes answer (liveworkspace/docs/specs/005-drive/drive.md "The service"), shared by the service and
// the UI (`@liveworkspace/settings-ui`'s Cloud Sync row, the site's /drive pages, the Explorer's marks).

import type { AppName } from './formats';
import type { DriveNotice } from './plan/types';

export const DRIVE_API_PATH = '/api/drive';

/** GET /api/drive/config. Cheap: no Google call, no object woken for someone not connected. */
export type DriveConfigAnswer = {
  // The deployment offers Drive (a client id and secret are set).
  enabled: boolean;
  // The person has a connection (any status).
  connected: boolean;
  // The OAuth client id and the consent's scopes, for /drive/connect.
  clientId: string | null;
};

export type DriveStatus =
  // Connected; nothing failing.
  | 'ok'
  // Google refused the stored grant (revoked or expired): Reconnect.
  | 'needs_reconnect'
  // The last pass failed for another reason, and the next one will try again.
  | 'error';

/** GET /api/drive/connection: Cloud Sync's row. */
export type DriveConnectionAnswer =
  // `included`: whether My Work's plan has Google Drive sync (drive.md "Pro"); always true with Pro off.
  | { connected: false; included: boolean }
  // `reason`: `plan` while it is paused because My Work is on Free. Null while the grant needs reconnecting, which is
  // the person's to do whatever the plan.
  | (DriveConnectedState & { included: boolean; reason: DrivePauseReason | null });

/** Why a person's mirror is paused with its connection kept. */
export type DrivePauseReason = 'plan';

/** A connected mirror as it stands, its plan aside. */
export type DriveConnectedState = {
  connected: true;
  status: DriveStatus;
  rootFolderName: string;
  connectedAt: number;
  lastSyncedAt: number | null;
  // A pass is running now; `progress` while a first mirror or a big catch-up writes in batches.
  syncing: boolean;
  progress: { done: number; total: number } | null;
  // Items mirrored, and those with a notice (moved in Drive into a folder liveworkspace can't see).
  items: number;
  notices: { id: string; app: AppName | null; kind: 'item' | 'folder'; name: string }[];
  // A consent by another Google account waits for Switch / Cancel until this time.
  pendingSwitchUntil: number | null;
};

/** Why a team's mirror stopped (drive.md "When the connecting admin leaves or revokes access", "Pro"): the
 *  admin who connected it no longer runs the team, Google refused their grant, or the team is no longer on Pro
 *  (`plan`: its status is left as it was, and it resumes by itself on an upgrade). */
export type DriveTeamPauseReason = 'admin_left' | 'revoked' | 'plan';

/** GET /api/drive/team-connection?team=<id>: the team's one connection, for its admins (drive.md "A team's mirror"). */
export type DriveTeamConnectionAnswer =
  // `included`: whether the team's tier has the mirror (drive.md "Pro"); always true with Pro off.
  | { connected: false; included: boolean }
  | {
      connected: true;
      included: boolean;
      status: DriveStatus;
      // Set while paused: why (`status` needs_reconnect for admin_left and revoked, as it was for plan).
      reason: DriveTeamPauseReason | null;
      // Who connected it: their name when they connected, and whether it is the reader.
      connectedBy: { id: string; name: string; you: boolean };
      rootFolderName: string;
      // The folder in Google Drive, once the first pass made or found it.
      rootFolderUrl: string | null;
      connectedAt: number;
      lastSyncedAt: number | null;
      syncing: boolean;
      progress: { done: number; total: number } | null;
      items: number;
    };

/** POST /api/drive/state `{ returnTo }` → the signed state and the redirect URI Google must send the code to. */
export type DriveStateAnswer = { state: string; redirectUri: string; authUrl: string };

/** POST /api/drive/connect `{ code, state }`. */
export type DriveConnectAnswer =
  | { outcome: 'connected'; returnTo: string }
  // Another Google account than the one connected: confirm with POST /api/drive/account-switch, or cancel.
  | { outcome: 'switch_pending'; returnTo: string; until: number }
  // Google sent no refresh token (a consent without prompt=consent): connect again.
  | { outcome: 'no_refresh_token'; returnTo: string };

export type DriveMarkState = 'synced' | 'waiting' | 'syncing' | 'failed';

/** What the next pass will write for an item: made, its contents saved, renamed, moved, or to Drive's bin. */
export type DrivePendingChange = 'new' | 'saved' | 'renamed' | 'moved' | 'trashed';

export type DrivePendingItem = {
  id: string;
  app: AppName;
  name: string;
  change: DrivePendingChange;
};

/** The most pending items the marks answer lists (`pendingTotal` counts them all). */
export const DRIVE_PENDING_LISTED_MAX = 50;

/** GET /api/drive/marks: one per item and folder of the person's own the mirror holds or will write, what is pending,
 *  and the pass's timing (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"). The
 *  fields after `marks` and `uploadedAt` are absent from an older service. */
export type DriveMarksAnswer = {
  marks: {
    id: string;
    kind: 'item' | 'folder';
    state: DriveMarkState;
    notice: DriveNotice | null;
    // The item's `updatedAt` its contents were last written from; null before the first write.
    uploadedAt?: number | null;
  }[];
  // A pass is running now.
  syncing?: boolean;
  // When the next pass is due (the object's alarm), or null with none set.
  nextPassAt?: number | null;
  lastSyncedAt?: number | null;
  pending?: DrivePendingItem[];
  pendingTotal?: number;
};

/** POST /api/drive/picker-token. */
export type DrivePickerTokenAnswer = { accessToken: string; expiresAt: number };

/** POST /api/drive/open `{ fileId }`. */
export type DriveOpenAnswer =
  | { action: 'open'; app: AppName; itemId: string; url: string }
  | {
      action: 'import';
      app: AppName;
      name: string;
      reason: 'copy' | 'shared' | 'other_environment';
    }
  | { action: 'not_ours' }
  // The person isn't connected, or the grant doesn't reach this file: connect (Allow access) and come back.
  | { action: 'allow_access' };

/** POST /api/drive/import `{ fileId }`. */
export type DriveImportAnswer = { app: AppName; itemId: string; url: string };

/** Every error a browser route answers, as `{ error }` with a 4xx/5xx status. */
export type DriveErrorCode =
  | 'drive_not_configured'
  | 'unauthorised'
  | 'not_connected'
  | 'needs_reconnect'
  | 'invalid_request'
  | 'invalid_state'
  | 'rate_limited'
  | 'not_found'
  // Import as a copy: the file is larger than DRIVE_IMPORT_MAX_BYTES (413).
  | 'file_too_large'
  | 'google_failed'
  // A team's mirror: another admin's connection is already there (409); the reader doesn't run the team (403);
  // accounts couldn't say who does (503).
  | 'team_already_connected'
  | 'not_team_admin'
  | 'team_unavailable'
  // A team's connect while the team isn't on Pro (403, drive.md "Pro").
  | 'team_needs_pro'
  // The same for My Work (403), and its plan can't be learnt now (503).
  | 'needs_pro'
  | 'plan_unavailable'
  // Any request that threw (liveworkspace/docs/specs/002-architecture/architecture.md "When a request fails"): a
  // mirror's storage failing on its side (503 with Retry-After), or anything else (500).
  | 'storage_unavailable'
  | 'internal_error';
