// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { itemPersonId } from '@liveplanner/items';

// docs/specs/026-plan/items.md "Who may do what": a guest has no teams, so the editor never asks for them; signed
// in, the joined people of the plan's team (when the token names it) are who a card can be assigned to, never the
// people of your other teams.
const members = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api-client', () => ({ apiTeamMembers: members }));

vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ watchAiEnabled: vi.fn() }));

import { forgetSpaces, saySpaces } from '@liveworkspace/ui/own-space';
import {
  sayItemOwner,
  useAiSourceScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { useTeamPeople } from './useTeamPeople';

afterEach(() => members.mockReset());

const member = (id: string, userId: string, name: string) => ({
  id,
  teamId: 't',
  userId,
  email: `${id}@x.test`,
  role: 'member',
  status: 'joined',
  name,
  createdAt: 0,
  updatedAt: 0,
});

describe('useTeamPeople', () => {
  it('never asks when nobody is signed in', async () => {
    renderHook(() => useTeamPeople('guest-1', true, false, [{ id: 't1' }], 't1'));
    await new Promise((r) => setTimeout(r, 0));
    expect(members).not.toHaveBeenCalled();
  });

  it('never asks while the plan has no Plan content', async () => {
    const { result } = renderHook(() => useTeamPeople('user_1', false, true, [{ id: 't1' }], 't1'));
    await new Promise((r) => setTimeout(r, 0));
    expect(members).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  it("lists only the plan's team's joined people, once each", async () => {
    members.mockImplementation(async (_owner: string, teamId: string) =>
      teamId === 't1'
        ? [member('a', 'user_a', 'Ada'), member('b', 'user_b', 'Bo'), member('a2', 'user_a', 'Ada')]
        : [member('c', 'user_c', 'Cy')],
    );
    const teams = [{ id: 't1' }, { id: 't2' }];
    const { result } = renderHook(() => useTeamPeople('user_1', true, true, teams, 't1'));
    await waitFor(() => expect(result.current).toHaveLength(2));
    expect(members).toHaveBeenCalledTimes(1);
    expect(members).toHaveBeenCalledWith('user_1', 't1');
    expect(result.current.map((p) => p.name)).toEqual(['Ada', 'Bo']);
    expect(result.current[0]!.id).toBe(await itemPersonId('user_a'));
  });

  it('asks for nobody on a plan with no team (My Work, Offline), whatever teams you are in', async () => {
    const { result } = renderHook(() =>
      useTeamPeople('user_1', true, true, [{ id: 't1' }, { id: 't2' }], null),
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(members).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  it("asks for nobody when the plan's team is not one your sign-in names", async () => {
    const { result } = renderHook(() => useTeamPeople('user_1', true, true, [{ id: 't1' }], 't9'));
    await new Promise((r) => setTimeout(r, 0));
    expect(members).not.toHaveBeenCalled();
    expect(result.current).toEqual([]);
  });

  it("drops the old team's people when the plan leaves its team, and keeps the list on a failed load", async () => {
    members.mockResolvedValueOnce([member('a', 'user_a', 'Ada')]);
    const teams = [{ id: 't1' }, { id: 't2' }];
    const start: { team: string | null } = { team: 't1' };
    const { result, rerender } = renderHook(
      ({ team }) => useTeamPeople('user_1', true, true, teams, team),
      { initialProps: start },
    );
    await waitFor(() => expect(result.current).toHaveLength(1));
    rerender({ team: null });
    expect(result.current).toEqual([]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    members.mockRejectedValueOnce(new Error('offline'));
    rerender({ team: 't2' });
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(result.current).toEqual([]);
    warn.mockRestore();
  });
});

// liveworkspace/docs/specs/003-accounts/own-space.md "Who is offered, and who is told": a plan in Ada's own space.
describe('a plan in a person’s own space', () => {
  const SPACE = 'my_user_ada';
  const say = (id: string, inIt: number) =>
    saySpaces({
      own: { id: `my_${id}`, name: 'Ada’s Space', role: 'admin', converted: true },
      members: inIt,
      alone: new Set(),
      myWorksOf: new Set(),
    });
  const open = (who: string, teamId: string | null, teams: { id: string }[], inSpace = true) => {
    sayItemOwner('p1', who === 'user_ada' ? who : '');
    return renderHook(() => {
      useAiSourceScope({ itemId: 'p1', teamId, own: inSpace, accountId: who });
      return useTeamPeople(who, true, true, teams, teamId);
    }).result;
  };
  // Before the next test, and the next person: one open plan a page.
  const leave = () => {
    cleanup();
    forgetSpaces();
  };
  afterEach(leave);

  it('offers its cards to everyone in it, for its owner and for a member', async () => {
    members.mockResolvedValue([member('a', 'user_ada', 'Ada'), member('b', 'user_bea', 'Bea')]);
    say('user_ada', 2);
    const hers = open('user_ada', null, []);
    await waitFor(() => expect(hers.current.map((p) => p.name)).toEqual(['Ada', 'Bea']));
    leave();
    say('user_bea', 3);
    const beas = open('user_bea', SPACE, [{ id: SPACE }]);
    await waitFor(() => expect(beas.current.map((p) => p.name)).toEqual(['Ada', 'Bea']));
    expect(members.mock.calls).toEqual([
      ['user_ada', SPACE],
      ['user_bea', SPACE],
    ]);
  });

  it('asks for nobody while she is alone in it, or for a visitor by a link', async () => {
    say('user_ada', 1);
    open('user_ada', null, []);
    leave();
    say('user_cy', 2);
    open('user_cy', null, [], false);
    await new Promise((r) => setTimeout(r, 0));
    expect(members).not.toHaveBeenCalled();
  });
});
