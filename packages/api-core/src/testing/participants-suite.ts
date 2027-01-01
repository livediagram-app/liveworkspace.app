import { AccountCallTimeout, ProfileError } from '@liveworkspace/auth-client';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Bound, TestRouteOptions } from './bindings';

// The participants route (docs/specs/014-identity/auth-and-guest-access.md), over the product's mocked profiles. GET is
// deliberately open (ids and display fields already leak through the room). PUT is the security-sensitive path: it must
// reject an unauthenticated caller (400) and, critically, a caller trying to rewrite a participant id that isn't their
// own resolved owner (403), the impersonation guard, since a participant's name and colour show across every item they
// collaborate on.
export function describeParticipants(f: {
  handleParticipants: Bound<[ctx: unknown], Promise<Response>>;
  makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
  /** The product's mocked read and write of a profile (tested on its own). */
  readProfile: Mock;
  saveProfile: Mock;
  /** How a profile's picture reaches the route: with the profile, or asked for apart. Null for liveplanner, which tests
   *  what it asks for. */
  picture: {
    arrange: (profile: object, url: string) => void;
    /** What the route asked for, after one signed-in reader and two others. */
    check: () => void;
  } | null;
  /** Whether a write answers null where a deployment keeps no profiles, and the route echoes what was sent. */
  keepsNone: boolean;
}): void {
  // Guest-shaped context: resolveOwner yields 'owner-1' unless overridden.
  const makeCtx = (
    method: string,
    path: string,
    opts: { owner?: string | null; body?: unknown } = {},
  ) =>
    f.makeTestRouteContext(method, path, {
      body: opts.body,
      owner: opts.owner === undefined ? 'owner-1' : opts.owner,
      accountUserId: null,
    });

  describe('the participants route', () => {
    beforeEach(() => {
      f.readProfile.mockReset();
      f.saveProfile.mockReset();
    });

    it('GET is open and returns the participant', async () => {
      f.readProfile.mockResolvedValue({
        id: 'p1',
        name: 'Ann',
        color: '#fff',
        createdAt: 0,
      });
      const res = await f.handleParticipants(
        makeCtx('GET', '/api/participants/p1', { owner: null }),
      );
      expect(res.status).toBe(200);
    });

    // docs/specs/014-identity/profile-picture.md §3: the Google picture goes to a signed-in account alone.
    it.runIf(f.picture)(
      'GET answers the picture to a signed-in account, and never to a guest or a link visitor',
      async () => {
        const url = 'https://lh3.googleusercontent.com/a/ann=s96-c';
        f.picture!.arrange({ id: 'p1', name: 'Ann', color: '#fff', createdAt: 0 }, url);
        const read = async (opts: TestRouteOptions) => {
          const ctx = f.makeTestRouteContext('GET', '/api/participants/p1', opts);
          const res = await f.handleParticipants(ctx);
          return (await res.json<{ participant: { picture?: string } }>()).participant;
        };
        const signedIn = await read({ owner: 'user_me', accountUserId: 'user_me' });
        expect(signedIn.picture).toBe(url);
        for (const owner of ['owner-1', null]) {
          expect(await read({ owner, accountUserId: null })).not.toHaveProperty('picture');
        }
        f.picture!.check();
      },
    );

    it('GET 404 for an unknown participant', async () => {
      f.readProfile.mockResolvedValue(null);
      const res = await f.handleParticipants(makeCtx('GET', '/api/participants/p9'));
      expect(res.status).toBe(404);
    });

    // docs/specs/015-api/api.md: a caller's own profile not saved yet is expected state, not an error.
    it('GET answers null for the caller own id before a profile is saved', async () => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => {});
      f.readProfile.mockResolvedValue(null);
      const res = await f.handleParticipants(makeCtx('GET', '/api/participants/owner-1'));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ participant: null });
      expect(info).toHaveBeenCalledWith('[participants] self_absent');
    });

    it('GET still 404s an absent id that is not the caller, signed out or as someone else', async () => {
      f.readProfile.mockResolvedValue(null);
      for (const owner of [null, 'owner-2']) {
        const res = await f.handleParticipants(
          makeCtx('GET', '/api/participants/owner-1', { owner }),
        );
        expect(res.status).toBe(404);
      }
    });

    it('PUT 400 when no owner resolves', async () => {
      const res = await f.handleParticipants(
        makeCtx('PUT', '/api/participants/p1', { owner: null, body: { name: 'X', color: '#000' } }),
      );
      expect(res.status).toBe(400);
    });

    it('PUT 403 when the caller is not the participant (impersonation guard)', async () => {
      const res = await f.handleParticipants(
        makeCtx('PUT', '/api/participants/victim', {
          owner: 'attacker',
          body: { name: 'X', color: '#000' },
        }),
      );
      expect(res.status).toBe(403);
      expect(f.saveProfile).not.toHaveBeenCalled();
    });

    it('PUT 400 on missing name/color', async () => {
      const res = await f.handleParticipants(
        makeCtx('PUT', '/api/participants/owner-1', { owner: 'owner-1', body: { name: '' } }),
      );
      expect(res.status).toBe(400);
    });

    it('PUT 400 on a name or colour that is not a string, or a colour that could load something', async () => {
      for (const body of [
        { name: {}, color: '#abc' },
        { name: 'Ann', color: 7 },
        { name: 'Ann', color: 'red),url(//tracker.example/x),linear-gradient(red' },
      ]) {
        const res = await f.handleParticipants(
          makeCtx('PUT', '/api/participants/owner-1', { owner: 'owner-1', body }),
        );
        expect(res.status).toBe(400);
      }
      expect(f.saveProfile).not.toHaveBeenCalled();
    });

    it('PUT 200 when the caller updates their own participant', async () => {
      f.saveProfile.mockResolvedValue({
        id: 'owner-1',
        name: 'Ann',
        color: '#abc',
        createdAt: 5,
      });
      const res = await f.handleParticipants(
        makeCtx('PUT', '/api/participants/owner-1', {
          owner: 'owner-1',
          body: { name: 'Ann', color: '#abc' },
        }),
      );
      expect(res.status).toBe(200);
      expect(f.saveProfile).toHaveBeenCalledWith(expect.anything(), 'owner-1', {
        name: 'Ann',
        color: '#abc',
      });
      expect(await res.json()).toEqual({
        participant: { id: 'owner-1', name: 'Ann', color: '#abc', createdAt: 5 },
      });
    });

    it.runIf(f.keepsNone)(
      'PUT echoes the values when this deployment keeps no profiles (guest-only)',
      async () => {
        f.saveProfile.mockResolvedValue(null);
        const res = await f.handleParticipants(
          makeCtx('PUT', '/api/participants/owner-1', {
            owner: 'owner-1',
            body: { name: 'Ann', color: '#abc' },
          }),
        );
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ participant: { id: 'owner-1', name: 'Ann' } });
      },
    );

    it('PUT 400 when liveworkspace refuses the values', async () => {
      f.saveProfile.mockRejectedValue(new ProfileError(400, 'invalid_name'));
      const res = await f.handleParticipants(
        makeCtx('PUT', '/api/participants/owner-1', {
          owner: 'owner-1',
          body: { name: 'Ann', color: '#abc' },
        }),
      );
      expect(res.status).toBe(400);
    });

    // Work Tracker 2009: liveworkspace failing on its side (a 5xx, a timeout, a dropped connection) is no crash of
    // ours. It answered `Error·Api·Internal.Put.Participants` and a 500 before; now a 503 the editor shrugs off.
    it.each([
      ['a 5xx from liveworkspace', new Error('profile write failed: 503')],
      ['no answer in time', new AccountCallTimeout('/profiles/write', 10_000, false)],
      ['a dropped connection', new TypeError('Network connection lost.')],
    ])('PUT 503 profile_unavailable, never a throw, on %s', async (_case, failure) => {
      f.saveProfile.mockRejectedValue(failure);
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const res = await f.handleParticipants(
        makeCtx('PUT', '/api/participants/owner-1', {
          owner: 'owner-1',
          body: { name: 'Ann', color: '#abc' },
        }),
      );
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: 'profile_unavailable' });
      expect(warn).toHaveBeenCalledWith('[participants] save_failed', {
        error: String(failure),
      });
      warn.mockRestore();
    });
  });
}
