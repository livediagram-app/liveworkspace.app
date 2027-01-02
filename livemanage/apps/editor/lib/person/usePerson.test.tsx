// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket, look } from '@/test/live-sockets';

const askPerson = vi.hoisted(() => vi.fn());
const ticket = vi.hoisted(() => vi.fn());
vi.mock('./client', () => ({ askPerson }));
vi.mock('../api/core', async (real) => ({
  ...(await real<object>()),
  apiFetch: ticket,
  apiHeaders: async () => ({}),
}));
import { refusalWords, statusOf, usePerson } from './usePerson';

const as = { who: { id: 'user_1', name: 'Sam' } };
const person = (name: string) => ({ ok: true, body: { name } });
const refused = (status: number, error?: string) => ({ ok: false, status, body: { error } });

beforeEach(() => {
  askPerson.mockReset();
  FakeSocket.install();
  ticket.mockReset().mockImplementation(async () => new Response('{}', { status: 404 }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('one person on screen', () => {
  it('reads nothing until it knows who is asking', () => {
    const { result } = renderHook(() => usePerson('p1', null));
    expect(result.current.state).toEqual({ status: 'loading' });
    expect(askPerson).not.toHaveBeenCalled();
  });
  it('shows what it read, and reads again after a change', async () => {
    askPerson.mockResolvedValueOnce(person('Priya'));
    const { result } = renderHook(() => usePerson('p1', as));
    await waitFor(() => expect(result.current.state).toMatchObject({ person: { name: 'Priya' } }));
    askPerson.mockResolvedValueOnce({ ok: true, body: {} }).mockResolvedValueOnce(person('Pri'));
    await act(async () => void (await result.current.act('PATCH', '', { name: 'Pri' })));
    expect(result.current.state).toMatchObject({ person: { name: 'Pri' } });
  });
  it('keeps what is on screen through a lost connection, and drops it with the access', async () => {
    askPerson.mockResolvedValueOnce(person('Priya'));
    const { result } = renderHook(() => usePerson('p1', as));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    askPerson.mockRejectedValueOnce(new TypeError('offline'));
    await act(() => result.current.reload());
    expect(result.current.state.status).toBe('ready');
    askPerson.mockResolvedValueOnce(refused(404));
    await act(() => result.current.reload());
    expect(result.current.state.status).toBe('missing');
  });
  it('never lets a slow read put older records back', async () => {
    askPerson.mockResolvedValueOnce(person('first'));
    const { result } = renderHook(() => usePerson('p1', as));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    let slow: (value: unknown) => void = () => {};
    askPerson.mockReturnValueOnce(new Promise((resolve) => (slow = resolve)));
    askPerson.mockResolvedValueOnce(person('new'));
    await act(async () => {
      const older = result.current.reload();
      await result.current.reload();
      slow(person('old'));
      await older;
    });
    expect(result.current.state).toMatchObject({ person: { name: 'new' } });
  });
});

describe('how often it asks by itself', () => {
  async function open(listens: boolean) {
    vi.useFakeTimers({ now: 1_800_000_000_000 });
    if (listens)
      ticket.mockImplementation(async () =>
        Response.json({ path: '/live/p1?t=1', lastsMs: 600_000 }),
      );
    askPerson.mockResolvedValue({ ok: true, body: { name: 'Priya', savedAt: 5 } });
    renderHook(() => usePerson('p1', as));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(FakeSocket.open()).toHaveLength(listens ? 1 : 0);
    askPerson.mockClear();
  }
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it('every 30 seconds while nobody tells it, and only while it is looked at', async () => {
    await open(false);
    await pass(60_000);
    expect(askPerson).toHaveBeenCalledTimes(2);
    look('hidden');
    await pass(120_000);
    expect(askPerson).toHaveBeenCalledTimes(2);
    look('visible');
    expect(askPerson).toHaveBeenCalledTimes(3);
  });
  it('every five minutes while it is told of changes', async () => {
    await open(true);
    await pass(4.5 * 60_000);
    expect(askPerson).not.toHaveBeenCalled();
    await pass(60_000);
    expect(askPerson).toHaveBeenCalledTimes(1);
  });
});

it('tells a missing person from one in the Trash or the Archive', () => {
  expect([404, 403, 410, 500].map((s) => statusOf(s))).toEqual([
    'missing',
    'missing',
    'trashed',
    'failed',
  ]);
  expect(statusOf(409, 'archived')).toBe('archived');
});

it('says each refusal in words of its own', () => {
  const words = [
    refusalWords({ status: 0, body: {} }),
    refusalWords({ status: 409, body: { error: 'conflict' } }),
    refusalWords({ status: 413, body: { error: 'file_full' } }),
    refusalWords({ status: 409, body: { error: 'too_many_records' } }),
    refusalWords({ status: 403, body: {} }),
    refusalWords({ status: 404, body: {} }),
    refusalWords({ status: 500, body: {} }),
  ];
  expect(new Set(words).size).toBe(words.length);
});
