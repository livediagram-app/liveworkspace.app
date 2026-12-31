// Who may connect, unlock and lock (docs/specs/027-repositories/github-diagrams.md "Who sees and does what", "When a
// diagram is locked"): livediagram's own roles, then GitHub's answer for that person, both asked every time.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANA, BEN, box, CAT, githubWorld, type GithubWorld } from './test-github-world';

let w: GithubWorld;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1, 9) });
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  w = await githubWorld();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const link = async (role: 'edit' | 'participate' | 'view', tabId?: string): Promise<string> => {
  const res = await w.api(ANA, 'POST', '/api/documents/d1/share', {
    body: { role, ...(tabId ? { tabId } : {}) },
  });
  return (await res.json<{ link: { code: string } }>()).link.code;
};
const answerOf = async (res: Response) => ({ status: res.status, ...(await res.json<object>()) });
const team = (person: string, ...ids: string[]) =>
  w.accounts.memberships.set(
    person,
    ids.map((id) => ({ id, name: id, role: 'member' as const })),
  );
const stateNow = () => w.room('d1').object.github.summary()?.state ?? null;

describe('unlocking', () => {
  it('needs one sign-in to GitHub first, which connecting counts as', async () => {
    await w.kept('d1', { push: ['ana', 'ben'] });
    w.person(BEN, 'Ben Ode', 'ben');
    const code = await link('edit');
    expect(await answerOf(await w.move(BEN, 'd1', 'unlock', { code }))).toMatchObject({
      status: 409,
      error: 'github_sign_in',
    });
    expect(await w.view(BEN, 'd1', code)).toMatchObject({ mayUnlock: true, login: null });
    expect(await w.trip(BEN, 'ben', 'sign-in')).toBe('signed-in');
    expect((await w.move(BEN, 'd1', 'unlock', { code })).status).toBe(200);
    expect((await w.move(ANA, 'd1', 'unlock')).status).toBe(409);
  });

  it('whoever adds to a waiting pull request, it stays its opener’s, the commit in their own name', async () => {
    const repo = await w.kept('d1', { push: ['ana', 'ben'] });
    w.person(BEN, 'Ben Ode', 'ben');
    const code = await link('edit');
    await w.trip(BEN, 'ben', 'sign-in');
    const add = async (person: string, label: string, opts: { code?: string }) => {
      expect((await w.move(person, 'd1', 'unlock', opts)).status).toBe(200);
      const tab = { id: 'd1-t1', name: 'One', elements: [box('a'), box('b', label)] };
      expect((await w.save(person, 'd1', tab, opts)).status).toBeLessThan(300);
      expect((await w.move(person, 'd1', 'lock', { ...opts, body: { title: label } })).status).toBe(
        200,
      );
      await w.settle();
    };
    await add(ANA, 'Search', {});
    await add(BEN, 'Cache', { code });
    expect(repo.pulls).toHaveLength(1);
    expect((await w.view(ANA, 'd1'))?.pull).toMatchObject({ by: 'Ana Lima', byYou: true });
    expect(repo.commits.get(repo.pulls[0]!.head)!.by).toBe('ben');
  });

  it('an Editor by link who can only read the repository is told so by name', async () => {
    await w.kept('d1', { private: true, read: ['ben'] });
    w.person(BEN, 'Ben Ode', 'ben');
    const code = await link('edit');
    await w.trip(BEN, 'ben', 'sign-in');
    const res = await answerOf(await w.move(BEN, 'd1', 'unlock', { code }));
    expect(res).toMatchObject({ status: 403, error: 'github_no_push', login: 'ben' });
    expect(stateNow()).toBe('locked');
  });

  it.each(['participate', 'view'] as const)(
    'a %s link never unlocks, whatever GitHub says',
    async (role) => {
      await w.kept('d1', { push: ['ana', 'ben'] });
      w.person(BEN, 'Ben Ode', 'ben');
      const code = await link(role);
      await w.trip(BEN, 'ben', 'sign-in');
      for (const move of ['unlock', 'lock', 'release'] as const)
        expect((await w.move(BEN, 'd1', move, { code })).status).toBe(403);
      expect(await w.view(BEN, 'd1', code)).toMatchObject({ mayUnlock: false, login: null });
    },
  );

  it('nor does an Editor of one tab, a guest, a stranger or nobody', async () => {
    await w.kept('d1', { push: ['ana', 'ben'] });
    w.person(BEN, 'Ben Ode', 'ben');
    await w.trip(BEN, 'ben', 'sign-in');
    const tab = await link('edit', 'd1-t1');
    const whole = await link('edit');
    expect((await w.move(BEN, 'd1', 'unlock', { code: tab })).status).toBe(403);
    expect((await w.move('guest_1', 'd1', 'unlock', { code: whole })).status).toBe(403);
    expect((await w.move(null, 'd1', 'unlock', { code: whole })).status).toBe(403);
    expect((await w.move(BEN, 'd1', 'unlock')).status).toBe(404);
    expect(stateNow()).toBe('locked');
  });

  it('an API token or a workbench session never moves it, even its holder’s', async () => {
    await w.kept();
    await w.move(ANA, 'd1', 'unlock');
    const { object: room } = w.room('d1');
    const route = (over: object, method: string, path: string, body: unknown) =>
      room.route(
        'd1',
        new Request(`https://x.test/api/documents/d1${path}`, {
          method,
          body: JSON.stringify(body),
        }),
        {
          accountUserId: null,
          verifiedUserId: ANA,
          accountEmail: null,
          owner: ANA,
          token: null,
          workbench: null,
          bearer: null,
          teams: null,
          grant: {
            item: 'd1',
            level: 'edit',
            tab: null,
            sub: ANA,
            team: null,
            owner: ANA,
            exp: 9e9,
            shareCode: null,
            token: 'g',
          },
          ...over,
        } as never,
      );
    const token = { token: { id: 'tok' } };
    const workbench = { workbench: { sessionId: 's', ownerId: ANA, level: 'edit' } };
    for (const who of [token, workbench])
      for (const move of ['lock', 'release', 'unlock'])
        expect((await route(who, 'POST', `/github/${move}`, {})).status).toBe(403);
    expect(stateNow()).toBe('editing');
    // It edits as her while she holds it, and not once she has locked it.
    const rename = () => route(token, 'PUT', '/tabs/d1-t1/name', { name: 'By token' });
    expect((await rename()).status).toBeLessThan(300);
    await w.move(ANA, 'd1', 'release');
    expect((await rename()).status).toBe(423);
  });

  it('one person at a time: the other is told who', async () => {
    await w.kept('d1', { push: ['ana', 'ben'] });
    w.person(BEN, 'Ben Ode', 'ben');
    const code = await link('edit');
    await w.trip(BEN, 'ben', 'sign-in');
    await w.move(ANA, 'd1', 'unlock');
    expect(await answerOf(await w.move(BEN, 'd1', 'unlock', { code }))).toMatchObject({
      status: 409,
      error: 'github_held',
      holder: 'Ana Lima',
    });
    expect(await w.view(BEN, 'd1', code)).toMatchObject({
      holder: { name: 'Ana Lima', you: false },
    });
    for (const move of ['lock', 'release'] as const)
      expect(await answerOf(await w.move(BEN, 'd1', move, { code }))).toMatchObject({
        error: 'github_not_holder',
      });
    const saved = await w.save(
      BEN,
      'd1',
      { id: 'd1-t1', name: 'One', elements: [box('x')] },
      { code },
    );
    expect(saved.status).toBe(423);
    // An hour on, it is free, her edits kept.
    await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('m', 'Mine')] });
    vi.setSystemTime(Date.now() + 61 * 60_000);
    expect((await w.move(BEN, 'd1', 'unlock', { code })).status).toBe(200);
    expect(w.snapshots('d1').map((s) => s.name)).toEqual(['Left open edits']);
  });

  it('two unlocks at once: one wins', async () => {
    await w.kept('d1', { push: ['ana', 'ben'] });
    w.person(BEN, 'Ben Ode', 'ben');
    const code = await link('edit');
    await w.trip(BEN, 'ben', 'sign-in');
    const both = await Promise.all([
      w.move(ANA, 'd1', 'unlock'),
      w.move(BEN, 'd1', 'unlock', { code }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe('locking', () => {
  it('asks GitHub again: someone removed from the repository since can’t send, and keeps their edits', async () => {
    const repo = await w.kept('d1', { push: ['ana', 'ben'] });
    w.person(BEN, 'Ben Ode', 'ben');
    const code = await link('edit');
    await w.trip(BEN, 'ben', 'sign-in');
    await w.move(BEN, 'd1', 'unlock', { code });
    await w.save(BEN, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b', 'Mine')] }, { code });
    repo.push.delete('ben');
    expect(await answerOf(await w.move(BEN, 'd1', 'lock', { code }))).toMatchObject({
      status: 403,
      error: 'github_no_push',
    });
    expect(repo.pulls).toEqual([]);
    expect(stateNow()).toBe('editing');
    expect(await w.labels('d1')).toEqual(['Mine']);
    // Giving up needs nothing of GitHub.
    expect((await w.move(BEN, 'd1', 'release', { code })).status).toBe(200);
    expect(await answerOf(await w.move(BEN, 'd1', 'unlock', { code }))).toMatchObject({
      error: 'github_no_push',
    });
  });

  it('a sign-in ended at GitHub asks for another', async () => {
    await w.kept();
    await w.move(ANA, 'd1', 'unlock');
    w.gh.signOut('ana');
    expect(await answerOf(await w.move(ANA, 'd1', 'lock'))).toMatchObject({
      error: 'github_sign_in',
    });
    expect(stateNow()).toBe('editing');
    await w.trip(ANA, 'ana', 'sign-in');
    expect((await w.move(ANA, 'd1', 'lock')).status).toBe(200);
  });

  it('a token about to lapse is renewed once, for two calls at a time', async () => {
    await w.kept();
    vi.setSystemTime(Date.now() + 8 * 60 * 60_000);
    await w.settle();
    w.gh.calls.length = 0;
    const both = await Promise.all([w.move(ANA, 'd1', 'unlock'), w.move(ANA, 'd1', 'unlock')]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(
      w.gh.calls.filter((c) => c.path.includes('access_token') && c.path.startsWith('/login')),
    ).toHaveLength(1);
  });
});

describe('an account closed', () => {
  it('lets go of its unlock with the edits in History, and its name comes off the pull request', async () => {
    await w.kept('d1', { push: ['ana', 'ben'] });
    w.person(BEN, 'Ben Ode', 'ben');
    const code = await link('edit');
    await w.trip(BEN, 'ben', 'sign-in');
    await w.move(BEN, 'd1', 'unlock', { code });
    await w.save(BEN, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] }, { code });
    await w.move(BEN, 'd1', 'lock', { code });
    await w.move(BEN, 'd1', 'unlock', { code });
    await w.save(BEN, 'd1', { id: 'd1-t1', name: 'One', elements: [box('c')] }, { code });
    await w.room('d1').object.anonymise('d1', BEN);
    await w.settle();
    expect(stateNow()).toBe('review');
    expect(w.snapshots('d1').map((s) => s.name)).toContain('Left open edits');
    expect(await w.labels('d1')).toEqual(['b']);
    const keep = JSON.stringify(w.room('d1').object.keep.get());
    expect(keep).not.toContain(BEN);
    expect(keep).not.toContain('Ben Ode');
  });
});

describe('connecting', () => {
  it('locks nothing of anybody else’s, and names nothing of it', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    w.person(CAT, 'Cat Moss', 'cat');
    await w.create(CAT, 'theirs', 'Secret plan', [
      { id: 'theirs-t1', name: 'One', elements: [box('s', 'Secret')] },
    ]);
    const forged = await w.file('theirs', 'Mine now', [
      { id: 'theirs-t1', name: 'One', elements: [box('s', 'Taken over')] },
    ]);
    await w.repository(['theirs'], { files: { [w.path('theirs')]: forged } });
    await w.connect(ANA, 'ana');
    expect(w.room('theirs').object.github.summary()).toBeUndefined();
    expect(await w.labels('theirs')).toEqual(['Secret']);
    const account = JSON.stringify(await w.account(ANA));
    expect(account).toContain('no_access');
    expect(account).not.toContain('Secret plan');
    expect(
      (await w.save(CAT, 'theirs', { id: 'theirs-t1', name: 'One', elements: [box('t')] })).ok,
    ).toBe(true);
  });

  it('nor a diagram the person only edits through a share link', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    w.person(BEN, 'Ben Ode', 'ben');
    await w.create(ANA, 'd1');
    const code = await link('edit');
    await w.api(BEN, 'GET', '/api/documents/d1', { code });
    await w.repository(['d1'], { push: ['ben'] });
    expect(await w.connect(BEN, 'ben')).toBe('connected');
    expect(stateNow()).toBeNull();
    expect(JSON.stringify(await w.account(BEN))).toContain('no_access');
  });

  it('a team’s diagram for someone in the team, until they leave it', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    w.person(BEN, 'Ben Ode', 'ben');
    team(ANA, 'team-1');
    team(BEN, 'team-1');
    await w.create(ANA, 'd1', 'Board', undefined, { teamId: 'team-1' });
    const repo = await w.repository(['d1'], { push: ['ben'] });
    await w.connect(BEN, 'ben');
    expect(stateNow()).toBe('locked');
    team(BEN);
    w.gh.push(repo, { 'x.md': 'x' });
    await w.settle();
    expect(stateNow()).toBeNull();
    expect(await w.labels('d1')).toEqual(['a']);
  });

  it('accounts not answering unlocks nothing', async () => {
    const repo = await w.kept();
    w.accounts.failWith = 500;
    w.gh.push(repo, { 'x.md': 'x' });
    await w.settle();
    expect(stateNow()).toBe('locked');
  });

  it('only repositories the person can push to', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    await w.create(ANA, 'd1');
    await w.repository(['d1'], { push: [], read: ['ana'] });
    expect(await w.connect(ANA, 'ana')).toBe('install');
    expect((await w.account(ANA)).connections).toEqual([]);
    expect(stateNow()).toBeNull();
  });

  it('a second repository naming the same diagram is told so', async () => {
    await w.kept();
    await w.repository(['d1'], { name: 'acme/other' });
    await w.connect(ANA, 'ana');
    const repos = (await w.account(ANA)).connections[0]!.repositories;
    expect(repos.map((r) => [r.name, r.diagrams[0]])).toMatchObject([
      ['acme/app', { state: 'locked' }],
      ['acme/other', { reason: 'other_repository' }],
    ]);
    expect(await w.view(ANA, 'd1')).toMatchObject({ repository: { name: 'acme/app' } });
  });

  it('two people on one installation: each brings their own, and one leaving takes only theirs', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    w.person(BEN, 'Ben Ode', 'ben');
    await w.create(ANA, 'd1');
    await w.create(BEN, 'd2');
    await w.repository(['d1', 'd2'], { push: ['ana', 'ben'] });
    await w.connect(ANA, 'ana');
    await w.connect(BEN, 'ben');
    const keeps = (id: string) => w.room(id).object.github.summary()?.state ?? null;
    expect([keeps('d1'), keeps('d2')]).toEqual(['locked', 'locked']);
    expect((await w.api(CAT, 'DELETE', '/api/github/connections/777')).status).toBe(404);
    expect((await w.api(ANA, 'DELETE', '/api/github/connections/777')).status).toBe(204);
    await w.settle();
    expect([keeps('d1'), keeps('d2')]).toEqual([null, 'locked']);
    // With nothing left connected, her sign-in is gone too.
    expect(await w.account(ANA)).toEqual({ login: null, connections: [] });
  });

  it('a folder in livediagram.toml covers what is in it, and no more', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    const folder = await w.api(ANA, 'POST', '/api/folders', { body: { id: 'f1', name: 'Kept' } });
    expect(folder.status).toBeLessThan(300);
    const { folder: f } = await folder.json<{ folder: { id: string } }>();
    await w.create(ANA, 'd1', 'Board', undefined, { folderId: f.id });
    await w.create(ANA, 'd2');
    await w.repository(['d1', 'd2'], {
      files: { 'livediagram.toml': w.link([], 'in_charge = true', `folder = "${f.id}"`) },
    });
    await w.connect(ANA, 'ana');
    expect(stateNow()).toBe('locked');
    expect(w.room('d2').object.github.summary()).toBeUndefined();
  });
});

describe('what each person sees', () => {
  // The roles that may open the diagram and are told no name from a private repository.
  const UNNAMED = [
    ['a Viewer signed out', null, 'view'],
    ['a Viewer signed in', BEN, 'view'],
    ['a Participant', BEN, 'participate'],
    ['an Editor by link, signed out', null, 'edit'],
    ['an Editor by link, a guest', 'guest_1', 'edit'],
  ] as const;

  it.each(UNNAMED)(
    '%s: a private repository’s state and nothing it is known by',
    async (_who, person, role) => {
      const repo = await w.kept('d1', { private: true });
      w.person(BEN, 'Ben Ode');
      const code = await link(role);
      const same = await w.view(null, 'd1', await link('view'));
      expect(await w.view(person, 'd1', code)).toEqual(same);
      expect(same).toEqual({ state: 'locked', locking: false, mayUnlock: false, login: null });

      await w.move(ANA, 'd1', 'unlock');
      await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] });
      await w.move(ANA, 'd1', 'lock', { body: { title: 'Secret title' } });
      await w.settle();
      expect(await w.view(person, 'd1', code)).toEqual({ ...same, state: 'review' });

      const { number } = repo.pulls[0]!;
      w.gh.close(repo, number);
      await w.settle();
      const closed = await w.view(person, 'd1', code);
      expect(closed).toEqual({
        ...same,
        notice: {
          id: expect.stringMatching(/^closed:\d{13}$/),
          kind: 'closed',
          at: expect.any(Number),
        },
      });
      expect(closed!.notice!.id).not.toContain(`:${number}`);
      for (const word of ['acme', 'docs/', 'Secret', 'Ana', '"ana"'])
        expect(JSON.stringify(closed)).not.toContain(word);
    },
  );

  it('a signed-in Editor by link sees a private repository’s names', async () => {
    await w.kept('d1', { private: true });
    w.person(BEN, 'Ben Ode');
    expect(await w.view(BEN, 'd1', await link('edit'))).toMatchObject({
      repository: { name: 'acme/app' },
      file: { path: w.path('d1') },
    });
  });

  it('a GitHub username is sent for a clash alone, where the panel names it', async () => {
    const repo = await w.kept();
    expect((await w.view(ANA, 'd1'))?.main?.by).toBeNull();
    await w.move(ANA, 'd1', 'unlock');
    await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('a', 'Mine')] });
    const theirs = [{ id: 'd1-t1', name: 'One', elements: [box('a', 'Theirs')] }];
    w.gh.push(repo, { [w.path('d1')]: await w.file('d1', 'Board', theirs) }, { by: 'sam' });
    await w.settle();
    expect((await w.view(ANA, 'd1'))?.main).toMatchObject({ by: null, ahead: true });
    await w.move(ANA, 'd1', 'lock', { body: { title: 'Mine' } });
    await w.settle();
    expect(await w.view(ANA, 'd1')).toMatchObject({ state: 'clash', main: { by: 'sam' } });
  });

  it('a public one’s are anybody’s who may open the diagram', async () => {
    await w.kept();
    expect(await w.view(null, 'd1', await link('view'))).toMatchObject({
      repository: { name: 'acme/app', private: false },
    });
    expect((await w.api(CAT, 'GET', '/api/documents/d1/github')).status).toBe(404);
  });
});
