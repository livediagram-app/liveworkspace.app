// What the service's browser routes answer (liveworkspace/docs/specs/005-drive/drive.md "The service"), shared by the service and
// the UI (a space's Google Drive card, the site's /drive pages, the Explorer's marks).

import type { AppName, MirrorApp } from './formats';

export const DRIVE_API_PATH = '/api/drive';

/** GET /api/drive/config. Cheap: no Google call, no object woken. */
export type DriveConfigAnswer = {
  // The deployment offers Drive (a client id and secret are set).
  enabled: boolean;
  // A space they are in has a sync (any status). True too when the index couldn't say: the marks then do.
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

/** Why a space's sync stands still (liveworkspace/docs/specs/005-drive/drive.md "When it stops", "Pausing", "Pro"): the
 *  person who connected it is a member of the space now, Google refused their grant, the space is no longer on Pro
 *  (`plan`), or an admin paused it (`admin`). For the last two its status is left as it was. */
export type DriveTeamPauseReason = 'admin_left' | 'revoked' | 'plan' | 'admin';

/** Why a space's last sync ended without anyone disconnecting it: the person who connected it left (or was removed), or
 *  closed their account. */
export type DriveStoppedReason = 'left' | 'closed';

/** GET /api/drive/team-connection?team=<id>, for the space's admins: its one connection (drive.md "The space's card"). */
export type DriveAdminConnectionAnswer =
  // `included`: whether the space's tier has the sync (drive.md "Pro"); always true with Pro off. `stopped`: why the
  // last one ended, until someone connects again.
  | { connected: false; included: boolean; stopped?: DriveStoppedReason }
  | {
      connected: true;
      included: boolean;
      status: DriveStatus;
      // Set while paused: why (`status` needs_reconnect for admin_left and revoked, as it was for the others).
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

/** The same for its members: that there is one, whose Drive it copies to, and whether it is paused. */
export type DriveMemberConnectionAnswer =
  | { view: 'member'; connected: false }
  | {
      view: 'member';
      connected: true;
      paused: boolean;
      connectedBy: { name: string; you: boolean };
    };

export type DriveTeamConnectionAnswer = DriveAdminConnectionAnswer | DriveMemberConnectionAnswer;

/** POST /api/drive/state `{ returnTo }` → the signed state and the redirect URI Google must send the code to. */
export type DriveStateAnswer = { state: string; redirectUri: string; authUrl: string };

/** POST /api/drive/connect `{ code, state }`. */
export type DriveConnectAnswer =
  | { outcome: 'connected'; returnTo: string }
  // Google sent no refresh token (a consent without prompt=consent): connect again.
  | { outcome: 'no_refresh_token'; returnTo: string };

export type DriveMarkState = 'synced' | 'waiting' | 'syncing' | 'failed';

/** What the next pass will write for an item: made, its contents saved, renamed, moved, or to Drive's bin. */
export type DrivePendingChange = 'new' | 'saved' | 'renamed' | 'moved' | 'trashed';

export type DrivePendingItem = {
  id: string;
  app: MirrorApp;
  name: string;
  change: DrivePendingChange;
};

/** The most pending items the marks answer lists (`pendingTotal` counts them all). */
export const DRIVE_PENDING_LISTED_MAX = 50;

/** Each item's mark, what is pending, and the pass's timing (liveworkspace/docs/specs/005-drive/drive.md "The Explorer
 *  shows each item's sync"). */
export type DriveSpaceMarks = {
  marks: {
    id: string;
    kind: 'item' | 'folder';
    state: DriveMarkState;
    // The item's `updatedAt` its contents were last written from; null before the first write.
    uploadedAt?: number | null;
  }[];
  // A pass is running now.
  syncing: boolean;
  // When the next pass is due (the object's alarm), or null with none set.
  nextPassAt: number | null;
  lastSyncedAt: number | null;
  pending: DrivePendingItem[];
  pendingTotal: number;
};

/** One of the reader's spaces with a sync: whose Drive it copies to and whether it is paused, and, where they run it,
 *  its status and marks. */
export type DriveSpaceSync = {
  space: string;
  connectedBy: { name: string; you: boolean };
  paused: boolean;
  admin: (DriveSpaceMarks & { status: DriveStatus; reason: DriveTeamPauseReason | null }) | null;
};

/** GET /api/drive/marks: the reader's spaces with a sync, at most DRIVE_MARKS_SPACES_MAX. */
export type DriveMarksAnswer = { spaces: DriveSpaceSync[] };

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
  // No sync of the person's own reaches this file.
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
  | 'not_found'
  // Import as a copy: the file is larger than DRIVE_IMPORT_MAX_BYTES (413).
  | 'file_too_large'
  | 'google_failed'
  // Another admin's connection is already there (409); the reader doesn't run the space (403); accounts or the index
  // couldn't say who does, or what its plan is (503).
  | 'team_already_connected'
  | 'not_team_admin'
  | 'team_unavailable'
  // The space isn't on Pro (403, drive.md "Pro").
  | 'team_needs_pro'
  // Any request that threw (liveworkspace/docs/specs/002-architecture/architecture.md "When a request fails"): a
  // mirror's storage failing on its side (503 with Retry-After), or anything else (500).
  | 'storage_unavailable'
  | 'internal_error';
