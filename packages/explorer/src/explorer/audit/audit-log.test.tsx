// A team's Audit Log on its view (liveworkspace/docs/specs/004-index/team-audit-log.md "The Audit Log on a team's
// view"): the team's admins alone see it; closed until opened; every filter sent as the read takes it; Show More and
// its failure; empty, nothing matching, refused and failed; Export CSV across files, the cap and a failure.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IndexError,
  type TeamAuditEvent,
  type TeamAuditEventType,
} from '@liveworkspace/index-client';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import { Explorer } from '../Explorer';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { AUDIT_EXPORT_FILES_MAX, exportAuditCsv, streamAuditCsv } from './useAuditLog';
import { hintOf } from '../../test/hint';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';

const saved = vi.hoisted(() => ({ files: [] as { blob: Blob; name: string }[] }));
vi.mock('@liveworkspace/ui/download-blob', () => ({
  downloadBlob: (blob: Blob, name: string) => saved.files.push({ blob, name }),
}));

beforeEach(() => {
  saved.files = [];
});

afterEach(() => {
  delete (window as { showSaveFilePicker?: unknown }).showSaveFilePicker;
});

// A browser with the File System Access API: the picker hands back a file that records each chunk written.
function stubPicker(pick?: () => Promise<never>) {
  const file = { chunks: [] as string[], closed: false, aborted: false, failOnWrite: false };
  const picker = vi.fn<(options: { suggestedName: string }) => Promise<unknown>>(
    pick ??
      (async () => ({
        createWritable: async () => ({
          write: async (chunk: string) => {
            if (file.failOnWrite && file.chunks.length > 0) throw new Error('disk full');
            file.chunks.push(chunk);
          },
          close: async () => {
            file.closed = true;
          },
          abort: async () => {
            file.aborted = true;
            // A stream that has already failed refuses to abort; the export still reports its own failure.
            if (file.failOnWrite) throw new Error('already errored');
          },
        }),
      })),
  );
  (window as { showSaveFilePicker?: unknown }).showSaveFilePicker = picker;
  return { file, picker };
}

const details = (myRole: 'admin' | 'member' = 'admin'): TeamDetails => ({
  team: { id: 't1', name: 'Design Ops', organisation: null, myRole, myMemberId: 'm1' },
  members: [
    {
      id: 'm1',
      userId: 'user_me',
      email: 'me@x.test',
      name: 'Sam Doe',
      role: myRole,
      status: 'joined',
    },
    {
      id: 'm2',
      userId: 'user_ann',
      email: 'ann@x.test',
      name: 'Ann Lee',
      role: 'admin',
      status: 'joined',
    },
    { id: 'm3', userId: null, email: 'kai@x.test', name: null, role: 'member', status: 'invited' },
  ],
  inviteLink: null,
});

function host(team: TeamDetails): TeamsHost {
  const ok = vi.fn(async () => ({ ok: true as const, value: null }));
  return {
    myTeams: vi.fn(async () => ({
      teams: [{ id: 't1', name: team.team.name, memberCount: 2 }],
      invitations: [],
    })),
    team: vi.fn(async () => team),
    create: vi.fn(),
    update: vi.fn(),
    remove: ok,
    invite: vi.fn(),
    setRole: ok,
    removeMember: vi.fn(),
    resetInviteLink: vi.fn(),
    clearInviteLink: ok,
    answer: vi.fn(),
  } as unknown as TeamsHost;
}

// Noon UTC on a day of November 2026.
const at = (day: number) => Date.UTC(2026, 10, day, 12);

function row(
  n: number,
  type: TeamAuditEventType,
  over: Partial<TeamAuditEvent> = {},
): TeamAuditEvent & { team: string } {
  return {
    team: 't1',
    id: `e${n}`,
    type,
    app: 'liveplanner',
    actor: { id: 'user_ann', name: 'Ann Lee' },
    subject: null,
    itemId: `i${n}`,
    title: `Plan ${n}`,
    detail: null,
    occurredAt: at(30) - n * 60_000,
    ...over,
  };
}

function renderTeam(
  index: ReturnType<typeof createFakeIndex>,
  team: TeamDetails = details(),
  helpHref?: (view: { kind: string }) => string | undefined,
  tab?: 'audit',
  onNavigate = vi.fn(),
) {
  return render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={tab ? { kind: 'team', id: 't1', tab } : { kind: 'team', id: 't1' }}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: team.team.name }]}
      teamsHost={host(team)}
      helpHref={helpHref}
    />,
  );
}

const toggle = () => screen.findByRole('tab', { name: /Audit Log/ });
const reads = (index: ReturnType<typeof createFakeIndex>) =>
  index.calls.filter((c) => c.method === 'teamAudit').map((c) => c.args[0]);
const rows = () => document.querySelectorAll('[data-audit-event]');

async function open(index: ReturnType<typeof createFakeIndex>, team?: TeamDetails) {
  renderTeam(index, team, undefined, 'audit');
  await toggle();
}

describe('the Audit Log', () => {
  it('is an admin’s alone: a member sees no tab, lands on the Dashboard from its address, and reads nothing', async () => {
    const index = createFakeIndex({
      audit: [row(1, 'shared')],
      items: [makeItem(1, { teamId: 't1' })],
    });
    renderTeam(index, details('member'), undefined, 'audit');
    // The page has loaded (its headline says the reader's not an admin), and still no tab.
    await screen.findByText(/2 members/);
    expect(screen.queryByRole('tab', { name: /Audit Log/ })).toBeNull();
    expect(
      (await screen.findByRole('tab', { name: /Dashboard/ })).getAttribute('aria-selected'),
    ).toBe('true');
    expect(reads(index)).toEqual([]);
  });

  it('lands a member’s Audit Log link on the Dashboard in a team with no files too', async () => {
    const index = createFakeIndex({ audit: [row(1, 'shared')] });
    const onNavigate = vi.fn();
    renderTeam(index, details('member'), undefined, 'audit', onNavigate);
    await screen.findByText(/2 members/);
    expect(
      (await screen.findByRole('tab', { name: /Dashboard/ })).getAttribute('aria-selected'),
    ).toBe('true');
    expect(onNavigate).not.toHaveBeenCalledWith(
      expect.objectContaining({ tab: 'files' }),
      expect.anything(),
      expect.anything(),
    );
    expect(reads(index)).toEqual([]);
  });

  it('reads nothing until its tab opens, then reads the first page and words each row', async () => {
    const index = createFakeIndex({
      audit: [
        row(1, 'shared', { detail: { level: 'edit' } }),
        row(2, 'team_member_removed', {
          app: 'liveworkspace',
          itemId: null,
          title: 'Design Ops',
          subject: { id: 'user_bo', name: 'Bo Chen' },
        }),
        row(3, 'webhook_added', {
          app: 'liveworkspace',
          title: 'Alerts',
          detail: { kind: 'slack', host: 'hooks.slack.com' },
          occurredAt: at(29),
        }),
        { ...row(4, 'shared'), team: 't2' },
      ],
    });
    const view = renderTeam(index);
    const tab = await toggle();
    expect(tab.getAttribute('aria-selected')).toBe('false');
    expect(reads(index)).toEqual([]);
    view.unmount();
    // The first page is held, so the placeholder rows are seen however fast or slow the runner is.
    index.hold.add('teamAudit');
    renderTeam(index, details(), undefined, 'audit');
    expect((await toggle()).getAttribute('aria-selected')).toBe('true');
    expect((await screen.findByText(/Only admins see the Audit Log/)).textContent).toContain(
      'Kept for a year',
    );
    // Placeholder rows while the first page is read.
    expect(document.querySelector('[data-audit-loading]')).toBeTruthy();
    act(() => index.release());
    await waitFor(() => expect(rows().length).toBe(3));
    expect(reads(index)).toEqual([{ team: 't1', limit: 50 }]);
    const [first, second, third] = [...rows()] as HTMLElement[];
    expect(first!.textContent).toContain('Ann Lee made a share link on Plan 1');
    expect(first!.querySelector('[data-audit-pill]')!.textContent).toBe('Sharing');
    expect(await hintOf(first!.querySelector('[data-audit-pill]')!)).toBe('Share Link Made');
    expect(second!.querySelector('[data-audit-pill]')!.textContent).toBe('Members');
    expect(third!.querySelector('[data-audit-pill]')!.textContent).toBe('Connections');
    expect(first!.textContent).toContain('Anyone with the link can edit');
    expect(first!.querySelector('[data-app-mark="liveplanner"]')).toBeTruthy();
    expect(second!.textContent).toContain('Ann Lee removed Bo Chen');
    expect(second!.textContent).toContain('liveworkspace');
    expect(third!.textContent).toContain('Ann Lee added the connection hooks.slack.com');
    expect(third!.textContent).toContain('Slack');
    // Two days, two bands; the UTC time is the row's tooltip.
    expect(document.querySelectorAll('[data-audit-day]').length).toBe(2);
    expect(await hintOf(first!.querySelector('time')!)).toBe('2026-11-30 11:59 UTC');
    // No count in the bar: the list's foot says in words that the list is whole.
    expect(document.querySelector('[data-audit-foot]')!.textContent).toBe(
      'All 3 events from the last year',
    );
  });

  it('sends every filter as the read takes it, and Clear Filters reads everything again', async () => {
    const index = createFakeIndex({
      audit: [
        row(1, 'shared'),
        row(2, 'trashed', { actor: { id: 'user_gone', name: 'Cy Old' } }),
        row(3, 'moved', { occurredAt: at(10) }),
      ],
    });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(3));
    const person = screen.getByLabelText<HTMLSelectElement>('Person');
    // Joined members by name, then someone the rows name who is no longer in the team.
    expect([...person.options].map((o) => o.textContent)).toEqual([
      'Everyone',
      'Ann Lee',
      'Sam Doe',
      'Cy Old (not in the team)',
    ]);
    fireEvent.change(person, { target: { value: 'user_gone' } });
    await waitFor(() => expect(rows().length).toBe(1));
    expect(reads(index).at(-1)).toEqual({ team: 't1', person: 'user_gone', limit: 50 });
    expect(person.value).toBe('user_gone');
    expect(screen.getByText('The one event these filters match')).toBeTruthy();
    // A set filter is tinted, so what is on is plain at a glance.
    expect(person.closest('[data-audit-filter]')!.className).toContain('bg-brand-50');
    expect(screen.getByLabelText('Event').closest('[data-audit-filter]')!.className).not.toContain(
      'bg-brand-50',
    );
    // Their name stays offered when no loaded row names them any more.
    fireEvent.change(screen.getByLabelText('Event'), { target: { value: 'deleted' } });
    expect(await screen.findByText('No events match')).toBeTruthy();
    expect(person.value).toBe('user_gone');
    expect(person.selectedOptions[0]!.textContent).toBe('Cy Old (not in the team)');

    fireEvent.click(screen.getAllByRole('button', { name: 'Clear Filters' })[0]!);
    await waitFor(() => expect(rows().length).toBe(3));

    const kind = screen.getByLabelText<HTMLSelectElement>('Event');
    const groups = [...kind.querySelectorAll('optgroup')].map((g) => g.label);
    // liveplanner's word for its items names the middle group.
    expect(groups).toEqual(['People', 'Plans', 'Connections']);
    // No token or OAuth app kind is offered.
    expect([...kind.options].some((o) => /token|oauth/i.test(o.value))).toBe(false);
    fireEvent.change(kind, { target: { value: 'moved' } });
    await waitFor(() => expect(rows().length).toBe(1));
    expect(reads(index).at(-1)).toEqual({ team: 't1', kind: 'moved', limit: 50 });

    // From and To are whole local days, both included; one after the other is turned round.
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-12' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-05' } });
    await waitFor(() =>
      expect(reads(index).at(-1)).toEqual({
        team: 't1',
        kind: 'moved',
        from: new Date(2026, 10, 5).getTime(),
        to: new Date(2026, 10, 13).getTime(),
        limit: 50,
      }),
    );
    await waitFor(() => expect(rows().length).toBe(1));

    // One Clear for both dates: it shows only while a date is set, and reads the range away.
    const clearDates = screen.getByRole('button', { name: 'Clear the dates' });
    expect(clearDates.className).not.toContain('invisible');
    fireEvent.click(clearDates);
    await waitFor(() =>
      expect(reads(index).at(-1)).toEqual({ team: 't1', kind: 'moved', limit: 50 }),
    );
    expect(screen.getByLabelText<HTMLInputElement>('From').value).toBe('');
    expect(screen.getByLabelText<HTMLInputElement>('To').value).toBe('');
    expect(document.querySelector('button[aria-label="Clear the dates"]')!.className).toContain(
      'invisible',
    );
  });

  it('keeps each date box a whole date wide, empty or set, with no Clear of its own inside it', async () => {
    const index = createFakeIndex({ audit: [row(1, 'shared')] });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    const from = screen.getByLabelText<HTMLInputElement>('From');
    expect(from.className).toContain('!w-[8.75rem]');
    expect(from.className).toContain('shrink-0');
    fireEvent.change(from, { target: { value: '2026-11-12' } });
    expect(screen.getByLabelText<HTMLInputElement>('From').className).toContain('!w-[8.75rem]');
    expect(screen.queryByRole('button', { name: 'Clear From' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Clear To' })).toBeNull();
  });

  it('says when nothing matches, and offers to clear the filters', async () => {
    const index = createFakeIndex({ audit: [row(1, 'shared')] });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.change(screen.getByLabelText('Event'), { target: { value: 'deleted' } });
    expect(await screen.findByText('No events match')).toBeTruthy();
    const empty = screen.getByText('No events match').closest('[data-empty-state]') as HTMLElement;
    fireEvent.click(within(empty).getByRole('button', { name: 'Clear Filters' }));
    await waitFor(() => expect(rows().length).toBe(1));
  });

  it('says so when the team has no events yet', async () => {
    await open(createFakeIndex());
    expect(await screen.findByText('No audit events yet')).toBeTruthy();
    // Nothing to filter or export: neither is offered.
    expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Filter the audit log' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  });

  it('disables Export CSV when a filter matches nothing, and enables it again once it does', async () => {
    const index = createFakeIndex({ audit: [row(1, 'shared')] });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    const exportButton = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: 'Export CSV' });
    expect(exportButton().disabled).toBe(false);
    fireEvent.change(screen.getByLabelText('Event'), { target: { value: 'deleted' } });
    expect(await screen.findByText('No events match')).toBeTruthy();
    expect(exportButton().disabled).toBe(true);
    expect(exportButton().title).toBe('Nothing to export');
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear Filters' })[0]!);
    await waitFor(() => expect(exportButton().disabled).toBe(false));
  });

  it('pages with Show Older Events, and keeps the rows when the next page fails', async () => {
    const audit = Array.from({ length: 120 }, (_, i) => row(i + 1, 'shared'));
    const index = createFakeIndex({ audit });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(50));
    expect(document.querySelector('[data-audit-foot]')!.textContent).toContain(
      'Showing the newest 50 events',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show Older Events' }));
    await waitFor(() => expect(rows().length).toBe(100));
    expect(screen.getByText('Showing the newest 100 events')).toBeTruthy();
    expect(reads(index).at(-1)).toEqual({ team: 't1', limit: 50, cursor: '50' });
    index.fail.set('teamAudit', new IndexError(500, 'internal'));
    fireEvent.click(screen.getByRole('button', { name: 'Show Older Events' }));
    expect(await screen.findByText(/Couldn’t load the rest of this list/)).toBeTruthy();
    expect(rows().length).toBe(100);
    index.fail.delete('teamAudit');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(rows().length).toBe(120));
    expect(screen.queryByRole('button', { name: 'Show Older Events' })).toBeNull();
    expect(screen.getByText('All 120 events from the last year')).toBeTruthy();
  });

  it('opens a file from its bold name, by its id, renamed or moved since, in every kind that names one', async () => {
    const index = createFakeIndex({
      audit: [
        // Renamed since: the row keeps its old name, and still opens the file.
        row(1, 'moved', { itemId: 'item-1', title: 'Old Name', detail: { teamId: 't1' } }),
        row(2, 'approval_requested', { itemId: 'item-2', app: 'livediagram', title: 'Flow' }),
        row(3, 'setting_changed', { itemId: 'item-3', title: 'Budget' }),
        // A connection's bold word is its address, never the file.
        row(4, 'webhook_added', {
          itemId: 'item-1',
          app: 'liveworkspace',
          detail: { kind: 'slack', host: 'hooks.slack.com' },
        }),
        // An older row with no id stays plain.
        row(5, 'shared', { itemId: null, title: 'No Id' }),
      ],
      items: [
        makeItem(1, { teamId: 't1', title: 'New Name', folderId: 'f9' }),
        makeItem(2, { teamId: 't1', app: 'livediagram', kind: 'canvas' }),
        makeItem(3, { teamId: 't1' }),
      ],
    });
    await open(index);
    const link = await screen.findByRole('link', { name: 'Old Name' });
    expect(link.getAttribute('href')).toBe('/p/item-1');
    expect(link.className).toContain('focus-visible:outline-2');
    expect(link.className).toContain('hover:text-brand-700');
    expect((await screen.findByRole('link', { name: 'Flow' })).getAttribute('href')).toBe(
      '/p/item-2',
    );
    expect((await screen.findByRole('link', { name: 'Budget' })).getAttribute('href')).toBe(
      '/p/item-3',
    );
    expect(screen.queryByRole('link', { name: 'hooks.slack.com' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'No Id' })).toBeNull();
    expect(screen.getByText('No Id').closest('a')).toBeNull();
    // The page's documents in one lookup, each once, never a read a row.
    const lookups = index.calls.filter((c) => c.method === 'lookupItems');
    expect(lookups.map((c) => c.args[0])).toEqual([['item-1', 'item-2', 'item-3']]);
    expect(index.count('getItem')).toBe(0);
    expect(document.querySelector('[data-audit-file-note]')).toBeNull();
  });

  it('keeps a file the reader can’t open as plain text and says why, and one in the Trash too', async () => {
    const index = createFakeIndex({
      audit: [
        // Deleted for good, or out of the reader's reach: the lookup leaves it out.
        row(1, 'shared', { itemId: 'item-gone', title: 'Gone' }),
        // Its own line already says it was deleted for good.
        row(2, 'deleted', { itemId: 'item-gone2', title: 'Deleted One' }),
        row(3, 'restored', { itemId: 'item-1', title: 'Binned' }),
        row(4, 'trashed', { itemId: 'item-1', title: 'Binned Again' }),
      ],
      items: [makeItem(1, { teamId: 't1', trashedAt: Date.now(), trashReason: 'deleted' })],
    });
    await open(index);
    const [gone, deleted, binned, trashed] = await waitFor(() => {
      const found = [...document.querySelectorAll<HTMLElement>('[data-audit-event]')];
      expect(found[0]!.querySelector('[data-audit-file-note]')).toBeTruthy();
      return found;
    });
    expect(screen.queryAllByRole('link', { name: /Gone|Deleted One|Binned/ })).toEqual([]);
    const goneNote = gone!.querySelector<HTMLElement>('[data-audit-file-note]')!;
    expect(goneNote.textContent).toBe('No longer available');
    expect(await hintOf(goneNote)).toContain('deleted for good, or you can no longer open it');
    expect(deleted!.querySelector('[data-audit-file-note]')).toBeNull();
    expect(binned!.querySelector('[data-audit-file-note]')!.textContent).toBe('In the Trash');
    expect(trashed!.querySelector('[data-audit-file-note]')).toBeNull();
  });

  it('asks only about new files when more rows load, and leaves names plain when the lookup fails', async () => {
    const audit = Array.from({ length: 60 }, (_, i) =>
      row(i + 1, 'shared', { itemId: `item-${(i % 55) + 1}` }),
    );
    const index = createFakeIndex({
      audit,
      items: Array.from({ length: 55 }, (_, i) => makeItem(i + 1, { teamId: 't1' })),
    });
    index.fail.set('lookupItems', new IndexError(500, 'internal'));
    await open(index);
    await waitFor(() => expect(rows().length).toBe(50));
    await waitFor(() => expect(index.count('lookupItems')).toBe(1));
    expect(screen.queryAllByRole('link', { name: /^Plan / })).toEqual([]);
    expect(document.querySelector('[data-audit-file-note]')).toBeNull();
    index.fail.delete('lookupItems');
    fireEvent.click(screen.getByRole('button', { name: 'Show Older Events' }));
    await waitFor(() => expect(rows().length).toBe(60));
    // The failed page's ids are asked again with the next page's, once each.
    expect(await screen.findByRole('link', { name: 'Plan 60' })).toBeTruthy();
    const asked = index.calls.filter((c) => c.method === 'lookupItems').map((c) => c.args[0]);
    expect(asked).toHaveLength(2);
    expect(asked[1]).toHaveLength(55);
    expect(screen.getAllByRole('link', { name: /^Plan / })).toHaveLength(60);
  });

  it('tells an admin who has just stepped down that it is the admins’ alone', async () => {
    const index = createFakeIndex();
    index.fail.set('teamAudit', new IndexError(403, 'not_team_admin'));
    await open(index);
    expect(await screen.findByText('Only the team’s admins can see its audit log.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Export CSV/ }).disabled).toBe(
      true,
    );
  });

  it('offers Try again when accounts can’t say who runs the team (503)', async () => {
    const index = createFakeIndex({ audit: [row(1, 'restored')] });
    index.fail.set('teamAudit', new IndexError(503, 'team_audit_unavailable'));
    await open(index);
    expect(await screen.findByText('Couldn’t load the audit log')).toBeTruthy();
    index.fail.delete('teamAudit');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(rows().length).toBe(1));
  });

  it('folds the fields behind Filters in a narrow pane, which opens them in a sheet and counts those set', async () => {
    const index = createFakeIndex({
      audit: [row(1, 'shared'), row(2, 'moved', { occurredAt: at(10) })],
    });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(2));
    const toggle = screen.getByRole('button', { name: 'Filters' });
    // The row of fields shows from a 42rem pane; below it, Filters stands in.
    const group = screen.getByRole('group', { name: 'Filter the audit log' });
    expect(group.className).toContain('@min-[42rem]/audit:flex');
    expect(toggle.className).toContain('@min-[42rem]/audit:hidden');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    const sheet = await screen.findByRole('dialog', { name: 'Filters' });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.change(within(sheet).getByLabelText('Event'), { target: { value: 'moved' } });
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.change(within(sheet).getByLabelText('Person'), { target: { value: 'user_ann' } });
    fireEvent.change(within(sheet).getByLabelText('From'), { target: { value: '2026-11-01' } });
    fireEvent.change(within(sheet).getByLabelText('To'), { target: { value: '2026-11-20' } });
    expect(await screen.findByRole('button', { name: 'Filters, 4 on' })).toBeTruthy();
    // What is on, in words, under the button.
    const day = (d: number) => DAY_MONTH_YEAR.format(new Date(2026, 10, d));
    expect(document.querySelector('[data-audit-filters-on]')!.textContent).toBe(
      `Ann Lee, Moved, ${day(1)} to ${day(20)}`,
    );
    fireEvent.click(within(sheet).getByRole('button', { name: 'Clear Dates' }));
    expect(await screen.findByRole('button', { name: 'Filters, 2 on' })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Clear All' }));
    expect(await screen.findByRole('button', { name: 'Filters' })).toBeTruthy();
    await waitFor(() => expect(rows().length).toBe(2));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  });

  it('links its help article in the same help centre as the team’s', async () => {
    renderTeam(
      createFakeIndex(),
      details(),
      () => 'https://x.test/help/explorer/team-spaces/',
      'audit',
    );
    const help = await screen.findByRole('link', { name: 'Help: the Audit Log' });
    expect(help.getAttribute('href')).toBe('https://x.test/help/collaboration/teams/audit-log/');
    // A bordered Help button, the Explorer's own, never a bare question mark.
    expect(help.className).toContain('border-slate-200');
    expect(help.querySelector('svg')).toBeTruthy();
  });

  it('puts Help and Export CSV at the tab bar’s right end from lg, and keeps Help there with nothing logged', async () => {
    const was = window.matchMedia;
    const wide = (query: string) => ({
      matches: query.includes('min-width: 1024px'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    window.matchMedia = wide as unknown as typeof window.matchMedia;
    try {
      const index = createFakeIndex({ audit: [row(1, 'shared')] });
      const view = renderTeam(
        index,
        details(),
        () => 'https://x.test/help/explorer/team-spaces/',
        'audit',
      );
      await waitFor(() => expect(rows().length).toBe(1));
      const bar = document.querySelector<HTMLElement>('[data-space-tabs-controls]')!;
      expect(within(bar).getByRole('link', { name: 'Help: the Audit Log' }).textContent).toBe(
        'Help',
      );
      expect(within(bar).getByRole('button', { name: 'Export CSV' })).toBeTruthy();
      // Not also on the row.
      const toolbar = document.querySelector<HTMLElement>('[data-audit-toolbar]')!;
      expect(within(toolbar).queryByRole('button', { name: 'Export CSV' })).toBeNull();
      view.unmount();

      renderTeam(
        createFakeIndex(),
        details(),
        () => 'https://x.test/help/explorer/team-spaces/',
        'audit',
      );
      expect(await screen.findByText('No audit events yet')).toBeTruthy();
      const empty = document.querySelector<HTMLElement>('[data-space-tabs-controls]')!;
      expect(within(empty).getByRole('link', { name: 'Help: the Audit Log' })).toBeTruthy();
      expect(within(empty).queryByRole('button', { name: 'Export CSV' })).toBeNull();
    } finally {
      window.matchMedia = was;
    }
  });

  it('keeps Help on the row, as its glyph, with nothing logged below lg', async () => {
    renderTeam(
      createFakeIndex(),
      details(),
      () => 'https://x.test/help/explorer/team-spaces/',
      'audit',
    );
    expect(await screen.findByText('No audit events yet')).toBeTruthy();
    const help = screen.getByRole('link', { name: 'Help: the Audit Log' });
    expect(help.textContent).toBe('');
    expect(help.closest('[data-space-tabs-controls]')).toBeNull();
  });

  it('exports every file the filters match as one CSV under one header', async () => {
    const index = createFakeIndex({
      audit: [row(1, 'shared')],
      auditFiles: ['\uFEFFTime,Event\r\na,1\r\nb,"two\r\nlines"\r\n', 'Time,Event\r\nc,3\r\n'],
    });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.change(screen.getByLabelText('Event'), { target: { value: 'shared' } });
    await waitFor(() => expect(reads(index).length).toBe(2));
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    await waitFor(() => expect(saved.files.length).toBe(1));
    const calls = index.calls.filter((c) => c.method === 'teamAuditCsv').map((c) => c.args[0]);
    expect(calls).toEqual([
      { team: 't1', kind: 'shared' },
      { team: 't1', kind: 'shared', cursor: '1' },
    ]);
    const file = saved.files[0]!;
    expect(file.name).toMatch(/^design-ops-audit-log-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(file.blob.type).toBe('text/csv;charset=utf-8');
    // One byte-order mark, so a spreadsheet reads the names as UTF-8 (a text read drops it, so read the bytes).
    const bytes = new Uint8Array(await file.blob.arrayBuffer());
    expect(Array.from(bytes.subarray(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(3))).toBe(
      'Time,Event\r\na,1\r\nb,"two\r\nlines"\r\nc,3\r\n',
    );
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeTruthy();
  });

  it('streams the export to the file the reader picked, a file at a time, with one byte-order mark', async () => {
    const { file, picker } = stubPicker();
    const index = createFakeIndex({
      audit: [row(1, 'shared')],
      auditFiles: ['\uFEFFTime,Event\r\na,1\r\n', 'Time,Event\r\nc,3\r\n'],
    });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    // The picker opened inside the click, before any CSV was read.
    expect(picker).toHaveBeenCalledTimes(1);
    expect(index.count('teamAuditCsv')).toBe(0);
    expect(picker.mock.calls[0]![0]).toMatchObject({
      suggestedName: expect.stringMatching(/^design-ops-audit-log-\d{4}-\d{2}-\d{2}\.csv$/),
    });
    await waitFor(() => expect(file.closed).toBe(true));
    expect(file.chunks).toEqual(['\uFEFF', 'Time,Event\r\na,1\r\n', 'c,3\r\n']);
    // Nothing went through the Blob download.
    expect(saved.files).toEqual([]);
    expect(file.aborted).toBe(false);
  });

  it('saves nothing when the reader closes the picker', async () => {
    const { file } = stubPicker(() => Promise.reject(new DOMException('closed', 'AbortError')));
    const index = createFakeIndex({ audit: [row(1, 'shared')], auditFiles: ['Time\r\n'] });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    await waitFor(() =>
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Export CSV' }).disabled).toBe(
        false,
      ),
    );
    expect(index.count('teamAuditCsv')).toBe(0);
    expect(file.chunks).toEqual([]);
    expect(saved.files).toEqual([]);
    expect(screen.queryByText('Couldn’t export the audit log. Try again.')).toBeNull();
  });

  it('falls back to a download when the picker may not open', async () => {
    stubPicker(() => Promise.reject(new DOMException('no', 'SecurityError')));
    const index = createFakeIndex({ audit: [row(1, 'shared')], auditFiles: ['Time\r\na\r\n'] });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    await waitFor(() => expect(saved.files.length).toBe(1));
  });

  it('drops the half-written file and says so when a streamed export fails', async () => {
    const { file } = stubPicker();
    file.failOnWrite = true;
    const index = createFakeIndex({
      audit: [row(1, 'shared')],
      auditFiles: ['Time\r\na\r\n', 'Time\r\nb\r\n'],
    });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(await screen.findByText('Couldn’t export the audit log. Try again.')).toBeTruthy();
    expect(file.aborted).toBe(true);
    expect(file.closed).toBe(false);
  });

  it('says so when an export fails, and saves nothing', async () => {
    const index = createFakeIndex({ audit: [row(1, 'shared')], auditFiles: ['Time\r\n'] });
    index.fail.set('teamAuditCsv', new IndexError(503, 'team_audit_unavailable'));
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(await screen.findByText('Couldn’t export the audit log. Try again.')).toBeTruthy();
    expect(saved.files).toEqual([]);
  });

  it('stops at the file cap and says the newest rows were saved', async () => {
    const files = Array.from({ length: AUDIT_EXPORT_FILES_MAX + 2 }, (_, i) => `Time\r\nr${i}\r\n`);
    const index = createFakeIndex({ audit: [row(1, 'shared')], auditFiles: files });
    await open(index);
    await waitFor(() => expect(rows().length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(
      await screen.findByText(
        /Saved the newest 20 audit events\. Narrow the dates to export the rest\./,
      ),
    ).toBeTruthy();
    expect(index.count('teamAuditCsv')).toBe(AUDIT_EXPORT_FILES_MAX);
  });
});

describe('streamAuditCsv', () => {
  it('hands over one file at a time, so no more than a file’s text is held', async () => {
    const line = '2026-11-01T12:00:00.000Z,Share Link Made,shared,liveplanner\r\n';
    const file = `H\r\n${line.repeat(10_000)}`;
    const index = createFakeIndex({ auditFiles: Array.from({ length: 20 }, () => file) });
    const sizes: number[] = [];
    const done = await streamAuditCsv(index.client, { team: 't1' }, (chunk) => {
      sizes.push(chunk.length);
    });
    expect(done).toEqual({ rows: 200_000, capped: false });
    expect(sizes.length).toBe(20);
    expect(Math.max(...sizes)).toBeLessThan(file.length + 1);
  });
});

describe('exportAuditCsv', () => {
  it('counts rows outside quoted cells and reports progress per file', async () => {
    const index = createFakeIndex({ auditFiles: ['H\r\n"a\nb",1\r\nc\r\n', 'H\r\nd\r\n', ''] });
    const progress: number[] = [];
    const done = await exportAuditCsv(index.client, { team: 't1' }, (n) => progress.push(n));
    expect(done).toEqual({ csv: 'H\r\n"a\nb",1\r\nc\r\nd\r\n', rows: 3, capped: false });
    expect(progress).toEqual([2, 3, 3]);
  });

  it('keeps a whole year of a busy team inside a CPU budget', async () => {
    const line =
      '2026-11-01T12:00:00.000Z,Share Link Made,shared,liveplanner,Ann Lee,user_ann,,,Plan,i1,level=edit\r\n';
    const file = `H\r\n${line.repeat(10_000)}`;
    const index = createFakeIndex({ auditFiles: Array.from({ length: 5 }, () => file) });
    let rows = 0;
    const ms = await cpuMsOfAsync(async () => {
      rows = (await exportAuditCsv(index.client, { team: 't1' })).rows;
    });
    expect(rows).toBe(50_000);
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});
