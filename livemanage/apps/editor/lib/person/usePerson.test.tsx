// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const askPerson = vi.hoisted(() => vi.fn());
vi.mock('./client', () => ({ askPerson }));
import { refusalWords, statusOf, usePerson } from './usePerson';

const as = { who: { id: 'user_1', name: 'Sam' } };
const person = (name: string) => ({ ok: true, body: { name } });
const refused = (status: number, error?: string) => ({ ok: false, status, body: { error } });

beforeEach(() => askPerson.mockReset());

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
