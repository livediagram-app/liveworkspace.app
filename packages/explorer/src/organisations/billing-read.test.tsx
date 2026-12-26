// An organisation's billing as its page reads it (liveworkspace/docs/specs/019-subscription/subscription.md
// "Organisations"): a read that fails says so with Try Again, and a change to its teams reads it again.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { meResponse, serviceFetch } from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import type { TeamsHost } from '../data/teams';
import { createFakeIndex } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';
import type { ExplorerView } from '../views';

proOnForTests();

const ORG = 'org_north';
const team = (id: string, name: string) => ({
  teamId: id,
  name,
  members: 2,
  seats: 2,
  chosen: true,
  covered: true,
  paysItself: false,
});
const billing = (teams: ReturnType<typeof team>[]) =>
  ({
    owner: `o:${ORG}`,
    organisationId: ORG,
    name: 'Northwind',
    allTeams: true,
    tier: 'team',
    state: 'active',
    currency: 'usd',
    unitAmount: 800,
    seats: teams.length * 2,
    amount: teams.length * 1600,
    periodEnd: null,
    teams,
  }) as unknown as OrganisationBilling;

function open(
  view: ExplorerView,
  service: Parameters<typeof serviceFetch>[0],
  onRemove?: () => void,
) {
  let teams = ['t1', 't2'];
  const host = {
    myTeams: async () => ({
      teams: teams.map((id) => ({ id, name: id, memberCount: 2, organisationId: ORG })),
      invitations: [],
      organisations: [{ id: ORG, name: 'Northwind', role: 'admin' }],
    }),
    organisation: async () => ({
      organisation: { id: ORG, name: 'Northwind', myRole: 'admin', people: 2 },
      teams: teams.map((id) => ({
        id,
        name: id === 't1' ? 'Design' : 'Engineering',
        memberCount: 2,
        admins: [],
        myRole: 'admin',
        requested: false,
      })),
      people: [],
      requests: [],
    }),
    remove: async (id: string) => {
      teams = teams.filter((t) => t !== id);
      onRemove?.();
      return { ok: true as const, value: null };
    },
  } as unknown as TeamsHost;
  const { fetcher, calls } = serviceFetch(service);
  render(
    withPro(
      <Explorer
        app="liveplanner"
        client={createFakeIndex({ items: [] }).client}
        view={view}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={[]}
        teamsHost={host}
      />,
      fetcher,
    ),
  );
  return calls;
}

it('says its billing could not be read, and reads it again on Try Again', async () => {
  const service: {
    me: ReturnType<typeof meResponse>;
    organisations: Record<string, OrganisationBilling>;
  } = { me: meResponse(), organisations: {} };
  open({ kind: 'organisation', id: ORG, tab: 'billing' }, service);
  expect(await screen.findByText('Couldn’t load its billing.')).toBeTruthy();
  service.organisations[ORG] = billing([team('t1', 'Design')]);
  fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
  expect(await screen.findByRole('button', { name: 'Manage Billing' })).toBeTruthy();
});

it('reads its seats again once a team is deleted', async () => {
  const organisations = { [ORG]: billing([team('t1', 'Design'), team('t2', 'Engineering')]) };
  open({ kind: 'organisation', id: ORG }, { me: meResponse(), organisations }, () => {
    organisations[ORG] = billing([team('t1', 'Design')]);
  });
  await screen.findByText(/Pro for 2 teams/);
  fireEvent.click(screen.getByRole('button', { name: 'Engineering options' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Team' }));
  const ask = await screen.findByRole('dialog');
  fireEvent.click(within(ask).getByRole('button', { name: /Delete/ }));
  await waitFor(() => expect(screen.getByText(/Pro for 1 team\b/)).toBeTruthy());
});
