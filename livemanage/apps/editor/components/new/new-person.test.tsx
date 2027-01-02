// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/core';
import type { NewPersonAsk } from '@/lib/person/client';
import { wrongOn } from '@/test/on-screen';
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
const kept = vi.hoisted(() => ({ list: vi.fn(async (): Promise<object[]> => []) }));
vi.mock('@/lib/offline/kept', () => ({ listKept: kept.list, inboxSnapshot: {} }));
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
  vi.unstubAllGlobals();
  // jsdom has none.
  Element.prototype.scrollIntoView = () => {};
  at('');
  account = SAM;
  kept.list.mockReset().mockResolvedValue([]);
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
const role = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Job Role' });
const options = () =>
  within(screen.getByRole('listbox'))
    .getAllByRole('option')
    .map((row) => row.textContent);
const chosen = () => within(screen.getByRole('listbox')).queryByRole('option', { selected: true });
const team = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Team' });
const inTeam = (value: string) => fireEvent.change(team(), { target: { value } });

it('needs a name and a team', async () => {
  render(<NewPerson />);
  press('Next');
  expect(wrongOn(name())).toBe('Add their name.');
  fireEvent.change(name(), { target: { value: '  Priya Nair ' } });
  press('Next');
  expect(wrongOn(team())).toBe('Add their team.');
  inTeam('Payments');
  create();
  await waitFor(() => expect(net.createPerson).toHaveBeenCalled());
  const [who, ask] = net.createPerson.mock.calls[0]!;
  expect(who).toEqual({ id: 'user_sam', name: 'Sam' });
  expect(ask).toMatchObject({ teamId: null, file: { name: 'Priya Nair', records: [] } });
});

it('says nothing before the first try, then marks each field at fault and goes to the first', () => {
  render(<NewPerson />);
  const email = screen.getByLabelText<HTMLInputElement>(/^Email/);
  fireEvent.change(email, { target: { value: 'tom@' } });
  fireEvent.change(role(), { target: { value: 'Falconer' } });
  for (const field of [name(), team(), email]) expect(wrongOn(field)).toBeNull();
  press('Next');
  expect([name(), team(), email].map(wrongOn)).toEqual([
    'Add their name.',
    'Add their team.',
    'Type the whole email address.',
  ]);
  expect(document.activeElement).toBe(name());
  // Said on the fields alone: nothing at the foot, and no alert talking over them.
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getAllByText(/^(Add their|Type the whole)/)).toHaveLength(3);
  expect(role().getAttribute('aria-invalid')).toBeNull();
  // Nothing typed is lost.
  expect([email.value, role().value]).toEqual(['tom@', 'Falconer']);
});

it('clears each as it is put right, and says it again only for another try', () => {
  render(<NewPerson />);
  const email = screen.getByLabelText<HTMLInputElement>(/^Email/);
  fireEvent.change(email, { target: { value: 'tom' } });
  press('Next');
  fireEvent.change(name(), { target: { value: 'T' } });
  expect(wrongOn(name())).toBeNull();
  expect(wrongOn(team())).toBe('Add their team.');
  fireEvent.change(name(), { target: { value: '' } });
  expect(wrongOn(name())).toBeNull();
  fireEvent.change(email, { target: { value: 'tom@example' } });
  expect(wrongOn(email)).not.toBeNull();
  fireEvent.change(email, { target: { value: 'tom@example.com' } });
  expect(wrongOn(email)).toBeNull();
  press('Next');
  expect(wrongOn(name())).toBe('Add their name.');
});

it('opens no list over what is wrong as it goes to a field, and opens one when pressed', () => {
  render(<NewPerson />);
  fireEvent.change(name(), { target: { value: 'Tom' } });
  press('Next');
  expect(document.activeElement).toBe(team());
  expect(screen.queryByRole('listbox')).toBeNull();
  fireEvent.click(team());
  expect(options()).toEqual(['SStorefront']);
});

it('says a save failed beside the buttons, and keeps what was typed', async () => {
  net.createPerson.mockReset().mockRejectedValue(new Error('offline'));
  render(<NewPerson />);
  fireEvent.change(name(), { target: { value: 'Tom' } });
  inTeam('Payments');
  create();
  const said = await screen.findByRole('alert');
  expect(said.textContent).toMatch(/didn’t save/);
  expect(said.closest('footer')).not.toBeNull();
  press('Back');
  expect((name() as HTMLInputElement).value).toBe('Tom');
});

it('copies a teammate’s name, email and team once, and keeps no link to their account', async () => {
  render(<NewPerson />);
  await waitFor(() => expect(name().getAttribute('placeholder')).toMatch(/pick a teammate/));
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
  await waitFor(() => expect(name().getAttribute('placeholder')).toMatch(/pick a teammate/));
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
  expect(wrongOn(screen.getByLabelText(/^Email/))).toBe('Type the whole email address.');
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

const keptAs = (ownerId: string, title: string) => ({
  person: { head: { ownerId, details: { title } } },
});

describe('Job Role', () => {
  it('opens on focus with common roles from across industries, and nothing chosen', async () => {
    render(<NewPerson />);
    fireEvent.focus(role());
    expect(await screen.findByRole('option', { name: 'Hotel Receptionist' })).toBeTruthy();
    expect(options()).toHaveLength(8);
    expect(chosen()).toBeNull();
    expect(role().getAttribute('aria-activedescendant')).toBeNull();
    fireEvent.keyDown(role(), { key: 'Enter' });
    expect(role().value).toBe('');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('narrows as it is typed, in eight rows at most, and saves the one picked', async () => {
    render(<NewPerson />);
    fireEvent.change(name(), { target: { value: 'Tom' } });
    inTeam('Payments');
    fireEvent.change(role(), { target: { value: 'man' } });
    await screen.findByRole('option', { name: 'Bar Manager' });
    expect(options()).toHaveLength(8);
    fireEvent.change(role(), { target: { value: 'recep' } });
    expect(options()).toEqual([
      'Receptionist',
      'Hotel Receptionist',
      'Medical Receptionist',
      'Use “recep” as typed',
    ]);
    fireEvent.click(screen.getByRole('option', { name: 'Hotel Receptionist' }));
    expect(role().value).toBe('Hotel Receptionist');
    create();
    await waitFor(() => expect(net.createPerson).toHaveBeenCalled());
    expect(net.createPerson.mock.calls[0]![1].file.details.title).toBe('Hotel Receptionist');
  });

  it('keeps a role that isn’t in the list as it was typed', async () => {
    render(<NewPerson />);
    fireEvent.change(name(), { target: { value: 'Tom' } });
    inTeam('Payments');
    fireEvent.change(role(), { target: { value: 'Falconer' } });
    fireEvent.blur(role());
    create();
    await waitFor(() => expect(net.createPerson).toHaveBeenCalled());
    expect(net.createPerson.mock.calls[0]![1].file.details.title).toBe('Falconer');
  });

  it('offers roles already given to their own people first, and never another account’s', async () => {
    kept.list.mockResolvedValue([
      keptAs('user_sam', 'Night Porter'),
      keptAs('', 'Dog Walker'),
      keptAs('user_other', 'Secret Agent'),
      keptAs('user_sam', ' '),
    ]);
    render(<NewPerson />);
    fireEvent.focus(role());
    await screen.findByRole('option', { name: /Night Porter/ });
    await waitFor(() => expect(options()).toHaveLength(8));
    expect(options().slice(0, 2)).toEqual(['Dog WalkerUsed Before', 'Night PorterUsed Before']);
    fireEvent.change(role(), { target: { value: 'secret' } });
    expect(screen.queryByRole('option', { name: /Secret Agent/ })).toBeNull();
  });

  it('is plain typing when this browser’s people can’t be read', async () => {
    kept.list.mockRejectedValue(new Error('no store'));
    render(<NewPerson />);
    fireEvent.change(role(), { target: { value: 'nurse' } });
    expect(await screen.findByRole('option', { name: 'Registered Nurse' })).toBeTruthy();
  });

  it('tells a screen reader how many there are, and when there are none', async () => {
    render(<NewPerson />);
    fireEvent.change(role(), { target: { value: 'recep' } });
    expect(await screen.findByText('3 suggestions')).toBeTruthy();
    fireEvent.change(role(), { target: { value: 'zzz' } });
    expect(screen.getByText('No suggestions').getAttribute('role')).toBe('status');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('wraps with the arrows, and a press elsewhere puts the list away', async () => {
    render(<NewPerson />);
    fireEvent.change(role(), { target: { value: 'recep' } });
    await screen.findByRole('option', { name: 'Hotel Receptionist' });
    const on = () => chosen()?.textContent;
    expect(on()).toBe('Receptionist');
    fireEvent.keyDown(role(), { key: 'ArrowUp' });
    expect(on()).toMatch(/as typed/);
    fireEvent.keyDown(role(), { key: 'ArrowDown' });
    expect(on()).toBe('Receptionist');
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'New Person' }));
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('keeps the focus by mousedown alone, as a prevented pointerdown loses a tap’s click in WebKit', () => {
    render(<NewPerson />);
    fireEvent.focus(role());
    const row = within(screen.getByRole('listbox')).getAllByRole('option')[0]!;
    // false: the event was cancelled.
    expect(fireEvent.pointerDown(row)).toBe(true);
    expect(fireEvent.mouseDown(row)).toBe(false);
  });
  it('moves the highlight for a mouse, and not for a finger that may be scrolling', async () => {
    render(<NewPerson />);
    fireEvent.change(role(), { target: { value: 'recep' } });
    const row = await screen.findByRole('option', { name: 'Hotel Receptionist' });
    fireEvent.pointerMove(row, { pointerType: 'touch' });
    expect(row.getAttribute('aria-selected')).toBe('false');
    fireEvent.pointerMove(row, { pointerType: 'mouse' });
    expect(row.getAttribute('aria-selected')).toBe('true');
  });
});

describe('Team', () => {
  it('offers the account’s teams as it takes focus', () => {
    render(<NewPerson />);
    fireEvent.focus(team());
    expect(options()).toEqual(['SStorefront']);
  });

  it('is plain typing with no list, no error and nothing said when signed out', () => {
    account = { ...SAM, accountUserId: null };
    render(<NewPerson />);
    fireEvent.focus(team());
    inTeam('Store');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.queryByText('No suggestions')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(team().value).toBe('Store');
  });
});

it('opens no list for the focus the page gives the name field', async () => {
  render(<NewPerson />);
  await waitFor(() => expect(name().getAttribute('placeholder')).toMatch(/pick a teammate/));
  expect(document.activeElement).toBe(name());
  expect(screen.queryByRole('listbox')).toBeNull();
});

describe('on a phone', () => {
  const phone = () =>
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: media.includes('max-width: 639'),
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));

  it('has nothing behind the form, where a computer has one solid colour, the one chosen', () => {
    phone();
    render(<NewPerson />);
    expect(document.body.dataset.modalGround).toBeUndefined();
    cleanup();
    vi.unstubAllGlobals();
    render(<NewPerson />);
    expect(document.body.dataset.modalGround).toBe('gold');
    fireEvent.change(name(), { target: { value: 'Tom' } });
    inTeam('Payments');
    press('Next');
    press('Ocean');
    expect(document.body.dataset.modalGround).toBe('ocean');
  });

  it('fixes nothing in place, and keeps the bar, the fields, the note and the buttons in that order', () => {
    phone();
    account = { ...SAM, accountUserId: null };
    render(<NewPerson />);
    const form = screen.getByRole('dialog').querySelector('form')!;
    expect([...form.children].map((part) => part.tagName)).toEqual(['HEADER', 'DIV', 'FOOTER']);
    expect(
      [...form.querySelectorAll('[class]')].filter((el) => /\b(sticky|fixed)\b/.test(el.className)),
    ).toEqual([]);
    const [, body, foot] = form.children;
    expect(body!.className).toMatch(/phone:overflow-visible/);
    expect(foot!.className).toMatch(/phone:mt-auto/);
    expect(foot!.firstElementChild!.textContent).toMatch(/^Their records stay in this browser/);
  });
});
