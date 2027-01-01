// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/core';
import type { NewPersonAsk } from '@/lib/person/client';
import NewPerson from './NewPerson';

type Account = { accountUserId: string | null; accountDisplayName: string; authLoaded: boolean };
const net = vi.hoisted(() => ({
  createPerson: vi.fn<(who: object, ask: NewPersonAsk, id?: string) => Promise<string>>(),
  createKept: vi.fn<(who: object, ask: NewPersonAsk) => Promise<string>>(),
  askPerson: vi.fn(async () => ({ ok: true })),
}));
const SAM: Account = { accountUserId: 'user_sam', accountDisplayName: 'Sam', authLoaded: true };
let account = SAM;
vi.mock('@/hooks/persistence/useAccountBootstrap', () => ({
  useAccountBootstrap: () => account,
}));
vi.mock('@/lib/person/client', () => ({
  createPerson: net.createPerson,
  createKept: net.createKept,
  askPerson: net.askPerson,
}));
vi.mock('@/lib/explorer-host', () => {
  const teams = [{ id: 't1', name: 'Storefront' }];
  return {
    useTokenTeams: (on: boolean) => (on ? teams : NONE),
    newBesideHref: () => '/new',
    itemHref: () => '/person/x',
  };
});
const NONE = vi.hoisted(() => []);
vi.mock('@/hooks/persistence/useGuestReady', () => ({ useGuestReady: () => true }));
vi.mock('@/lib/api/team-people', () => ({
  apiTeamMembers: async () => [
    { id: 'm1', userId: 'user_ola', name: 'Ola Berg', email: 'ola@example.com', status: 'joined' },
    { id: 'm2', userId: 'user_sam', name: 'Sam', email: 'sam@example.com', status: 'joined' },
    { id: 'm3', userId: null, name: 'Not Yet', email: 'x@example.com', status: 'invited' },
  ],
}));

const at = (query: string) => window.history.replaceState(null, '', `/new${query}`);
beforeEach(() => {
  // jsdom has none.
  Element.prototype.scrollIntoView = () => {};
  at('');
  account = SAM;
  net.createPerson.mockReset().mockReturnValue(new Promise(() => {}));
  net.createKept.mockReset().mockReturnValue(new Promise(() => {}));
});
afterEach(cleanup);
const press = (button: string) => fireEvent.click(screen.getByRole('button', { name: button }));
const create = () => {
  press('Next');
  press('Create Person');
};
const name = () => screen.getByRole('combobox', { name: 'Name' });
const team = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Team' });
const inTeam = (value: string) => fireEvent.change(team(), { target: { value } });

it('needs a name and a team', async () => {
  render(<NewPerson />);
  press('Next');
  expect((await screen.findByRole('alert')).textContent).toMatch(/name first/);
  fireEvent.change(name(), { target: { value: '  Priya Nair ' } });
  press('Next');
  expect(screen.getByRole('alert').textContent).toMatch(/team first/);
  inTeam('Payments');
  create();
  await waitFor(() => expect(net.createPerson).toHaveBeenCalled());
  const [who, ask] = net.createPerson.mock.calls[0]!;
  expect(who).toEqual({ id: 'user_sam', name: 'Sam' });
  expect(ask).toMatchObject({ teamId: null, file: { name: 'Priya Nair', records: [] } });
});

it('copies a teammate’s name, email and team once, and keeps no link to their account', async () => {
  render(<NewPerson />);
  await waitFor(() => expect(name().getAttribute('placeholder')).toMatch(/from your teams/));
  fireEvent.change(name(), { target: { value: 'ol' } });
  expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(2);
  fireEvent.keyDown(name(), { key: 'Enter' });
  create();
  await waitFor(() => expect(net.createPerson).toHaveBeenCalled());
  const [, ask] = net.createPerson.mock.calls[0]!;
  expect(ask.file).toMatchObject({
    name: 'Ola Berg',
    details: { email: 'ola@example.com', team: 'Storefront' },
  });
  expect(ask.teamId).toBeNull();
  expect(JSON.stringify(ask)).not.toContain('user_ola');
});

it('moves through the list with the keys, and Escape only closes the list', async () => {
  render(<NewPerson />);
  await waitFor(() => expect(name().getAttribute('placeholder')).toMatch(/from your teams/));
  fireEvent.change(name(), { target: { value: 'ola' } });
  fireEvent.keyDown(name(), { key: 'ArrowDown' });
  expect(
    within(screen.getByRole('listbox')).getByRole('option', { selected: true }).textContent,
  ).toMatch(/as typed/);
  fireEvent.keyDown(name(), { key: 'Escape' });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.getByRole('heading', { name: 'New Person' })).toBeTruthy();
});

it('says who will see it when it is made in a team, and why it could not be', async () => {
  at('?team=t1&template=mentee&q=Tom');
  net.createPerson.mockReset().mockRejectedValue(new ApiError('create', 403, 'team_forbidden'));
  render(<NewPerson />);
  expect(screen.getByText(/^Everyone in Storefront will see everything/)).toBeTruthy();
  expect((name() as HTMLInputElement).value).toBe('Tom');
  create();
  expect((await screen.findByRole('alert')).textContent).toMatch(/no longer in that team/);
});

it('keeps someone in this browser for a visitor with no account', async () => {
  account = { ...SAM, accountUserId: null };
  render(<NewPerson />);
  expect(screen.getByText(/records stay in this browser/)).toBeTruthy();
  fireEvent.change(name(), { target: { value: 'Tom' } });
  inTeam('Payments');
  create();
  await waitFor(() => expect(net.createKept).toHaveBeenCalled());
  expect(net.createPerson).not.toHaveBeenCalled();
});

it('makes them in the style chosen, and Back keeps what was typed', async () => {
  render(<NewPerson />);
  fireEvent.change(name(), { target: { value: 'Tom' } });
  inTeam('Payments');
  press('Next');
  press('Ocean');
  press('Grid');
  press('Back');
  expect((name() as HTMLInputElement).value).toBe('Tom');
  press('Next');
  expect(screen.getByRole('button', { name: 'Ocean' }).getAttribute('aria-pressed')).toBe('true');
  press('Create Person');
  await waitFor(() => expect(net.createPerson).toHaveBeenCalled());
  expect(net.createPerson.mock.calls[0]![1].file.details.style).toEqual({
    colour: 'ocean',
    backdrop: 'grid',
  });
});

it('takes a team as typed, or the name of one of the account’s own', async () => {
  render(<NewPerson />);
  fireEvent.change(name(), { target: { value: 'Tom' } });
  fireEvent.change(team(), { target: { value: 'store' } });
  fireEvent.click(screen.getByRole('option', { name: /Storefront/ }));
  expect(team().value).toBe('Storefront');
  fireEvent.change(team(), { target: { value: 'Payments' } });
  create();
  await waitFor(() => expect(net.createPerson).toHaveBeenCalled());
  const [, ask] = net.createPerson.mock.calls[0]!;
  expect(ask.file.details.team).toBe('Payments');
  expect(ask.teamId).toBeNull();
});

it('says what is wrong with an email before the next step', () => {
  render(<NewPerson />);
  fireEvent.change(name(), { target: { value: 'Tom' } });
  inTeam('Payments');
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'tom@' } });
  press('Next');
  expect(screen.getByRole('alert').textContent).toMatch(/whole email address/);
  expect(screen.queryByRole('button', { name: 'Create Person' })).toBeNull();
});

it('opens the one it made when only the answer was lost', async () => {
  net.createPerson.mockReset().mockRejectedValue(new ApiError('create', 409, 'exists'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<NewPerson />);
  fireEvent.change(name(), { target: { value: 'Tom' } });
  inTeam('Payments');
  create();
  await waitFor(() => expect(net.askPerson).toHaveBeenCalled());
  await new Promise((done) => setTimeout(done, 20));
  expect(screen.queryByRole('alert')).toBeNull();
});
