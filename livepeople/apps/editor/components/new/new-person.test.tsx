// @vitest-environment jsdom
import { newDetails, writeFile } from '@livepeople/people';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/core';
import type { NewPersonAsk } from '@/lib/person/client';
import NewPerson from './NewPerson';

type Account = { accountUserId: string | null; accountDisplayName: string; authLoaded: boolean };
const net = vi.hoisted(() => ({
  createPerson: vi.fn<(who: object, ask: NewPersonAsk, id?: string) => Promise<string>>(),
  createKept: vi.fn<(who: object, ask: NewPersonAsk) => Promise<string>>(),
  went: vi.fn(),
}));
const SAM: Account = { accountUserId: 'user_sam', accountDisplayName: 'Sam', authLoaded: true };
let account = SAM;
vi.mock('@/hooks/persistence/useAccountBootstrap', () => ({
  useAccountBootstrap: () => account,
}));
vi.mock('@/lib/person/client', () => ({
  createPerson: net.createPerson,
  createKept: net.createKept,
}));
vi.mock('@/lib/explorer-host', () => {
  const teams = [{ id: 't1', name: 'Storefront' }];
  return { useTokenTeams: (on: boolean) => (on ? teams : NONE) };
});
const NONE = vi.hoisted(() => []);
vi.mock('@/lib/api/team-people', () => ({
  apiTeamMembers: async () => [
    { id: 'm1', userId: 'user_ola', name: 'Ola Berg', email: 'ola@example.com', status: 'joined' },
    { id: 'm2', userId: 'user_sam', name: 'Sam', email: 'sam@example.com', status: 'joined' },
    { id: 'm3', userId: null, name: 'Not Yet', email: 'x@example.com', status: 'invited' },
  ],
}));

const at = (query: string) => window.history.replaceState(null, '', `/new${query}`);
beforeEach(() => {
  at('');
  account = SAM;
  net.createPerson.mockReset().mockReturnValue(new Promise(() => {}));
  net.createKept.mockReset().mockReturnValue(new Promise(() => {}));
});
afterEach(cleanup);
const create = () => fireEvent.click(screen.getByRole('button', { name: 'Create Person' }));
const name = () => screen.getByRole('combobox', { name: 'Name' });

it('needs only a name', async () => {
  render(<NewPerson />);
  create();
  expect((await screen.findByRole('alert')).textContent).toMatch(/name first/);
  fireEvent.change(name(), { target: { value: '  Priya Nair ' } });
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
  expect(screen.getByText(/Kept only in this browser/)).toBeTruthy();
  fireEvent.change(name(), { target: { value: 'Tom' } });
  create();
  await waitFor(() => expect(net.createKept).toHaveBeenCalled());
  expect(net.createPerson).not.toHaveBeenCalled();
});

it('opens an exported file, and says what comes with it or why it won’t', async () => {
  const { baseElement } = render(<NewPerson />);
  const pick = (text: string) =>
    fireEvent.change(baseElement.querySelector('input[type=file]')!, {
      target: { files: [new File([text], 'x.livepeople')] },
    });
  pick('not one');
  expect((await screen.findByRole('alert')).textContent).toMatch(/isn’t a livepeople file/);
  pick(
    writeFile({
      name: 'Priya Nair',
      details: newDetails(),
      records: [],
      reviews: [],
      reminders: [],
      files: [],
    }),
  );
  expect(await screen.findByText(/0 records and 0 reviews/)).toBeTruthy();
  expect((name() as HTMLInputElement).value).toBe('Priya Nair');
});
