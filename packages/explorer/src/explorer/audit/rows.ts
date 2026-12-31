// What a team's Audit Log row says (liveworkspace/docs/specs/004-index/team-audit-log.md "The Audit Log on a team's
// view"): who did what in one line, the detail that matters beside the kind's label, the Event filter's groups, and
// the From and To days as the read's range, the dates in words and the list's foot.

import {
  isWebhookKind,
  TEAM_AUDIT_ACCOUNT_TYPES,
  TEAM_AUDIT_EVENT_TYPES,
  type TeamAuditEvent,
  type TeamAuditEventType,
  type TeamAuditPerson,
  type WebhookKind,
} from '@liveworkspace/index-client';
import { agentForPerson } from '@liveworkspace/ui/agent-for-person';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';
import { quoted } from '../../quoted';
import { SHARE_LEVEL_WORDS } from '../../library/share-levels';

// The anonymised id a closed account's rows carry.
const ANONYMISED = 'deleted';

/** A person as a row names them: a closed account, or nobody accounts could name, says so. */
export function personWords(person: TeamAuditPerson | null): string {
  if (!person) return 'Someone';
  if (person.id === ANONYMISED) return 'Deleted account';
  return person.name?.trim() || 'Someone';
}

/** One row's line: who (bold), what they did, and the thing it was done to (bold), when there is one. */
export type AuditSentence = { who: string; action: string; target: string | null; after?: string };

export function auditSentence(event: TeamAuditEvent, teamId: string): AuditSentence {
  const who = personWords(event.actor);
  const detail = event.detail ?? {};
  // Whom a team event is about: accounts' name now, else what the event carried.
  const about =
    event.subject?.id === ANONYMISED
      ? 'Deleted account'
      : event.subject?.name?.trim() || detail.memberName?.trim() || 'a member';
  const title = event.title.trim() || 'Untitled';
  const role = detail.role === 'admin' ? 'an Admin' : 'a Member';
  switch (event.type) {
    case 'team_invite_sent':
      return detail.resent
        ? { who, action: 'sent the invitation again to', target: about }
        : { who, action: 'invited', target: about, after: `as ${role}` };
    case 'team_joined':
      return {
        who,
        action: detail.via === 'link' ? 'joined by the invite link' : 'joined the team',
        target: null,
      };
    case 'team_declined':
      return { who, action: 'declined the invitation', target: null };
    case 'team_role_changed':
      return { who, action: 'made', target: about, after: role };
    case 'team_member_removed':
      return detail.left
        ? { who, action: 'left the team', target: null }
        : { who, action: 'removed', target: about };
    case 'team_renamed':
      return { who, action: 'renamed the team to', target: title };
    case 'my_work_shared':
      return { who, action: 'shared', target: 'My Work' };
    case 'team_logo_changed':
      return {
        who,
        action: detail.removed === 'true' ? 'removed the team’s logo' : 'changed the team’s logo',
        target: null,
      };
    case 'team_ai_off_changed':
      return {
        who,
        action:
          detail.off === 'true'
            ? 'turned AI off in the team’s work'
            : 'turned AI back on in the team’s work',
        target: null,
      };
    case 'team_ai_key_changed':
      return {
        who,
        action: AI_KEY_CHANGE_WORDS[detail.change ?? ''] ?? 'changed the team’s AI key',
        target: null,
      };
    case 'organisation_changed':
      return organisationSentence(who, detail, about, title);
    case 'shared':
      return detail.public
        ? { who, action: 'published', target: title, after: 'to the Community' }
        : { who, action: 'made a share link on', target: title };
    case 'unshared':
      if (detail.public)
        return { who, action: 'removed', target: title, after: 'from the Community' };
      return { who, action: 'removed a share link from', target: title };
    case 'moved':
      return {
        who,
        action: 'moved',
        target: title,
        // Archived, or brought back into it, it never left the team (blueprints/archive.md).
        after: detail.archived
          ? 'to the Archive'
          : detail.unarchived && !detail.fromTeamId
            ? 'out of the Archive'
            : detail.fromTeamId === teamId
              ? 'out of the team'
              : 'into the team',
      };
    case 'trashed':
      return { who, action: 'moved', target: title, after: 'to the Trash' };
    case 'restored':
      return { who, action: 'restored', target: title, after: 'from the Trash' };
    case 'deleted':
      return { who, action: 'deleted', target: title, after: 'for good' };
    case 'approval_requested':
      return { who, action: 'asked for approval of', target: title };
    case 'approval_approved':
      return { who, action: 'approved', target: title };
    case 'approval_changes_requested':
      return { who, action: 'requested changes to', target: title };
    case 'approval_cancelled':
      return { who, action: 'cancelled the approval request on', target: title };
    case 'setting_changed':
      // An agent's change names the agent for its person, "Claude for Ann Lee" (Work Tracker 1657).
      return {
        who: detail.agent ? agentForPerson(detail.agent, who) : who,
        action: `changed ${detail.setting?.trim() || 'a setting'} on`,
        target: title,
      };
    case 'webhook_added':
      return { who, action: 'added the connection', target: detail.host ?? title };
    case 'webhook_removed':
      return { who, action: 'removed the connection', target: detail.host ?? title };
    // The space's Google Drive sync (005-drive/drive.md "Audit"): the row's title is the folder's name.
    case 'drive_connected':
      return {
        who,
        action: 'connected Google Drive to the folder',
        target: detail.folder ?? title,
      };
    case 'drive_disconnected':
      return { who, action: 'disconnected Google Drive from', target: detail.folder ?? title };
    case 'drive_folder_changed':
      return { who, action: 'renamed the Google Drive folder to', target: detail.folder ?? title };
    case 'drive_paused':
      return { who, action: 'paused Google Drive sync to', target: detail.folder ?? title };
    case 'drive_resumed':
      return { who, action: 'resumed Google Drive sync to', target: detail.folder ?? title };
    // It stopped because of what they did: they left, were removed, or closed their account.
    case 'drive_stopped':
      return { who, action: 'ended Google Drive sync to', target: detail.folder ?? title };
  }
}

// The kinds whose bold word is the document's own title: its name opens it (team-audit-log.md "A file's name opens
// the file"). A connection's bold word is its address, and a team's own event has no document.
const AUDIT_FILE_TYPES: ReadonlySet<TeamAuditEventType> = new Set<TeamAuditEventType>([
  'shared',
  'unshared',
  'moved',
  'trashed',
  'restored',
  'deleted',
  'approval_requested',
  'approval_approved',
  'approval_changes_requested',
  'approval_cancelled',
  'setting_changed',
]);

/** The document a row's bold name is, so it can open it; null for a row with none (an older row with no id). */
export function auditFileId(event: Pick<TeamAuditEvent, 'type' | 'itemId'>): string | null {
  return AUDIT_FILE_TYPES.has(event.type) && event.itemId ? event.itemId : null;
}

// A team AI key's change (003-accounts/ai-keys.md "Changes are deliberate"), and its provider beside the label.
const AI_KEY_CHANGE_WORDS: Readonly<Record<string, string>> = {
  set: 'added the team’s AI key',
  replaced: 'replaced the team’s AI key',
  model: 'changed the team’s AI model',
  removed: 'removed the team’s AI key',
};
const AI_PROVIDER_WORDS: Readonly<Record<string, string>> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
};

const WEBHOOK_KIND_WORDS: Readonly<Record<WebhookKind, string>> = {
  json: 'Signed JSON',
  slack: 'Slack',
  teams: 'Microsoft Teams',
};

// An organisation's change (organisations.md "The audit log"): what `detail.change` says was done.
function organisationSentence(
  who: string,
  detail: Record<string, string | null | undefined>,
  about: string,
  title: string,
): AuditSentence {
  const team = detail.targetTeamName?.trim() || 'a team';
  switch (detail.change) {
    case 'team_created':
      return { who, action: 'created the team', target: team };
    case 'team_renamed':
      return { who, action: 'renamed a team to', target: team };
    case 'team_deleted':
      return { who, action: 'deleted the team', target: team };
    case 'team_added':
      return { who, action: 'added the team', target: team };
    case 'team_moved_out':
      return { who, action: 'moved the team', target: team, after: 'to another organisation' };
    case 'admin_added':
      return { who, action: 'made', target: about, after: 'an organisation admin' };
    case 'admin_removed':
      return { who, action: 'removed', target: about, after: 'as an organisation admin' };
    case 'request_accepted':
      return detail.kind === 'add_team'
        ? { who, action: 'accepted the request to add', target: team }
        : { who, action: 'let', target: about, after: `join ${team}` };
    case 'request_refused':
      return detail.kind === 'add_team'
        ? { who, action: 'refused the request to add', target: team }
        : { who, action: 'refused', target: about, after: `joining ${team}` };
    case 'renamed':
      return { who, action: 'renamed the organisation to', target: title };
    case 'merged':
      return { who, action: 'merged in', target: detail.from?.trim() || 'an organisation' };
    case 'billing_changed':
      return { who, action: 'changed the organisation’s billing', target: null };
    case 'ai_off_changed':
      return detail.off === 'true'
        ? { who, action: 'turned AI off in its teams', target: null }
        : { who, action: 'turned AI back on in its teams', target: null };
    case 'community_off_changed':
      return {
        who,
        action:
          detail.off === 'true'
            ? 'turned Community publishing off'
            : 'turned Community publishing back on',
        target: null,
      };
    case 'logo_changed':
      return {
        who,
        action:
          detail.removed === 'true'
            ? 'removed the organisation’s logo'
            : 'changed the organisation’s logo',
        target: null,
      };
    case 'domains_changed':
      return detail.domains
        ? { who, action: 'restricted members to', target: detail.domains }
        : { who, action: 'lifted the restriction on members', target: null };
    case 'people_imported': {
      const added = Number(detail.added ?? '0') || 0;
      const teams = Number(detail.teams ?? '0') || 0;
      return {
        who,
        action: 'imported',
        target: `${added.toLocaleString()} ${added === 1 ? 'person' : 'people'}`,
        after: `into ${teams.toLocaleString()} ${teams === 1 ? 'team' : 'teams'} from a CSV`,
      };
    }
    default:
      return { who, action: 'changed the organisation', target: null };
  }
}

/** The detail that matters beside the kind's label, or null when the line says it all. */
export function auditDetail(event: TeamAuditEvent): string | null {
  const detail = event.detail ?? {};
  switch (event.type) {
    case 'shared':
      if (detail.public) return 'Community post';
      return SHARE_LEVEL_WORDS[detail.level ?? ''] ?? null;
    case 'team_renamed':
      return detail.from ? `Was ${quoted(detail.from)}` : null;
    case 'organisation_changed':
      if (detail.change === 'billing_changed') return BILLING_WORDS[detail.billing ?? ''] ?? null;
      if (detail.change === 'people_imported') return importDetail(detail);
      return (detail.change === 'renamed' || detail.change === 'team_renamed') && detail.from
        ? `Was ${quoted(detail.from)}`
        : null;
    case 'team_ai_key_changed':
      return AI_PROVIDER_WORDS[detail.provider ?? ''] ?? null;
    case 'deleted':
      return detail.reason === 'offline' ? 'Taken offline' : null;
    case 'approval_requested': {
      const count = Number(detail.approvers ?? '0') || 0;
      return count === 1 ? '1 approver' : count > 1 ? `${count} approvers` : null;
    }
    case 'approval_approved':
      return detail.complete ? 'Approved by everyone' : null;
    case 'approval_cancelled':
      return detail.replaced ? 'Asked again' : null;
    case 'setting_changed':
      return detail.to ? `To ${detail.to}${detail.from ? `, was ${detail.from}` : ''}` : null;
    case 'webhook_added':
    case 'webhook_removed':
      return isWebhookKind(detail.kind) ? WEBHOOK_KIND_WORDS[detail.kind] : null;
    case 'drive_connected':
    case 'drive_disconnected':
    case 'drive_paused':
    case 'drive_resumed':
      return 'Google Drive';
    case 'drive_stopped':
      return DRIVE_STOPPED_WORDS[detail.reason ?? ''] ?? 'Google Drive';
    case 'drive_folder_changed':
      return detail.from ? `Was ${detail.from}` : null;
    default:
      return null;
  }
}

// Why a space's Google Drive sync stopped by itself.
const DRIVE_STOPPED_WORDS: Record<string, string> = {
  left: 'The person who connected it left the space',
  closed: 'The person who connected it closed their account',
};

// What a billing change was, as the subscription service tells it (subscription.md "Organisations").
const BILLING_WORDS: Record<string, string> = {
  subscribed: 'Subscribed',
  cancelled: 'Cancelled',
  all_teams: 'Pro for all teams',
  chosen_teams: 'Pro for chosen teams',
  team_on: 'Pro turned on for a team',
  team_off: 'Pro turned off for a team',
  merged: 'Billing moved in',
};

type AuditGroup = { label: string; kinds: readonly TeamAuditEventType[] };

// What happened to the team's items: every kind but an account's and a connection's (stored as `webhook_*`).
const ITEM_KINDS: readonly TeamAuditEventType[] = TEAM_AUDIT_EVENT_TYPES.filter(
  (k) =>
    !(TEAM_AUDIT_ACCOUNT_TYPES as readonly string[]).includes(k) &&
    !k.startsWith('webhook_') &&
    !k.startsWith('drive_'),
);

/** The Event filter's groups, in the order the list offers them. The middle one is named in the host app's word for
 *  its items (`useExplorer().kind.many`: "Designs" on livedesign, "Plans" on liveplanner). */
/** The pill on an Audit Log row: what part of the team the event touched. */
type AuditPill =
  | 'Members'
  | 'Sharing'
  | 'Files'
  | 'Approvals'
  | 'Connections'
  | 'AI Key'
  | 'Settings'
  | 'Organisation';

export function auditPill(type: TeamAuditEventType): AuditPill {
  switch (type) {
    case 'organisation_changed':
      return 'Organisation';
    case 'team_ai_key_changed':
    case 'team_ai_off_changed':
      return 'AI Key';
    case 'setting_changed':
    case 'team_logo_changed':
    case 'my_work_shared':
      return 'Settings';
    case 'shared':
    case 'unshared':
      return 'Sharing';
    case 'approval_requested':
    case 'approval_approved':
    case 'approval_changes_requested':
    case 'approval_cancelled':
      return 'Approvals';
    case 'webhook_added':
    case 'webhook_removed':
    case 'drive_connected':
    case 'drive_disconnected':
    case 'drive_folder_changed':
    case 'drive_paused':
    case 'drive_resumed':
    case 'drive_stopped':
      return 'Connections';
    case 'moved':
    case 'trashed':
    case 'restored':
    case 'deleted':
      return 'Files';
    default:
      return 'Members';
  }
}

export function auditGroups(items: string): readonly AuditGroup[] {
  return [
    { label: 'People', kinds: TEAM_AUDIT_ACCOUNT_TYPES },
    { label: items, kinds: ITEM_KINDS },
    {
      label: 'Connections',
      kinds: [
        'webhook_added',
        'webhook_removed',
        'drive_connected',
        'drive_disconnected',
        'drive_folder_changed',
        'drive_paused',
        'drive_resumed',
        'drive_stopped',
      ],
    },
  ];
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

// A `YYYY-MM-DD` day's local midnight, or undefined for none (or a day that isn't one: 2026-02-31 is no day, not
// 3 March). The year is set on its own, as the constructor reads 0 to 99 as 1900 to 1999.
function midnight(day: string | undefined, plusDays = 0): number | undefined {
  const m = day ? DAY.exec(day) : null;
  if (!m) return undefined;
  const [year, month, date] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const at = new Date(2000, 0, 1);
  at.setFullYear(year, month, date);
  if (at.getFullYear() !== year || at.getMonth() !== month || at.getDate() !== date)
    return undefined;
  at.setDate(date + plusDays);
  return at.getTime();
}

/** From and To as whole days in the reader's time zone, both included: To is sent as the next day's midnight. A From
 *  after To is turned round. */
export function dayRange(from: string | undefined, to: string | undefined) {
  const [first, last] = from && to && from > to ? [to, from] : [from, to];
  return { from: midnight(first), to: midnight(last, 1) };
}

/** The dates a filter holds in words, for the line under a narrow window's Filters button ("1 Dec 2026 to 29 Dec
 *  2026", "From 1 Dec 2026", "Up to 29 Dec 2026"), in order as the read takes them; null with neither (or neither on
 *  the calendar). */
export function datesWords(from: string | undefined, to: string | undefined): string | null {
  const range = dayRange(from, to);
  const first = range.from === undefined ? null : DAY_MONTH_YEAR.format(range.from);
  // To is sent as the next day's midnight: the day itself is the one before.
  const last = range.to === undefined ? null : DAY_MONTH_YEAR.format(lastDay(range.to));
  if (first && last) return `${first} to ${last}`;
  if (first) return `From ${first}`;
  return last ? `Up to ${last}` : null;
}

function lastDay(nextMidnight: number): Date {
  const at = new Date(nextMidnight);
  at.setDate(at.getDate() - 1);
  return at;
}

/** The list's foot (team-audit-log.md "No count in the bar"): how much of the log the list shows, in words. No total
 *  is counted: while older rows remain it says how many of the newest are shown. */
export function auditFoot(shown: number, more: boolean, filtered: boolean): string {
  const n = shown.toLocaleString();
  if (more) return `Showing the newest ${n} events`;
  const which = filtered ? 'these filters match' : 'from the last year';
  return shown === 1 ? `The one event ${which}` : `All ${n} events ${which}`;
}

/** "Northwind Ops" → "northwind-ops", for the file's name; "team" when nothing is left. */
export function fileSlug(name: string): string {
  // Each run of anything else becomes one hyphen, none at either end: one pass, no backtracking.
  let slug = '';
  for (const ch of name.normalize('NFKD').toLowerCase()) {
    if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) slug += ch;
    else if (slug && !slug.endsWith('-')) slug += '-';
    if (slug.length >= 60) break;
  }
  if (slug.endsWith('-')) slug = slug.slice(0, -1);
  return slug || 'team';
}

/** An import's detail: the teams it made, the rows it skipped and whether emails went ("Created Partnerships · 5 rows
 *  skipped · No emails"). */
function importDetail(detail: Record<string, string | null | undefined>): string {
  const skipped = Number(detail.skipped ?? '0') || 0;
  return [
    detail.created ? `Created ${detail.created}` : null,
    skipped > 0 ? `${skipped.toLocaleString()} ${skipped === 1 ? 'row' : 'rows'} skipped` : null,
    detail.emails === 'true' ? 'Invitations emailed' : 'No emails',
  ]
    .filter(Boolean)
    .join(' · ');
}
