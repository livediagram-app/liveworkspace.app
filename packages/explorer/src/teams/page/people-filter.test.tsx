// The People tab's Pending chip (liveworkspace/docs/specs/004-index/one-explorer.md "A team's page"): shown while any
// invitation waits, so the list never stays filtered by a chip that has gone.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { Explorer } from '../../explorer/Explorer';
import { createFakeIndex } from '../../test/fakeClient';

const TEAM: TeamDetails = {
  team: { id: 't1', name: 'Design', organisation: null, myRole: 'admin', myMemberId: 'm1' },
  members: [
    {
      id: 'm1',
      userId: 'user_me',
      email: 'me@x.test',
      name: 'Sam Doe',
      role: 'admin',
      status: 'joined',
    },
    {
      id: 'm2',
      userId: null,
      email: 'kai@x.test',
      name: null,
      role: 'member',
      status: 'invited',
    },
  ],
  inviteLink: null,
};

it('goes back to Everyone when the last invitation is withdrawn under Pending', async () => {
  let members = TEAM.members;
  const host = {
    myTeams: async () => ({
      teams: [{ id: 't1', name: 'Design', memberCount: 1 }],
      invitations: [],
    }),
    team: async () => ({ ...TEAM, members }),
    removeMember: async (_team: string, id: string) => {
      members = members.filter((m) => m.id !== id);
      return { ok: true as const, value: { teamDeleted: false, removed: 'member' as const } };
    },
  } as unknown as TeamsHost;
  render(
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ items: [] }).client}
      view={{ kind: 'team', id: 't1', tab: 'people' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: 'Design' }]}
      teamsHost={host}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: /^Pending/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw invite to kai@x.test' }));
  const ask = await screen.findByRole('dialog', { name: 'Withdraw Invite?' });
  fireEvent.click(within(ask).getByRole('button', { name: 'Withdraw Invite' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Pending/ })).toBeNull());
  expect(screen.queryByText('No one here yet.')).toBeNull();
  expect(document.querySelector('[data-team-member="m1"]')).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Everyone/ }).getAttribute('aria-pressed')).toBe(
    'true',
  );
});
