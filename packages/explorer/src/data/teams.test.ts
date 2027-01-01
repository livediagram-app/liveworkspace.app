// The teams client's answers to New Team when accounts didn't answer in time (Work Tracker 1071): the account
// API's own 504 code, or the router's bare 504 for the same request, both read "may have been made".
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTeamsHost, joinRequestErrorMessage, teamErrorMessage } from './teams';

const answering = (response: Response) =>
  createTeamsHost({ baseUrl: '/api/workspace/account', fetch: vi.fn(async () => response) });

describe('New Team with no answer in time', () => {
  it('reads the account API’s 504 code and the router’s bare 504 as unconfirmed', async () => {
    const coded = await answering(
      Response.json({ error: 'team_create_unconfirmed' }, { status: 504 }),
    ).create({ name: 'Ops' });
    const router = await answering(
      new Response('router: liveworkspace at https://x did not answer in time', { status: 504 }),
    ).create({ name: 'Ops' });
    expect(coded).toEqual({ ok: false, error: 'team_create_unconfirmed' });
    expect(router).toEqual({ ok: false, error: 'team_create_unconfirmed' });
  });

  it('keeps a bare 504 on any other change a plain failure, and words a 503 as the server’s', async () => {
    const renamed = await answering(new Response('', { status: 504 })).update('t1', {
      name: 'Ops',
    });
    const created = await answering(new Response('', { status: 503 })).create({ name: 'Ops' });
    expect(renamed).toEqual({ ok: false, error: 'failed' });
    expect(created).toEqual({ ok: false, error: 'server_error' });
    expect(teamErrorMessage('server_error')).toBe(
      'Something went wrong on our side. Try again in a moment.',
    );
    expect(teamErrorMessage('failed')).toBe('Something went wrong. Try again.');
  });

  it('words it as a check, never a retry', () => {
    expect(teamErrorMessage('team_create_unconfirmed')).toBe(
      'The team may have been made. Refresh to check.',
    );
    expect(teamErrorMessage('team_not_made')).toBe('No team was made. You can create it now.');
  });
});

describe('resending an invitation', () => {
  it('posts to the member’s resend route by the bearer, and answers null', async () => {
    const fetch = vi.fn(async () => Response.json({ id: 'm 1' }));
    const host = createTeamsHost({
      baseUrl: '/api/workspace/account',
      fetch,
      token: async () => 'tok',
    });
    expect(await host.resendInvite('t/1', 'm 1')).toEqual({ ok: true, value: null });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/workspace/account/teams/t%2F1/members/m%201/resend');
    expect(init.method).toBe('POST');
    expect(init.body).toBeUndefined();
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer tok');
  });

  it('answers the account API’s refusal, worded', async () => {
    const tooSoon = await answering(
      Response.json({ error: 'resend_too_soon' }, { status: 429 }),
    ).resendInvite('t1', 'm1');
    expect(tooSoon).toEqual({ ok: false, error: 'resend_too_soon' });
    expect(teamErrorMessage('resend_too_soon')).toBe(
      'This invitation was just sent. Try again in a few minutes.',
    );
    expect(teamErrorMessage('invite_not_found')).toBe(
      'That invitation is no longer open. Invite the address again.',
    );
  });
});

describe("Merge Organisations' choices", () => {
  it('reads them, with their counts, in one request', async () => {
    const choices = [{ id: 'org_b', name: 'Acme', teams: 2, people: 9 }];
    const fetch = vi.fn(async () => Response.json({ choices }));
    const host = createTeamsHost({ baseUrl: '/api/workspace/account', fetch });
    expect(await host.mergeChoices!('org a')).toEqual(choices);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((fetch.mock.calls[0] as unknown as [string])[0]).toBe(
      '/api/workspace/account/organisations/org%20a/merge',
    );
  });

  it('answers an empty list when the account API leaves them out', async () => {
    expect(await answering(Response.json({})).mergeChoices!('org_a')).toEqual([]);
  });
});

describe('joinRequestErrorMessage', () => {
  it('names the requester, not the admin answering, at the 50 teams a person may be in', () => {
    expect(joinRequestErrorMessage('team_limit_reached', 'Bea Lee')).toBe(
      'Bea Lee is in 50 teams already, the most anyone can be in.',
    );
    expect(joinRequestErrorMessage('team_limit_reached', null)).toBe(
      'They are in 50 teams already, the most anyone can be in.',
    );
    expect(joinRequestErrorMessage('member_limit_reached', 'Bea Lee')).toBe(
      teamErrorMessage('member_limit_reached'),
    );
  });
});

// liveworkspace/docs/specs/003-accounts/ending-a-space.md
describe('ending a space', () => {
  const recording = (body: object) => {
    const fetch = vi.fn(async () => Response.json(body));
    const host = createTeamsHost({ baseUrl: '/a', fetch });
    const sent = () => {
      const [url, init] = fetch.mock.lastCall as unknown as [
        string,
        { method: string; body?: string },
      ];
      return [
        init.method,
        url,
        init.body === undefined ? null : (JSON.parse(init.body) as unknown),
      ];
    };
    return { host, sent };
  };

  it('sends what was chosen as a space is deleted or left, and nothing when nothing was', async () => {
    const { host, sent } = recording({ removed: 'self' });
    const ending = { files: 'delete' as const, count: 3, defaultSpaceId: 't2' };
    expect(await host.remove('t/1', ending)).toEqual({ ok: true, value: null });
    expect(sent()).toEqual(['DELETE', '/a/teams/t%2F1', ending]);
    await host.remove('t1');
    expect(sent()).toEqual(['DELETE', '/a/teams/t1', null]);
    expect(await host.removeMember('t1', 'm1', { defaultSpaceId: 't2' })).toEqual({
      ok: true,
      value: { teamDeleted: false, removed: 'self' },
    });
    expect(sent()).toEqual(['DELETE', '/a/teams/t1/members/m1', { defaultSpaceId: 't2' }]);
  });

  it('sets the default space, null for their own', async () => {
    const { host, sent } = recording({});
    expect(await host.setDefaultSpace!(null)).toEqual({ ok: true, value: null });
    expect(sent()).toEqual(['PUT', '/a/default-space', { spaceId: null }]);
  });

  it('reads who has no space of their own and where new files go, none from an older accounts', async () => {
    const list = { teams: [], invitations: [] };
    const now = recording({ ...list, noOwn: true, defaultSpace: { id: 't1', ask: true } });
    expect(await now.host.myTeams()).toMatchObject({
      noOwn: true,
      defaultSpace: { id: 't1', ask: true },
    });
    expect(await recording(list).host.myTeams()).toMatchObject({
      noOwn: false,
      defaultSpace: { id: null, ask: false },
    });
  });
});

describe('what loads with the first change', () => {
  afterEach(() => {
    vi.doUnmock('./team-calls');
    vi.resetModules();
  });

  it('fails as one that never arrived while its code can’t be fetched, and is fetched again after', async () => {
    vi.resetModules();
    let away = true;
    vi.doMock('./team-calls', async (original) => {
      if (away) throw new TypeError('Failed to fetch dynamically imported module');
      return original();
    });
    const fetch = vi.fn(async () => Response.json({ choices: [] }));
    const fresh = (await import('./teams')).createTeamsHost({ baseUrl: '/a', fetch });
    expect(await fresh.remove('t1')).toEqual({ ok: false, error: 'offline' });
    await expect(fresh.mergeChoices!('o1')).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
    away = false;
    vi.resetModules();
    vi.doUnmock('./team-calls');
    expect(await fresh.mergeChoices!('o1')).toEqual([]);
    expect(await fresh.remove('t1')).toEqual({ ok: true, value: null });
  });
});
