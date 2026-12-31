// What a team's Audit Log row says (team-audit-log.md "The Audit Log on a team's page"): every kind's line and
// detail, closed and unnamed people, the Event filter's groups, the From and To range, and the file's name.
import { describe, expect, it } from 'vitest';
import {
  TEAM_AUDIT_EVENT_TYPES,
  type App,
  type TeamAuditEvent,
  type TeamAuditEventType,
} from '@liveworkspace/index-client';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';
import {
  auditDetail,
  auditFileId,
  auditGroups,
  auditFoot,
  auditPill,
  auditSentence,
  datesWords,
  dayRange,
  fileSlug,
  personWords,
  type AuditSentence,
} from './rows';
import { kindWords } from '../../words';
import { quoted } from '../../quoted';

const ev = (type: TeamAuditEventType, over: Partial<TeamAuditEvent> = {}): TeamAuditEvent => ({
  id: 'e1',
  type,
  app: 'livediagram',
  actor: { id: 'user_ann', name: 'Ann Lee' },
  subject: { id: 'user_bo', name: 'Bo Chen' },
  itemId: 'i1',
  title: 'Roadmap',
  detail: null,
  occurredAt: 0,
  ...over,
});

const line = (s: AuditSentence) => [s.who, s.action, s.target, s.after].filter(Boolean).join(' ');
const says = (type: TeamAuditEventType, over: Partial<TeamAuditEvent> = {}) =>
  line(auditSentence(ev(type, over), 't1'));

describe('auditSentence', () => {
  it("words an organisation's every change", () => {
    const org = (change: string, more: Record<string, string> = {}) =>
      says('organisation_changed', { detail: { change, targetTeamName: 'Engineering', ...more } });
    expect(org('team_created')).toBe('Ann Lee created the team Engineering');
    expect(org('team_renamed')).toBe('Ann Lee renamed a team to Engineering');
    expect(org('team_deleted')).toBe('Ann Lee deleted the team Engineering');
    expect(org('team_added')).toBe('Ann Lee added the team Engineering');
    expect(org('team_moved_out')).toBe(
      'Ann Lee moved the team Engineering to another organisation',
    );
    expect(org('admin_added')).toBe('Ann Lee made Bo Chen an organisation admin');
    expect(org('admin_removed')).toBe('Ann Lee removed Bo Chen as an organisation admin');
    expect(org('community_off_changed', { off: 'true' })).toBe(
      'Ann Lee turned Community publishing off',
    );
    expect(org('community_off_changed', { off: 'false' })).toBe(
      'Ann Lee turned Community publishing back on',
    );
    expect(org('request_accepted', { kind: 'join_team' })).toBe(
      'Ann Lee let Bo Chen join Engineering',
    );
    expect(org('request_accepted', { kind: 'add_team' })).toBe(
      'Ann Lee accepted the request to add Engineering',
    );
    expect(org('request_refused', { kind: 'join_team' })).toBe(
      'Ann Lee refused Bo Chen joining Engineering',
    );
    expect(org('renamed')).toBe('Ann Lee renamed the organisation to Roadmap');
    expect(org('merged', { from: 'Acme' })).toBe('Ann Lee merged in Acme');
    expect(org('billing_changed')).toBe('Ann Lee changed the organisation’s billing');
    expect(org('something_new')).toBe('Ann Lee changed the organisation');
    expect(org('people_imported', { added: '41', teams: '5' })).toBe(
      'Ann Lee imported 41 people into 5 teams from a CSV',
    );
    expect(org('people_imported', { added: '1', teams: '1' })).toBe(
      'Ann Lee imported 1 person into 1 team from a CSV',
    );
    expect(
      auditDetail(
        ev('organisation_changed', {
          detail: {
            change: 'people_imported',
            created: 'Partnerships',
            skipped: '5',
            emails: 'false',
          },
        }),
      ),
    ).toBe('Created Partnerships · 5 rows skipped · No emails');
    expect(
      auditDetail(
        ev('organisation_changed', {
          detail: { change: 'people_imported', skipped: '1', emails: 'true' },
        }),
      ),
    ).toBe('1 row skipped · Invitations emailed');
    expect(auditDetail(ev('organisation_changed', { detail: { change: 'people_imported' } }))).toBe(
      'No emails',
    );
    expect(
      auditDetail(
        ev('organisation_changed', { detail: { change: 'billing_changed', billing: 'all_teams' } }),
      ),
    ).toBe('Pro for all teams');
    expect(
      auditDetail(ev('organisation_changed', { detail: { change: 'renamed', from: 'Northwind' } })),
    ).toBe(`Was ${quoted('Northwind')}`);
  });

  it('words every kind', () => {
    expect(says('team_invite_sent', { detail: { role: 'admin' } })).toBe(
      'Ann Lee invited Bo Chen as an Admin',
    );
    expect(says('team_invite_sent', { subject: null, detail: { memberName: 'kai@x.test' } })).toBe(
      'Ann Lee invited kai@x.test as a Member',
    );
    expect(says('team_joined')).toBe('Ann Lee joined the team');
    expect(says('team_joined', { detail: { via: 'link' } })).toBe(
      'Ann Lee joined by the invite link',
    );
    expect(says('team_declined')).toBe('Ann Lee declined the invitation');
    expect(says('team_role_changed', { detail: { role: 'admin' } })).toBe(
      'Ann Lee made Bo Chen an Admin',
    );
    expect(says('team_member_removed')).toBe('Ann Lee removed Bo Chen');
    expect(says('team_member_removed', { detail: { left: '1' } })).toBe('Ann Lee left the team');
    expect(says('team_renamed', { title: 'Design Ops' })).toBe(
      'Ann Lee renamed the team to Design Ops',
    );
    expect(says('team_ai_key_changed', { detail: { change: 'set' } })).toBe(
      'Ann Lee added the team’s AI key',
    );
    expect(says('team_ai_key_changed', { detail: { change: 'replaced' } })).toBe(
      'Ann Lee replaced the team’s AI key',
    );
    expect(says('team_ai_key_changed', { detail: { change: 'model' } })).toBe(
      'Ann Lee changed the team’s AI model',
    );
    expect(says('team_ai_key_changed', { detail: { change: 'removed' } })).toBe(
      'Ann Lee removed the team’s AI key',
    );
    expect(says('team_ai_key_changed')).toBe('Ann Lee changed the team’s AI key');
    expect(says('shared')).toBe('Ann Lee made a share link on Roadmap');
    expect(says('shared', { detail: { public: 'true' } })).toBe(
      'Ann Lee published Roadmap to the Community',
    );
    expect(says('unshared')).toBe('Ann Lee removed a share link from Roadmap');
    expect(says('unshared', { detail: { public: 'true' } })).toBe(
      'Ann Lee removed Roadmap from the Community',
    );
    expect(says('moved', { detail: { fromTeamId: 't1', teamId: null } })).toBe(
      'Ann Lee moved Roadmap out of the team',
    );
    expect(says('moved', { detail: { fromTeamId: null, teamId: 't1' } })).toBe(
      'Ann Lee moved Roadmap into the team',
    );
    expect(says('trashed')).toBe('Ann Lee moved Roadmap to the Trash');
    expect(says('restored')).toBe('Ann Lee restored Roadmap from the Trash');
    expect(says('deleted')).toBe('Ann Lee deleted Roadmap for good');
    expect(says('webhook_added', { detail: { host: 'hooks.slack.com' } })).toBe(
      'Ann Lee added the connection hooks.slack.com',
    );
    expect(says('webhook_removed', { title: 'Alerts' })).toBe(
      'Ann Lee removed the connection Alerts',
    );
    // A space's Google Drive sync (drive.md "Audit"): the folder's name, from the detail or the title.
    const folder = {
      title: 'Design (liveworkspace)',
      detail: { folder: 'Design (liveworkspace)' },
    };
    expect(says('drive_connected', folder)).toMatch(
      /^Ann Lee connected Google Drive .*Design \(liveworkspace\)/,
    );
    expect(says('drive_disconnected', folder)).toMatch(
      /^Ann Lee disconnected Google Drive .*Design \(liveworkspace\)/,
    );
    expect(
      says('drive_folder_changed', { title: 'New', detail: { folder: 'New', from: 'Old' } }),
    ).toMatch(/^Ann Lee renamed the Google Drive folder to .*New/);
    expect(says('drive_paused', folder)).toMatch(/^Ann Lee paused Google Drive sync to .*Design/);
    expect(says('drive_resumed', folder)).toMatch(/^Ann Lee resumed Google Drive sync to .*Design/);
    expect(says('drive_stopped', folder)).toMatch(/^Ann Lee ended Google Drive sync to .*Design/);
    expect(says('drive_connected', { title: 'Only title', detail: null })).toContain('Only title');
  });

  it('has a line for every kind the log keeps', () => {
    for (const type of TEAM_AUDIT_EVENT_TYPES) expect(says(type)).toMatch(/^Ann Lee \S/);
  });

  it('names closed accounts and people nobody could name', () => {
    expect(says('shared', { actor: { id: 'deleted', name: null }, title: '  ' })).toBe(
      'Deleted account made a share link on Untitled',
    );
    expect(says('team_member_removed', { subject: { id: 'deleted', name: null } })).toBe(
      'Ann Lee removed Deleted account',
    );
    expect(says('team_member_removed', { subject: { id: 'user_x', name: null } })).toBe(
      'Ann Lee removed a member',
    );
    expect(personWords(null)).toBe('Someone');
    expect(personWords({ id: 'user_x', name: ' ' })).toBe('Someone');
  });
});

describe('auditDetail', () => {
  it('says what matters beside the label', () => {
    expect(auditDetail(ev('shared', { detail: { level: 'view' } }))).toBe(
      'Anyone with the link can view',
    );
    expect(auditDetail(ev('shared', { detail: { level: 'other' } }))).toBeNull();
    expect(auditDetail(ev('shared', { detail: { public: 'true' } }))).toBe('Community post');
    expect(auditDetail(ev('team_renamed', { detail: { from: 'Old' } }))).toBe('Was “⁨Old⁩”');
    expect(auditDetail(ev('team_renamed'))).toBeNull();
    expect(auditDetail(ev('team_ai_key_changed', { detail: { provider: 'openai' } }))).toBe(
      'OpenAI',
    );
    expect(auditDetail(ev('team_ai_key_changed'))).toBeNull();
    expect(auditDetail(ev('deleted', { detail: { reason: 'offline' } }))).toBe('Taken offline');
    expect(auditDetail(ev('deleted'))).toBeNull();
    expect(auditDetail(ev('webhook_added', { detail: { kind: 'teams' } }))).toBe('Microsoft Teams');
    expect(auditDetail(ev('webhook_removed', { detail: { kind: 'json' } }))).toBe('Signed JSON');
    expect(auditDetail(ev('webhook_removed', { detail: { kind: 'odd' } }))).toBeNull();
    expect(auditDetail(ev('trashed'))).toBeNull();
    expect(auditDetail(ev('drive_connected'))).toBe('Google Drive');
    expect(auditDetail(ev('drive_paused'))).toBe('Google Drive');
    expect(auditDetail(ev('drive_stopped', { detail: { reason: 'left' } }))).toBe(
      'The person who connected it left the space',
    );
    expect(auditDetail(ev('drive_stopped', { detail: { reason: 'closed' } }))).toBe(
      'The person who connected it closed their account',
    );
    expect(auditDetail(ev('drive_stopped'))).toBe('Google Drive');
    expect(auditDetail(ev('drive_folder_changed', { detail: { from: 'Old' } }))).toContain('Old');
  });
});

describe('auditGroups', () => {
  it('offers every kind once, and never a token’s', () => {
    const kinds = auditGroups('Designs').flatMap((g) => g.kinds);
    expect([...kinds].sort()).toEqual([...TEAM_AUDIT_EVENT_TYPES].sort());
  });

  it('names the items group in each app’s word for its items', () => {
    const labels = (app: App) => auditGroups(kindWords(app).many).map((g) => g.label);
    expect(labels('livedesign')).toEqual(['People', 'Designs', 'Connections']);
    expect(labels('livediagram')).toEqual(['People', 'Canvases', 'Connections']);
    expect(labels('liveplanner')).toEqual(['People', 'Plans', 'Connections']);
    expect(labels('livedocuments')).toEqual(['People', 'Documents', 'Connections']);
    expect(labels('livehuddle')).toEqual(['People', 'Spaces', 'Connections']);
  });
});

describe('dayRange', () => {
  it('takes whole local days, both included, and turns a backwards range round', () => {
    expect(dayRange(undefined, undefined)).toEqual({ from: undefined, to: undefined });
    expect(dayRange('2026-11-02', undefined)).toEqual({
      from: new Date(2026, 10, 2).getTime(),
      to: undefined,
    });
    expect(dayRange(undefined, '2026-11-30')).toEqual({
      from: undefined,
      to: new Date(2026, 11, 1).getTime(),
    });
    expect(dayRange('2026-11-09', '2026-11-03')).toEqual({
      from: new Date(2026, 10, 3).getTime(),
      to: new Date(2026, 10, 10).getTime(),
    });
    expect(dayRange('nope', undefined)).toEqual({ from: undefined, to: undefined });
  });

  it('bounds nothing with a day that is not on the calendar, rather than rolling it into the next month', () => {
    expect(dayRange('2026-02-31', '2026-13-01')).toEqual({ from: undefined, to: undefined });
    expect(dayRange('2026-00-10', '2026-04-00')).toEqual({ from: undefined, to: undefined });
    expect(dayRange('2028-02-29', '2026-02-29')).toEqual({
      from: undefined,
      to: new Date(2028, 2, 1).getTime(),
    });
    const early = new Date(2000, 0, 1);
    early.setFullYear(50, 0, 1);
    expect(dayRange('0050-01-01', undefined).from).toBe(early.getTime());
  });
});

describe('fileSlug', () => {
  it('makes a file name of any team name in one pass', () => {
    expect(fileSlug('Northwind Ops')).toBe('northwind-ops');
    expect(fileSlug('  Café / R&D!  ')).toBe('cafe-r-d');
    expect(fileSlug('🚀')).toBe('team');
    expect(fileSlug('a'.repeat(100))).toHaveLength(60);
    const long = `${'- '.repeat(50_000)}x`;
    expect(cpuMsOf(() => fileSlug(long))).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('auditPill', () => {
  it('puts every kind under one of the seven pills', () => {
    const pills = new Set(TEAM_AUDIT_EVENT_TYPES.map(auditPill));
    expect([...pills].sort()).toEqual(
      [
        'AI Key',
        'Approvals',
        'Connections',
        'Files',
        'Members',
        'Organisation',
        'Settings',
        'Sharing',
      ].sort(),
    );
    expect(auditPill('setting_changed')).toBe('Settings');
    expect(auditPill('organisation_changed')).toBe('Organisation');
    expect(auditPill('team_joined')).toBe('Members');
    expect(auditPill('unshared')).toBe('Sharing');
    expect(auditPill('deleted')).toBe('Files');
    expect(auditPill('approval_cancelled')).toBe('Approvals');
    expect(auditPill('webhook_removed')).toBe('Connections');
    expect(auditPill('team_ai_key_changed')).toBe('AI Key');
  });
});

describe('a setting changed (Work Tracker 1657)', () => {
  const changed = { setting: 'AI Editing', to: 'Edit Any Page', from: 'Suggest Edits Only' };

  it('names the setting and the document, and an agent for its person', () => {
    expect(says('setting_changed', { detail: changed })).toBe(
      'Ann Lee changed AI Editing on Roadmap',
    );
    expect(says('setting_changed', { detail: { ...changed, agent: 'Claude', via: 'mcp' } })).toBe(
      'Claude for Ann Lee changed AI Editing on Roadmap',
    );
    expect(says('setting_changed', { detail: {} })).toBe('Ann Lee changed a setting on Roadmap');
  });

  it('says what it went to and from beside the label', () => {
    expect(auditDetail(ev('setting_changed', { detail: changed }))).toBe(
      'To Edit Any Page, was Suggest Edits Only',
    );
    expect(auditDetail(ev('setting_changed', { detail: { to: 'Edit Any Page' } }))).toBe(
      'To Edit Any Page',
    );
    expect(auditDetail(ev('setting_changed', { detail: {} }))).toBeNull();
  });
});

describe('a resent invitation', () => {
  it('says it was sent again, without the role', () => {
    expect(says('team_invite_sent', { detail: { resent: '1', role: 'member' } })).toBe(
      'Ann Lee sent the invitation again to Bo Chen',
    );
    expect(says('team_invite_sent', { detail: { role: 'admin' } })).toBe(
      'Ann Lee invited Bo Chen as an Admin',
    );
  });
});

describe('auditFileId', () => {
  it('names the document of every kind whose bold word is its title, and none else', () => {
    const files = TEAM_AUDIT_EVENT_TYPES.filter((type) => auditFileId({ type, itemId: 'i1' }));
    expect([...files].sort()).toEqual(
      [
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
      ].sort(),
    );
    // Each of them says the document's title as its bold word.
    for (const type of files)
      expect(auditSentence(ev(type, { title: 'Roadmap' }), 't1').target).toBe('Roadmap');
  });

  it('names none for an older row with no id', () => {
    expect(auditFileId({ type: 'shared', itemId: null })).toBeNull();
    expect(auditFileId({ type: 'webhook_added', itemId: 'i1' })).toBeNull();
  });
});

describe('auditFoot', () => {
  it('says how much the list shows in words, with no total counted', () => {
    expect(auditFoot(50, true, false)).toBe('Showing the newest 50 events');
    expect(auditFoot(1500, true, true)).toBe(
      `Showing the newest ${(1500).toLocaleString()} events`,
    );
    expect(auditFoot(24, false, true)).toBe('All 24 events these filters match');
    expect(auditFoot(24, false, false)).toBe('All 24 events from the last year');
    expect(auditFoot(1, false, true)).toBe('The one event these filters match');
    expect(auditFoot(1, false, false)).toBe('The one event from the last year');
  });
});

describe('datesWords', () => {
  const day = (m: number, d: number) => DAY_MONTH_YEAR.format(new Date(2026, m, d));
  it('words the dates in order, either end alone, and none', () => {
    expect(datesWords('2026-12-01', '2026-12-29')).toBe(`${day(11, 1)} to ${day(11, 29)}`);
    // Turned round, as the read takes them.
    expect(datesWords('2026-12-29', '2026-12-01')).toBe(`${day(11, 1)} to ${day(11, 29)}`);
    expect(datesWords('2026-12-01', undefined)).toBe(`From ${day(11, 1)}`);
    // To is the day itself, though the read sends the next midnight; the last of a month stays in it.
    expect(datesWords(undefined, '2026-11-30')).toBe(`Up to ${day(10, 30)}`);
    expect(datesWords(undefined, undefined)).toBeNull();
    expect(datesWords('2026-02-31', undefined)).toBeNull();
  });
});
