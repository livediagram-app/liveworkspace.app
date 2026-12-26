// An organisation's billing as its page reads it (liveworkspace/docs/specs/019-subscription/subscription.md
// "Organisations"): a read that fails says so with Try Again, and a change to its teams reads it again.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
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
  over?: (real: typeof fetch) => typeof fetch,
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
  const client = createFakeIndex({ items: [] }).client;
  function Page() {
    const [at, go] = useState(view);
    return (
      <Explorer
        app="liveplanner"
        client={client}
        view={at}
        onNavigate={go}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={[]}
        teamsHost={host}
      />
    );
  }
  render(withPro(<Page />, over ? over(fetcher) : fetcher));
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

it('asks for one team at a time, so every switch pressed ends as pressed', async () => {
  const chosen = new Set<string>();
  const now = () => ({
    ...billing([
      { ...team('t1', 'Design'), chosen: chosen.has('t1'), covered: chosen.has('t1') },
      { ...team('t2', 'Engineering'), chosen: chosen.has('t2'), covered: chosen.has('t2') },
    ]),
    allTeams: false,
  });
  const organisations: Record<string, OrganisationBilling> = { [ORG]: now() };
  // Each change is taken as it arrives; its answer waits to be let go.
  const answers: (() => void)[] = [];
  open(
    { kind: 'organisation', id: ORG, tab: 'billing' },
    { me: meResponse(), organisations },
    undefined,
    (real) => async (input, init) => {
      if ((init?.method ?? 'GET') === 'GET') return real(input, init);
      const { team: id } = JSON.parse(init!.body as string) as { team: string };
      chosen.add(id);
      const body = JSON.stringify(now());
      await new Promise<void>((done) => answers.push(done));
      return new Response(body);
    },
  );
  const include = (name: string) => screen.getByRole('switch', { name: `Include ${name}` });
  await screen.findByRole('switch', { name: 'Include Design' });
  fireEvent.click(include('Design'));
  fireEvent.click(include('Engineering'));
  await waitFor(() => expect(answers.length).toBeGreaterThan(0));
  await act(async () => {});
  // The newest there is answers first.
  while (answers.length > 0) await act(async () => answers.pop()!());
  await waitFor(() => expect(include('Engineering').getAttribute('aria-checked')).toBe('true'));
  expect(include('Design').getAttribute('aria-checked')).toBe('true');
});

it('keeps a change made while its billing was being read again', async () => {
  let on = false;
  const now = () => ({
    ...billing([{ ...team('t1', 'Design'), chosen: on, covered: on }]),
    allTeams: false,
  });
  const organisations: Record<string, OrganisationBilling> = { [ORG]: now() };
  let hold = false;
  let land = () => {};
  open(
    { kind: 'organisation', id: ORG },
    { me: meResponse(), organisations },
    () => (hold = true),
    (real) => async (input, init) => {
      const url = input as string;
      const read = url.includes('/organisation?');
      if (read && hold) {
        // Read as it was before the change, and answered after it.
        hold = false;
        const old = await real(input, init);
        await new Promise<void>((done) => (land = done));
        return old;
      }
      if (!url.includes('/organisation/coverage')) return real(input, init);
      on = true;
      organisations[ORG] = now();
      return new Response(JSON.stringify(organisations[ORG]));
    },
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Engineering options' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Team' }));
  const ask = await screen.findByRole('dialog');
  fireEvent.click(within(ask).getByRole('button', { name: /Delete/ }));
  await waitFor(() => expect(hold).toBe(false));
  fireEvent.click(screen.getByRole('tab', { name: /Billing/ }));
  const include = () => screen.getByRole('switch', { name: 'Include Design' });
  fireEvent.click(await screen.findByRole('switch', { name: 'Include Design' }));
  await waitFor(() => expect(include().getAttribute('aria-checked')).toBe('true'));
  await act(async () => land());
  await act(async () => {});
  expect(include().getAttribute('aria-checked')).toBe('true');
});
