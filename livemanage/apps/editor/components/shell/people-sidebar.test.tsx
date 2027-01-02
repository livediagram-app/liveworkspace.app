// @vitest-environment jsdom
// The sidebar beside an open person, as what is in it changes somewhere else (docs/specs/007-editor/screens.md "The sidebar").
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { IndexError } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket } from '@/test/live-sockets';
import { onScreen, wide } from '@/test/on-screen';
import { PeopleSidebar, patched } from './PeopleSidebar';

type Row = { id: string; app: string; title: string; summary: { team?: string; colour?: string } };
const net = vi.hoisted(() => ({
  rows: [] as unknown[],
  list: vi.fn<() => Promise<unknown>>(),
  ticket: vi.fn<(url: string, init: { body?: string }) => Promise<Response>>(),
}));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({
  indexClient: { listItems: net.list },
}));
vi.mock('@/lib/api/core', async (real) => ({
  ...(await real<object>()),
  apiFetch: net.ticket,
  apiHeaders: async () => ({}),
}));
vi.mock('../person/Banner', () => ({ MoreMenu: () => null }));

const row = (id: string, title: string, team = ''): Row => ({
  id,
  app: 'livemanage',
  title,
  summary: { team },
});
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const SHOWN = {
  roomy: true,
  open: true,
  sized: { width: 260, set() {}, commit() {}, reset() {}, cancel() {} },
  width: 260,
} as unknown as Parameters<typeof PeopleSidebar>[0]['shown'];
const listed = () =>
  within(screen.getByRole('navigation', { name: 'People' }))
    .getAllByRole('link')
    .map((a) => a.textContent?.replace(/^[A-Z?]{1,2}(?=[A-Z])/, ''));
/** The index has something new, and the space's pages are told. */
async function changed(rows: Row[]) {
  net.rows = rows;
  await act(async () => FakeSocket.open()[0]!.say('changed'));
  await pass(500);
}
async function beside(shown: Parameters<typeof onScreen>[1] = {}, teamId: string | null = null) {
  onScreen(<PeopleSidebar logo={null} stale={false} teamId={teamId} shown={SHOWN} />, shown);
  await pass(0);
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  vi.spyOn(Math, 'random').mockReturnValue(0);
  FakeSocket.install();
  wide(1440);
  net.rows = [row('p2', 'Ada'), row('p3', 'Bo'), row('p4', 'Cy')];
  net.list.mockReset().mockImplementation(async () => ({ items: net.rows, nextCursor: null }));
  net.ticket
    .mockReset()
    .mockImplementation(async () => Response.json({ path: '/live/x?t=1', lastsMs: 600_000 }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('beside an open person', () => {
  it('a rename shows with no refresh, within a second of being told', async () => {
    await beside();
    expect(listed()).toContain('Bo');
    await changed([row('p2', 'Ada'), row('p3', 'Bea'), row('p4', 'Cy')]);
    expect(listed()).toContain('Bea');
    expect(listed()).not.toContain('Bo');
  });
  it('someone added, gone or in another team shows the same way', async () => {
    await beside();
    await changed([...(net.rows as Row[]), row('p5', 'Di')]);
    expect(listed()).toContain('Di');
    await pass(20_000);
    await changed([row('p2', 'Ada', 'Storefront'), row('p5', 'Di')]);
    expect(listed()).not.toContain('Bo');
    expect(
      within(screen.getByRole('list', { name: 'Storefront' })).getAllByRole('link'),
    ).toHaveLength(1);
  });
  it('asks to listen to the space it lists: My Work, or the team', async () => {
    await beside();
    expect(net.ticket.mock.calls.map(([, init]) => init.body)).toEqual(['{"space":"personal"}']);
    cleanup();
    net.ticket.mockClear();
    await beside({}, 'team_1');
    expect(net.ticket.mock.calls.map(([, init]) => init.body)).toEqual(['{"space":"team_1"}']);
  });
  it('someone kept in this browser listens to nothing', async () => {
    await beside({ offline: true });
    expect(net.ticket).not.toHaveBeenCalled();
    expect(FakeSocket.all).toEqual([]);
  });
  it('keeps each row’s own element, where the list is scrolled to and what is searched for', async () => {
    net.rows = Array.from({ length: 20 }, (_, n) => row(`q${n}`, `Person ${n}`));
    await beside();
    const nav = screen.getByRole('navigation', { name: 'People' });
    nav.scrollTop = 120;
    const before = within(nav).getByText('Person 7').closest('a');
    fireEvent.change(screen.getByLabelText('Find a person or team'), {
      target: { value: 'person' },
    });
    await changed([...(net.rows as Row[]).filter((r) => r.id !== 'q3'), row('q3', 'Person Three')]);
    expect(screen.getByLabelText<HTMLInputElement>('Find a person or team').value).toBe('person');
    expect(within(nav).getByText('Person 7').closest('a')).toBe(before);
    expect(within(nav).getByText('Person Three')).toBeTruthy();
    expect(nav.scrollTop).toBe(120);
  });
  it('never goes back to loading while it reads again', async () => {
    await beside();
    let answer: (v: unknown) => void = () => {};
    net.list.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await act(async () => FakeSocket.open()[0]!.say('changed'));
    await pass(1_000);
    expect(screen.queryByLabelText('Loading people')).toBeNull();
    expect(listed()).toContain('Bo');
    await act(async () => answer({ items: [row('p2', 'Ada')], nextCursor: null }));
    expect(listed()).not.toContain('Bo');
  });
  it('twenty changes at once are one read', async () => {
    await beside();
    net.list.mockClear();
    for (let n = 0; n < 20; n++) FakeSocket.open()[0]!.say('changed');
    await pass(1_000);
    expect(net.list).toHaveBeenCalledTimes(1);
  });
  it('catches up after a dropped connection', async () => {
    await beside();
    await act(async () => FakeSocket.open()[0]!.drop());
    net.rows = [row('p2', 'Ada Renamed')];
    await pass(2_000);
    await act(async () => FakeSocket.open()[0]!.say('changed'));
    await pass(1_500);
    expect(listed()).toContain('Ada Renamed');
  });
  it('a read that fails keeps who is listed, and one that is refused doesn’t', async () => {
    await beside({}, 'team_1');
    net.list.mockRejectedValueOnce(new TypeError('no network'));
    await changed(net.rows as Row[]);
    expect(listed()).toContain('Bo');
    await pass(20_000);
    net.list.mockRejectedValue(new IndexError(403, 'not_team_member'));
    await changed(net.rows as Row[]);
    expect(listed()).not.toContain('Bo');
    expect(screen.getByText('The others didn’t load.')).toBeTruthy();
  });
});

it('keeps every row that is as it was, and the list itself when nothing changed', () => {
  const one = (id: string, name: string) =>
    ({ id, name, href: id, photo: null, colour: 'gold', team: '' }) as const;
  const was = [one('a', 'Ada'), one('b', 'Bo')];
  expect(patched(was, [one('a', 'Ada'), one('b', 'Bo')])).toBe(was);
  const now = patched(was, [one('a', 'Ada'), one('b', 'Bea')]);
  expect(now[0]).toBe(was[0]);
  expect(now[1]).toMatchObject({ name: 'Bea' });
  expect(patched(was, [one('a', 'Ada')])).toEqual([was[0]]);
  expect(patched(was, [...was, one('c', 'Cy')])).toHaveLength(3);
});
