import { describeParticipants } from '@liveworkspace/api-core/testing/participants-suite';
import { makeTestRouteContext } from './test-route-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Characterisation tests for handleParticipants (docs/specs/014-identity/auth-and-guest-access.md). GET is
// deliberately open (ids + display fields already leak through the WS
// room). PUT is the security-sensitive path: it must reject
// an unauthenticated caller (400) and, critically, a caller trying to
// rewrite a participant id that isn't their own resolved owner (403) —
// the impersonation guard, since a participant's name + colour shows
// across every project they collaborate on.

const { db } = vi.hoisted(() => ({
  db: {
    getParticipant: vi.fn(),
    saveParticipant: vi.fn(),
  },
}));
// The profile itself is the accounts Worker's (person/profiles.ts, tested on its own).
vi.mock('../person/profiles', () => db);

import type { RouteContext } from './context';
import { handleParticipants } from './participants';

describeParticipants({
  handleParticipants,
  makeTestRouteContext,
  readProfile: db.getParticipant,
  saveProfile: db.saveParticipant,
  picture: null,
  keepsNone: false,
});

// Guest-shaped context: resolveOwner yields 'owner-1' unless overridden.
const makeCtx = (
  method: string,
  path: string,
  opts: { owner?: string | null; body?: unknown } = {},
): RouteContext =>
  makeTestRouteContext(method, path, {
    body: opts.body,
    owner: opts.owner === undefined ? 'owner-1' : opts.owner,
    accountUserId: null,
  });

beforeEach(() => {
  for (const fn of Object.values(db)) fn.mockReset();
});

describe('handleParticipants', () => {
  it('GET asks for the Google picture only for a signed-in account reader', async () => {
    db.getParticipant.mockResolvedValue({ id: 'p1', name: 'Ann', color: '#fff', createdAt: 0 });
    await handleParticipants(makeCtx('GET', '/api/participants/p1', { owner: 'user_reader' }));
    await handleParticipants(
      makeCtx('GET', '/api/participants/p1', {
        owner: 'guest_12345678-1234-1234-1234-123456789abc',
      }),
    );
    await handleParticipants(makeCtx('GET', '/api/participants/p1', { owner: null }));
    expect(db.getParticipant.mock.calls.map((c: unknown[]) => c[2])).toEqual([
      { pictures: true },
      { pictures: false },
      { pictures: false },
    ]);
  });
});
