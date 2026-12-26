// @vitest-environment jsdom
// liveworkspace/docs/specs/003-accounts/organisations.md "An organisation with no team is deleted": what it pays for
// ends with it, so a paid plan is said in the question and never stands in the way.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { meResponse, serviceFetch } from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import type { TeamsHost } from '../data/teams';
import { createFakeIndex } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';

proOnForTests();

const ORG = 'org_old';
const billing = {
  owner: `o:${ORG}`,
  organisationId: ORG,
  name: 'Old Co',
  allTeams: true,
  tier: 'team',
  state: 'active',
  currency: 'usd',
  unitAmount: 800,
  seats: 3,
  amount: 2400,
  periodEnd: null,
  teams: [],
} as unknown as OrganisationBilling;

it('deletes an organisation that still pays, saying its plan ends straight away', async () => {
  const deleteOrganisation = vi.fn(async () => ({ ok: true as const, value: null }));
  const host = {
    myTeams: async () => ({
      teams: [],
      invitations: [],
      organisations: [{ id: ORG, name: 'Old Co', role: 'admin' }],
    }),
    organisation: async () => ({
      organisation: { id: ORG, name: 'Old Co', myRole: 'admin', people: 1 },
      teams: [],
      people: [],
      requests: [],
    }),
    deleteOrganisation,
  } as unknown as TeamsHost;
  const { fetcher, calls } = serviceFetch({
    me: meResponse(),
    organisations: { [ORG]: billing },
  });
  render(
    withPro(
      <Explorer
        app="liveplanner"
        client={createFakeIndex({ items: [] }).client}
        view={{ kind: 'organisation', id: ORG }}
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
  await waitFor(() => expect(calls.some((c) => c.path.startsWith('/organisation'))).toBe(true));
  // Its page knows it pays.
  await screen.findByRole('tab', { name: /Billing/ });
  await new Promise((done) => setTimeout(done, 0));
  fireEvent.click(await screen.findByRole('button', { name: 'Old Co options' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Organisation' }));
  const ask = await screen.findByRole('dialog', { name: 'Delete Organisation?' });
  expect(ask.textContent).toContain('Any paid plan it has ends straight away.');
  fireEvent.click(within(ask).getByRole('button', { name: 'Delete Organisation' }));
  await waitFor(() => expect(deleteOrganisation).toHaveBeenCalledWith(ORG));
});
