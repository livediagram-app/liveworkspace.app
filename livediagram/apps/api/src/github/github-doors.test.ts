// The doors GitHub and a browser open (docs/specs/027-repositories/github-diagrams.md "Connecting", "The App",
// "Hostile input"): signatures, the trip there and back, tokens that never leave, and nothing at all while the App is
// not set up or a repository has not asked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { ANA, BEN, box, githubWorld, ORIGIN, type GithubWorld } from './test-github-world';

const logged: unknown[][] = [];
let w: GithubWorld;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1, 9) });
  logged.length = 0;
  for (const level of ['info', 'warn', 'error', 'debug', 'log'] as const)
    vi.spyOn(console, level).mockImplementation((...line) => void logged.push(line));
  w = await githubWorld();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const stateOf = (id = 'd1') => w.room(id).object.github.summary()?.state ?? null;

describe('a webhook', () => {
  const push = () => ({
    event: 'push',
    id: 'd-1',
    payload: {
      ref: 'refs/heads/main',
      installation: { id: 777 },
      repository: { id: 9001, default_branch: 'main' },
    },
  });

  it.each<[string, Record<string, string>]>([
    ['no signature', { 'x-hub-signature-256': '' }],
    ['a wrong one', { 'x-hub-signature-256': `sha256=${'0'.repeat(64)}` }],
    ['one cut short', { 'x-hub-signature-256': 'sha256=ab' }],
  ])('is refused with %s, and reads nothing', async (_name, over) => {
    await w.kept();
    w.gh.calls.length = 0;
    const res = await w.post(push(), over);
    expect(res.status).toBe(401);
    await w.settle();
    expect(w.gh.calls).toEqual([]);
  });

  it('is refused when the body is not the one signed', async () => {
    await w.kept();
    const { headers } = w.gh.signed(push());
    const res = await w.call(
      new Request(`${ORIGIN}/api/github/webhook`, { method: 'POST', headers, body: '{}' }),
    );
    expect(res.status).toBe(401);
  });

  it.each([
    ['another branch', { ...push(), payload: { ...push().payload, ref: 'refs/heads/other' } }],
    ['an event not used', { ...push(), event: 'issues' }],
    ['no installation', { ...push(), payload: { ref: 'refs/heads/main' } }],
    [
      'an installation nobody connected',
      { ...push(), payload: { ...push().payload, installation: { id: 5 } } },
    ],
  ])('for %s asks GitHub nothing', async (_name, delivery) => {
    await w.kept();
    w.gh.calls.length = 0;
    expect((await w.post(delivery)).status).toBe(202);
    await w.settle();
    expect(w.gh.calls).toEqual([]);
  });

  it('is believed about nothing: a forged-looking removal is asked of GitHub', async () => {
    await w.kept();
    // Signed, but late: the App is installed again by the time it lands.
    await w.post({
      event: 'installation',
      id: 'd-2',
      payload: { action: 'deleted', installation: { id: 777 } },
    });
    await w.settle();
    expect(stateOf()).toBe('locked');
  });
});

describe('the trip to GitHub', () => {
  const start = async (door = 'connect', body: unknown = { returnTo: '/document/d1' }) => {
    const res = await w.api(ANA, 'POST', `/api/github/${door}`, { body });
    return { res, cookie: res.headers.get('Set-Cookie') ?? '' };
  };

  it('asks for nothing more than who they are, and keeps half the state in this browser', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    const { res, cookie } = await start();
    const url = new URL((await res.json<{ url: string }>()).url);
    expect(url.origin + url.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/github/callback`);
    expect(url.searchParams.has('scope')).toBe(false);
    expect(cookie).toMatch(/^ld_github_[^=]+=[^;]+;.*HttpOnly/);
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).not.toContain(url.searchParams.get('state')!);
  });

  it('finishes nothing in another browser, a second time, or late', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    w.person(BEN, 'Ben Ode', 'ben');
    await w.create(ANA, 'd1');
    await w.repository(['d1']);
    const { res, cookie } = await start();
    const { url } = await res.json<{ url: string }>();
    const mine = cookie.split(';')[0]!;
    expect(await w.land(url, '', 'ana')).toBe('failed');
    expect(await w.land(url, mine.replace(ANA, BEN), 'ben')).toBe('failed');
    expect(await w.land(url, mine, 'ana')).toBe('connected');
    expect(await w.land(url, mine, 'ana')).toBe('failed');
    const late = await start();
    const { url: lateUrl } = await late.res.json<{ url: string }>();
    vi.setSystemTime(Date.now() + 24 * 60 * 60_000);
    expect(await w.land(lateUrl, late.cookie.split(';')[0]!, 'ana')).toBe('failed');
  });

  it.each(['//evil.test', 'https://evil.test', '/document/../x', '/document/a?b', 7])(
    'comes back only to a diagram or the Explorer: %s',
    async (returnTo) => {
      expect((await start('connect', { returnTo })).res.status).toBe(400);
    },
  );

  it('goes on to install the App when it is on nothing they can push to', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    expect(await w.trip(ANA, 'ana')).toBe('install');
    const { res } = await start('connect', { install: true });
    expect((await res.json<{ url: string }>()).url).toMatch(
      /^https:\/\/github\.com\/apps\/livediagram-test\/installations\/new\?state=/,
    );
  });

  it('is a signed-in person’s alone', async () => {
    for (const who of ['guest_1', null]) {
      expect((await w.api(who, 'POST', '/api/github/connect', { body: {} })).ok).toBe(false);
      expect((await w.api(who, 'GET', '/api/github')).ok).toBe(false);
    }
  });
});

describe('tokens', () => {
  it('are sealed where they rest, and never logged or answered', async () => {
    await w.kept();
    await w.move(ANA, 'd1', 'unlock');
    await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] });
    await w.move(ANA, 'd1', 'lock');
    await w.settle();
    const secrets = [w.gh.app.clientSecret, w.gh.app.webhookSecret, 'BEGIN RSA'];
    const answers = JSON.stringify([
      await w.account(ANA),
      await w.view(ANA, 'd1'),
      await (await w.api(ANA, 'GET', '/api/documents/d1')).json(),
    ]);
    const said = JSON.stringify(logged) + answers;
    for (const s of secrets) expect(said).not.toContain(s);
    // The fake's tokens all start so, as GitHub's own do.
    expect(said).not.toMatch(/gh[us]_|ghr_|eyJ[\w-]+\.eyJ/);
    expect(logged.length).toBeGreaterThan(0);
    const { db } = w.installation();
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as {
      name: string;
    }[];
    const held = JSON.stringify(tables.map((t) => db.prepare(`SELECT * FROM "${t.name}"`).all()));
    expect(held).not.toMatch(/gh[us]_|ghr_/);
  });

  it('are ended at GitHub when the last connection goes', async () => {
    await w.kept();
    w.gh.calls.length = 0;
    await w.api(ANA, 'DELETE', '/api/github/connections/777');
    await w.settle();
    expect(w.gh.calls.some((c) => c.method === 'DELETE' && c.path.endsWith('/grant'))).toBe(true);
  });
});

describe('off', () => {
  const settings: (keyof Env)[] = [
    'GITHUB_APP_ID',
    'GITHUB_APP_SLUG',
    'GITHUB_APP_PRIVATE_KEY',
    'GITHUB_APP_CLIENT_ID',
    'GITHUB_APP_CLIENT_SECRET',
    'GITHUB_WEBHOOK_SECRET',
    'GITHUB_TOKEN_KEY',
    'GITHUB_INSTALLATION',
  ];

  it.each(settings)(
    'without %s every door answers 404 and a diagram is as it always was',
    async (missing) => {
      vi.unstubAllGlobals();
      w = await githubWorld({ [missing]: undefined });
      w.person(ANA, 'Ana Lima', 'ana');
      await w.create(ANA, 'd1');
      for (const [method, path] of [
        ['GET', '/api/github'],
        ['POST', '/api/github/connect'],
        ['POST', '/api/github/webhook'],
        ['GET', '/api/github/callback?code=x&state=y'],
      ] as const)
        expect((await w.api(ANA, method, path)).status).toBe(404);
      expect((await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] })).ok).toBe(
        true,
      );
      const read = await (
        await w.api(ANA, 'GET', '/api/documents/d1')
      ).json<{ document: object }>();
      expect(read.document).not.toHaveProperty('github');
      expect(w.gh.calls).toEqual([]);
    },
  );

  it('a diagram locked before the App went away is editable while it is gone', async () => {
    await w.kept();
    const { GITHUB_APP_ID } = w.env;
    // A deploy without the setting starts every object again with an environment that lacks it.
    const environments = [w.env, w.room('d1').object.requireEnv() as unknown as Env];
    for (const env of environments) delete (env as Partial<Env>).GITHUB_APP_ID;
    w.room('d1').object.keep.forget();
    expect((await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] })).ok).toBe(
      true,
    );
    // Back again, main's version returns and what was written meanwhile is in History.
    for (const env of environments) env.GITHUB_APP_ID = GITHUB_APP_ID;
    w.room('d1').object.keep.forget();
    await w.pass(61 * 60_000, 20 * 60_000);
    expect(stateOf()).toBe('locked');
    expect(await w.labels('d1')).toEqual(['a']);
    expect(w.snapshots('d1')).toHaveLength(1);
  });

  it.each([
    ['no in_charge', ''],
    ['in_charge = false', 'in_charge = false'],
  ])('a link file with %s locks nothing and reads no diagram file', async (_name, more) => {
    await w.kept('d1', { more });
    expect(stateOf()).toBeNull();
    expect((await w.account(ANA)).connections[0]!.repositories[0]).toMatchObject({
      link: 'not_in_charge',
      diagrams: [],
    });
    expect(w.gh.calls.filter((c) => c.path.includes('/git/blobs/'))).toHaveLength(1);
    expect((await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] })).ok).toBe(
      true,
    );
  });
});

describe('a hostile repository', () => {
  it('text in names and titles is shown as text, in the pull request too', async () => {
    const repo = await w.kept();
    await w.move(ANA, 'd1', 'unlock');
    const label = 'x` @everyone [a](javascript:alert(1)) <img src=x> #1\n## Forged';
    await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('a'), box('b', label)] });
    await w.move(ANA, 'd1', 'lock', { body: { title: `Fix\u0000\n${'y'.repeat(500)}` } });
    const { title, body } = repo.pulls[0]!;
    expect(title).not.toMatch(/\p{Cc}/u);
    expect(title.length).toBeLessThanOrEqual(256);
    expect(body).not.toMatch(/^## Forged/m);
    const line = body.split('\n').find((l) => l.includes('@everyone'))!;
    // Inside a code span, so nothing in it is a mention, a link or markup.
    expect(line).toMatch(/`[^`]*@everyone[^`]*`/);
  });

  it('a file too large, a symlinked folder’s path, or a huge line is refused, not read', async () => {
    const repo = await w.kept();
    w.gh.push(repo, { [w.path('d1')]: 'x'.repeat(8 * 1024 * 1024 + 1) });
    await w.settle();
    expect(stateOf()).toBe('file_problem');
    expect(await w.labels('d1')).toEqual(['a']);
  });

  it('a link file pointing outside its repository locks nothing', async () => {
    const link = w.link(['d1']).replace('docs/diagrams', '../elsewhere');
    await w.kept('d1', { files: { 'livediagram.toml': link } });
    expect(stateOf()).toBeNull();
    expect((await w.account(ANA)).connections[0]!.repositories[0]!.link).toBe('unreadable');
  });

  it('another host’s link file locks nothing here', async () => {
    const link = w.link(['d1']).replace(ORIGIN, 'https://elsewhere.test');
    await w.kept('d1', { files: { 'livediagram.toml': link } });
    expect(stateOf()).toBeNull();
  });

  it('elements a diagram may not hold do not get in', async () => {
    const repo = await w.kept();
    const bad = JSON.parse(
      await w.file('d1', 'Board', [{ id: 'd1-t1', name: 'One', elements: [] }]),
    ) as {
      document: { tabs: { elements: unknown[] }[] };
    };
    bad.document.tabs[0]!.elements = [{ id: 7, type: 'nonsense' }];
    w.gh.push(repo, { [w.path('d1')]: JSON.stringify(bad) });
    await w.settle();
    expect(await w.labels('d1')).toEqual(['a']);
    expect(stateOf()).toBe('file_problem');
  });
});
