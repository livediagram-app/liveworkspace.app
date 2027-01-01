// The team audit log's names for its kinds (liveworkspace/docs/specs/004-index/one-explorer-contracts.md). A module of
// their own: only the lazy Activity view and the index's CSV read them, so they stay out of a page's first load.

import type { TeamAuditEventType } from './constants';

/** Each kind as the team's Activity and its CSV name it. */
export const TEAM_AUDIT_EVENT_LABELS: Record<TeamAuditEventType, string> = {
  team_invite_sent: 'Invitation Sent',
  team_joined: 'Joined',
  team_declined: 'Invitation Declined',
  team_role_changed: 'Role Changed',
  team_member_removed: 'Removed or Left',
  team_renamed: 'Team Renamed',
  team_ai_key_changed: 'AI Key Changed',
  team_ai_off_changed: 'AI Turned On or Off',
  team_logo_changed: 'Team Logo Changed',
  my_work_shared: 'My Work Shared',
  organisation_changed: 'Organisation Changed',
  shared: 'Share Link Made',
  unshared: 'Share Link Removed',
  moved: 'Moved',
  trashed: 'Moved to the Trash',
  restored: 'Restored',
  approval_requested: 'Approval Requested',
  approval_approved: 'Approved',
  approval_changes_requested: 'Changes Requested',
  approval_cancelled: 'Approval Cancelled',
  setting_changed: 'Setting Changed',
  deleted: 'Deleted for Good',
  webhook_added: 'Connection Added',
  webhook_removed: 'Connection Removed',
  drive_connected: 'Google Drive Connected',
  drive_disconnected: 'Google Drive Disconnected',
  drive_folder_changed: 'Drive Folder Renamed',
  drive_paused: 'Google Drive Paused',
  drive_resumed: 'Google Drive Resumed',
  drive_stopped: 'Google Drive Stopped',
};
