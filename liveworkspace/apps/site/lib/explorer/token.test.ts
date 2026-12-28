import { afterEach, describe, expect, it, vi } from 'vitest';
import { renewIdentity } from './new-team';
import { claimsOf, resetWorkspaceIdentity, teamsOfToken, workspaceIdentity } from './token';

// A token as accounts signs it: its payload UTF-8 JSON, base64url without padding (the signature is not read here).
const tokenOf = (claims: unknown) => {
  const bytes = new TextEncoder().encode(JSON.stringify(claims));
  const payload = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `e30.${payload}.sig`;
};

describe('reading a token', () => {
  it('reads team names beyond ASCII as they were named', () => {
    const token = tokenOf({
      sub: 'user_ada',
      teams: [
        { id: 'team_1', name: 'Équipe Café' },
        { id: 'team_2', name: 'デザイン 🎨' },
      ],
    });
    expect(teamsOfToken(token)).toEqual([
      { id: 'team_1', name: 'Équipe Café' },
      { id: 'team_2', name: 'デザイン 🎨' },
    ]);
    expect(claimsOf(token).sub).toBe('user_ada');
  });

  it('reads none from no token, a malformed one, or one without teams', () => {
    expect(teamsOfToken(null)).toEqual([]);
    expect(teamsOfToken('nope')).toEqual([]);
    expect(teamsOfToken('a.!!!.b')).toEqual([]);
    expect(teamsOfToken(tokenOf({ sub: 'guest_1' }))).toEqual([]);
    expect(teamsOfToken(tokenOf({ teams: [{ id: 7 }, { id: 'team_3', name: 'Ops' }] }))).toEqual([
      { id: 'team_3', name: 'Ops' },
    ]);
  });
});

describe('two changes to the teams together', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetWorkspaceIdentity();
  });

  it('keep the newest token, whichever is answered last', async () => {
    const answers: ((teams: string[]) => void)[] = [];
    vi.stubGlobal(
      'fetch',
      () =>
        new Promise<Response>((resolve) =>
          answers.push((ids) =>
            resolve(
              Response.json({
                token: tokenOf({ sub: 'user_1', teams: ids.map((id) => ({ id, name: id })) }),
                kind: 'account',
                sub: 'user_1',
                expiresAt: Date.now() + 600_000,
              }),
            ),
          ),
        ),
    );
    const first = renewIdentity();
    const second = renewIdentity();
    await vi.waitFor(() => expect(answers).toHaveLength(2));
    answers[1]!(['t1', 't2']);
    await second;
    answers[0]!(['t1']);
    const both = [
      { id: 't1', name: 't1' },
      { id: 't2', name: 't2' },
    ];
    expect(teamsOfToken((await first)!.token)).toEqual(both);
    expect(teamsOfToken((await workspaceIdentity())!.token)).toEqual(both);
  });
});
