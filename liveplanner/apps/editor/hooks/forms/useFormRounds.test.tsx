// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startRound, type FormDefinition } from '@liveplanner/forms';
import { useFormRounds } from './useFormRounds';

// Starting and renaming a round from the Summary (docs/specs/030-forms/forms.md "Starting and naming a round").

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
const fetched = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/core', async (original) => ({
  ...(await original<typeof import('@/lib/api/core')>()),
  apiFetch: fetched,
  apiHeaders: async () => ({}),
}));

const FORM: FormDefinition = { v: 1, heading: 'Pulse', sections: [] };
const TWO = startRound(FORM, { now: 5, received: 1 });
const quietly = vi.fn();
const hook = (over: object = {}) =>
  renderHook(() =>
    useFormRounds({
      projectId: 'p1',
      tabId: 't1',
      ownerId: 'o',
      share: null,
      canEdit: true,
      published: true,
      changeFormQuietly: quietly,
      ...over,
    }),
  ).result.current;
const answer = (body: object, status = 201) =>
  fetched.mockResolvedValueOnce(Response.json(body, { status }));
const applied = () => quietly.mock.calls[0]![0] as (f: FormDefinition) => FormDefinition;

beforeEach(() => {
  fetched.mockReset();
  quietly.mockReset();
  track.mockReset();
});

describe('useFormRounds', () => {
  it('is an Editor’s, of a published form on the server', () => {
    expect(hook()).toBeDefined();
    for (const no of [{ canEdit: false }, { published: false }, { projectId: null }])
      expect(hook(no)).toBeUndefined();
  });

  it('starts a round and puts it on the form at once, keeping what else is there', async () => {
    answer({ form: TWO, round: 2, rev: 3 });
    expect(await hook()!.start(1, 'Round 2')).toBeNull();
    const [url, init] = fetched.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/projects\/p1\/tabs\/t1\/form-rounds$/);
    expect([init.method, init.body]).toEqual(['POST', '{"after":1,"name":"Round 2"}']);
    const mine = { ...FORM, description: 'Mine' };
    expect(applied()(mine)).toEqual({ ...mine, rounds: TWO.rounds });
    // Brought by the room already: nothing changes.
    expect(applied()(TWO)).toBe(TWO);
    expect(track).toHaveBeenCalledWith('Form', 'Started', 'Round');
  });

  it('renames one', async () => {
    answer({ form: TWO, round: 2, rev: 3 }, 200);
    expect(await hook()!.rename(2, 'March')).toBeNull();
    expect((fetched.mock.calls[0] as [string, RequestInit])[1]).toMatchObject({
      method: 'PUT',
      body: '{"round":2,"name":"March"}',
    });
    expect(track).toHaveBeenCalledWith('Form', 'Renamed', 'Round');
  });

  it('says why it could not, and changes nothing', async () => {
    answer({ error: 'round_changed', round: 2 }, 409);
    expect(await hook()!.start(1, 'x')).toMatch(/^Someone else has just started a round/);
    answer({ error: 'round_name_taken' }, 409);
    expect(await hook()!.rename(1, 'x')).toMatch(/already has a round/);
    fetched.mockRejectedValueOnce(new Error('offline'));
    expect(await hook()!.start(1, 'x')).toMatch(/^That didn’t work/);
    expect(quietly).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });
});
