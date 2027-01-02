// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetSpaces, saySpaces } from '@liveworkspace/ui/own-space';
import type { TeamMember } from '@liveworkspace/api-schema/teams';
import type { PickableMember } from '../../components/dialogs/AssignActionAssigneePicker';
import { sayItemOwner, useAiSourceScope } from '../../components/ai/ai-source-scope';
import { useAssigneeOptions } from './useAssigneeOptions';

vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ watchAiEnabled: vi.fn() }));

const loadTeamMembers = vi.fn<(ownerId: string, teamId: string) => Promise<TeamMember[]>>();

type Args = Parameters<typeof useAssigneeOptions>[0];
const base: Args = {
  open: true,
  existing: null,
  teams: [{ id: 't1', name: 'Team' }],
  ownerId: 'u1',
  selfUserId: 'u1',
  selfName: 'Me',
  itemTeamId: 't1',
  assignee: null,
  setAssignee: vi.fn(),
  loadTeamMembers,
};

const member = (id: string, userId: string | null, status: TeamMember['status']): TeamMember => ({
  id,
  teamId: 't1',
  userId,
  email: `${id}@x.test`,
  role: 'member',
  status,
  name: null,
  createdAt: 0,
  updatedAt: 0,
});

beforeEach(() => {
  vi.clearAllMocks();
  loadTeamMembers.mockResolvedValue([
    member('m1', 'u1', 'joined'),
    member('m2', 'u2', 'joined'),
    member('m3', null, 'invited'),
    member('m4', 'u4', 'declined'),
  ]);
});

// The Assign Action dialog's assignee dataset (docs/specs/012-collaboration/assigned-actions.md §2 + §4), one copy
// for every editor, each handing in its own read of a team's people.
describe('useAssigneeOptions', () => {
  it("offers Myself and the item team's people, joined and invited, grouped by team", async () => {
    const { result } = renderHook(() => useAssigneeOptions(base));
    expect(result.current.selfRow).toMatchObject({ userId: 'u1', name: 'Me', color: null });
    expect(result.current.memberOfItemTeam).toBe(true);
    expect(result.current.members).toBeNull();
    await waitFor(() => expect(result.current.members).toHaveLength(2));
    expect(loadTeamMembers).toHaveBeenCalledWith('u1', 't1');
    expect(result.current.members!.map((m) => [m.memberId, m.pending])).toEqual([
      ['m2', false],
      ['m3', true],
    ]);
    expect(result.current.grouped.map(([id, g]) => [id, g.teamName, g.members.length])).toEqual([
      ['t1', 'Team', 2],
    ]);
  });

  it('names Myself "Me" without a name, and wears the caller’s colour', () => {
    const { result } = renderHook(() =>
      useAssigneeOptions({ ...base, selfName: '  ', selfColor: '#8b5cf6' }),
    );
    expect(result.current.selfRow).toMatchObject({ name: 'Me', color: '#8b5cf6' });
    const unnamed = renderHook(() => useAssigneeOptions({ ...base, selfName: null }));
    expect(unnamed.result.current.selfRow?.name).toBe('Me');
    const before = renderHook(() => useAssigneeOptions({ ...base, selfUserId: null }));
    expect(before.result.current.selfRow).toBeNull();
  });

  it('is Myself alone on a personal item, or for a guest', () => {
    const personal = renderHook(() => useAssigneeOptions({ ...base, itemTeamId: null }));
    expect(personal.result.current.members).toEqual([]);
    expect(personal.result.current.memberOfItemTeam).toBe(false);
    const guest = renderHook(() => useAssigneeOptions({ ...base, ownerId: null }));
    expect(guest.result.current.members).toEqual([]);
    expect(loadTeamMembers).not.toHaveBeenCalled();
  });

  it('reads nobody while the dialog is closed, and leaves the people out when the read fails', async () => {
    renderHook(() => useAssigneeOptions({ ...base, open: false }));
    expect(loadTeamMembers).not.toHaveBeenCalled();
    loadTeamMembers.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useAssigneeOptions(base));
    await waitFor(() => expect(result.current.members).toEqual([]));
  });

  it('drops a read that lands after the dialog closed', async () => {
    let answer: (members: TeamMember[]) => void = () => {};
    loadTeamMembers.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const { result, rerender } = renderHook((args: Args) => useAssigneeOptions(args), {
      initialProps: base,
    });
    rerender({ ...base, open: false });
    answer([member('m2', 'u2', 'joined')]);
    await Promise.resolve();
    await Promise.resolve();
    expect(result.current.members).toBeNull();
  });

  it('knows who can open the item: Myself and a joined teammate yes, an invitation on accepting', () => {
    const pick = (p: Partial<PickableMember>): PickableMember => ({
      userId: 'u2',
      name: 'X',
      email: null,
      teamId: 't1',
      teamName: 'Team',
      ...p,
    });
    const access = (assignee: PickableMember | null) =>
      renderHook(() => useAssigneeOptions({ ...base, assignee })).result.current.assigneeAccess;
    expect(access(null)).toBe('unknown');
    expect(access(pick({ userId: 'u1', teamId: null }))).toBe('yes');
    expect(access(pick({}))).toBe('yes');
    expect(access(pick({ userId: null, memberId: 'm3', pending: true }))).toBe('invited');
    expect(access(pick({ teamId: 'other' }))).toBe('unknown');
    expect(access(pick({ teamId: null }))).toBe('unknown');
  });

  it('preselects Myself when editing a self-assigned action, and a teammate once loaded', async () => {
    const setAssignee = vi.fn();
    const mine = { assignee: { userId: 'u1', name: 'Me' } };
    renderHook(() => useAssigneeOptions({ ...base, existing: mine, setAssignee }));
    const first = setAssignee.mock.calls[0]![0] as (cur: PickableMember | null) => PickableMember;
    expect(first(null)).toMatchObject({ userId: 'u1' });
    const kept = { userId: 'u9', name: 'Kept', email: null, teamId: null, teamName: null };
    expect(first(kept)).toBe(kept);

    const theirs = { assignee: { userId: null, memberId: 'm3', name: 'Dee' } };
    const set2 = vi.fn();
    renderHook(() => useAssigneeOptions({ ...base, existing: theirs, setAssignee: set2 }));
    await waitFor(() => expect(set2).toHaveBeenCalled());
    const chosen = set2.mock.calls.at(-1)![0] as (cur: PickableMember | null) => PickableMember;
    expect(chosen(null)).toMatchObject({ memberId: 'm3' });
  });

  it('finds an older action’s teammate by account when it names no membership, and nobody when gone', async () => {
    const byUser = { assignee: { userId: 'u2', name: 'Bea' } };
    const set = vi.fn();
    renderHook(() => useAssigneeOptions({ ...base, existing: byUser, setAssignee: set }));
    await waitFor(() => expect(set).toHaveBeenCalled());
    const chosen = set.mock.calls.at(-1)![0] as (cur: PickableMember | null) => PickableMember;
    expect(chosen(null)).toMatchObject({ memberId: 'm2' });

    const gone = { assignee: { userId: null, name: 'Gone' } };
    const set2 = vi.fn();
    renderHook(() => useAssigneeOptions({ ...base, existing: gone, setAssignee: set2 }));
    await waitFor(() => expect(set2).toHaveBeenCalled());
    const none = set2.mock.calls.at(-1)![0] as (
      cur: PickableMember | null,
    ) => PickableMember | null;
    expect(none(null)).toBeNull();
  });

  it('draws no team group for a team with nobody else in it', async () => {
    loadTeamMembers.mockResolvedValueOnce([member('m1', 'u1', 'joined')]);
    const { result } = renderHook(() => useAssigneeOptions(base));
    await waitFor(() => expect(result.current.members).toEqual([]));
    expect(result.current.grouped).toEqual([]);
  });

  it('preselects a teammate before identity has hydrated a Myself row', async () => {
    const theirs = { assignee: { userId: 'u2', name: 'Bea' } };
    const set = vi.fn();
    renderHook(() =>
      useAssigneeOptions({ ...base, selfUserId: null, existing: theirs, setAssignee: set }),
    );
    await waitFor(() => expect(set).toHaveBeenCalled());
    const chosen = set.mock.calls.at(-1)![0] as (cur: PickableMember | null) => PickableMember;
    expect(chosen(null)).toMatchObject({ memberId: 'm2' });
  });
});

// liveworkspace/docs/specs/003-accounts/own-space.md "Who is offered, and who is told", in every editor: an item of
// Ada's own space, which Bea is in too.
describe('an item in a person’s own space', () => {
  const SPACE = 'my_ada';
  const space = (id: string, members: number, converted = true) =>
    saySpaces({
      own: { id: `my_${id}`, name: 'Ada’s Space', role: 'admin', converted },
      members,
      alone: new Set(),
      myWorksOf: new Set(),
    });
  function open(who: string, at: Partial<Args> & { inSpace?: boolean }) {
    const { inSpace = true, ...args } = at;
    sayItemOwner('i1', who === 'ada' ? 'ada' : '');
    return renderHook(() => {
      const itemTeamId = args.itemTeamId ?? null;
      useAiSourceScope({ itemId: 'i1', teamId: itemTeamId, own: inSpace, accountId: who });
      return useAssigneeOptions({
        ...base,
        teams: [],
        ...args,
        ownerId: who,
        selfUserId: who,
        itemTeamId,
      });
    }).result;
  }
  const joined = (...ids: string[]) =>
    loadTeamMembers.mockResolvedValue(
      ids.map((id) => ({ ...member(`m-${id}`, id, 'joined'), teamId: SPACE })),
    );
  beforeEach(() => joined('ada', 'bea', 'cy'));
  afterEach(forgetSpaces);

  it('offers her everyone in it, each of whom can open it', async () => {
    space('ada', 3);
    const bea = { userId: 'bea', name: 'Bea', email: null, teamId: SPACE, teamName: 'Ada’s Space' };
    const options = open('ada', { assignee: bea });
    await waitFor(() =>
      expect(options.current.members?.map((m) => m.userId)).toEqual(['bea', 'cy']),
    );
    expect(loadTeamMembers).toHaveBeenCalledWith('ada', SPACE);
    expect(options.current.memberOfItemTeam).toBe(true);
    expect(options.current.assigneeAccess).toBe('yes');
  });

  it('offers somebody in it her and everyone else, never the people of their own space', async () => {
    space('bea', 4);
    const options = open('bea', {
      itemTeamId: SPACE,
      teams: [{ id: SPACE, name: 'Ada’s Space' }],
    });
    await waitFor(() =>
      expect(options.current.members?.map((m) => m.userId)).toEqual(['ada', 'cy']),
    );
    expect(loadTeamMembers.mock.calls).toEqual([['bea', SPACE]]);
  });

  it('offers nobody who was removed from it', async () => {
    space('ada', 2);
    joined('ada', 'cy');
    const options = open('ada', {});
    await waitFor(() => expect(options.current.members?.map((m) => m.userId)).toEqual(['cy']));
  });

  it.each([
    ['her, alone in it', 'ada', 'ada', 1, true, {}],
    ['her, while it isn’t an ordinary space', 'ada', 'ada', 2, false, {}],
    ['a visitor by a link', 'cy', 'cy', 2, true, { inSpace: false }],
  ] as const)('offers nobody but Myself to %s', (_who, who, own, members, converted, at) => {
    space(own, members, converted);
    const options = open(who, at);
    expect(options.current.members).toEqual([]);
    expect(options.current.selfRow?.userId).toBe(who);
    expect(loadTeamMembers).not.toHaveBeenCalled();
  });
});
