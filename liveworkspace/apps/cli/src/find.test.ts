import { fakeIo } from '@liveworkspace/cli-kit/testing/fake-io';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import { describe, expect, it } from 'vitest';
import { APPS, type AppEntry, type AppSpec } from './apps';
import { asText, find } from './find';

const PRODUCT = { envPrefix: SUITE.envPrefix };
const ID = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;

// Stand-in apps: each prints the JSON list it was given, or fails with the exit code.
function standIns(lists: Record<string, unknown>, codes: Record<string, number> = {}) {
  const ran: { app: string; words: string[] }[] = [];
  const apps: AppSpec[] = APPS.map((spec) => ({
    ...spec,
    load: async (): Promise<AppEntry> => ({
      run: async (words, io) => {
        ran.push({ app: spec.id, words });
        const code = codes[spec.id] ?? 0;
        if (code !== 0)
          (io as { stderr: (t: string) => void }).stderr('{"error":"auth","message":"no token"}\n');
        if (code === 0)
          (io as { stdout: (t: string) => void }).stdout(
            JSON.stringify(lists[spec.id] ?? { files: [] }),
          );
        return code;
      },
      nodeIo: () => fakeIo(PRODUCT),
    }),
  }));
  return { apps, ran };
}

async function run(
  words: string[],
  lists: Record<string, unknown>,
  codes?: Record<string, number>,
) {
  const io = fakeIo(PRODUCT);
  const { apps, ran } = standIns(lists, codes);
  const appErr = fakeIo(PRODUCT);
  const code = await find(words, { io, appIo: () => appErr, apps });
  return { code, out: io.out(), err: appErr.err(), ran };
}

const LISTS = {
  diagram: { documents: [{ id: ID(1), name: 'Auth flow' }] },
  plan: { projects: [{ id: ID(2), name: 'Auth roadmap' }, { name: 'no id' }] },
};

describe('liveworkspace find', () => {
  it('asks every app its list with the words and prints one ref a row', async () => {
    const { code, out, ran } = await run(['auth', '--trash'], LISTS);
    expect(code).toBe(0);
    expect(ran.map((r) => r.words)).toEqual([
      ['document', 'ls', 'auth', '--trash', '--json'],
      ['project', 'ls', 'auth', '--trash', '--json'],
      ['document', 'ls', 'auth', '--trash', '--json'],
      ['design', 'ls', 'auth', '--trash', '--json'],
      ['document', 'ls', 'auth', '--trash', '--json'],
      ['site', 'ls', 'auth', '--trash', '--json'],
      ['person', 'ls', 'auth', '--trash', '--json'],
    ]);
    expect(out).toBe(
      `diagram:${ID(1)}  "Auth flow"  livediagram\nplan:${ID(2)}     "Auth roadmap"  liveplanner\n`,
    );
  });

  it('narrows to one kind, and prints refs alone, JSON, or that nothing matched', async () => {
    const one = await run(['auth', '--kind', 'plan', '-q', '--limit', '5'], LISTS);
    expect(one.ran).toEqual([
      { app: 'plan', words: ['project', 'ls', 'auth', '--limit', '5', '--json'] },
    ]);
    expect(one.out).toBe(`plan:${ID(2)}\n`);
    const { items } = JSON.parse((await run(['auth', '--json'], LISTS)).out) as {
      items: unknown[];
    };
    expect(items).toHaveLength(2);
    expect((await run(['auth', '--kind=plan', '-q'], LISTS)).out).toBe(one.out);
    expect((await run(['auth', '--quiet', '--kind', 'diagram'], LISTS)).out).toBe(
      `diagram:${ID(1)}\n`,
    );
    // A list with no files array, or a row with no name, still reads; a flag's missing value is passed on empty.
    const odd = await run(['--kind', 'doc', '--limit'], { doc: { count: 0 }, design: {} });
    expect(odd.ran[0]!.words).toEqual(['document', 'ls', '--limit', '', '--json']);
    expect(odd.out).toBe('nothing found\n');
    expect((await run(['--kind', 'design'], { design: { designs: [{ id: ID(3) }] } })).out).toBe(
      `design:${ID(3)}  ""  livedesign\n`,
    );
    // livesites's list answers its `sites`.
    expect(
      (await run(['--kind', 'site'], { site: { sites: [{ id: ID(4), name: 'Bakery' }] } })).out,
    ).toBe(`site:${ID(4)}  "Bakery"  livesites\n`);
    expect((await run(['zzz'], {})).out).toBe('nothing found\n');
  });

  it('refuses a kind there is none of', async () => {
    await expect(run(['auth', '--kind', 'sheet'], LISTS)).rejects.toMatchObject({
      failure: {
        exit: 2,
        message:
          '--kind sheet is not a kind; the kinds are diagram, plan, doc, design, knowledgebase, site, person',
      },
    });
    await expect(run(['--kind', ''], LISTS)).rejects.toMatchObject({
      failure: { message: expect.stringContaining('--kind "" is not a kind') },
    });
  });

  it('prints what it found when an app fails, answering its code, and the code alone when all fail', async () => {
    const some = await run(['auth'], LISTS, { design: 7 });
    expect(some.code).toBe(7);
    expect(some.out).toContain('Auth flow');
    expect(some.err).toBe('livedesign: error: no token\n');
    expect((await run(['auth', '--json'], LISTS, { design: 7 })).err).toBe(
      '{"error":"auth","message":"no token"}\n',
    );
    const all = await run(['auth'], LISTS, {
      diagram: 4,
      plan: 4,
      doc: 4,
      design: 4,
      knowledge: 4,
      site: 4,
      person: 4,
    });
    expect(all).toMatchObject({ code: 4, out: '' });
  });
});

describe('asText', () => {
  it('says an app’s JSON error as text, naming the app, and leaves anything else', () => {
    expect(asText('{"error":"auth","message":"no token","hint":"sign in"}\n', 'liveplanner')).toBe(
      'liveplanner: error: no token\nhint: sign in\n',
    );
    expect(asText('{"message":"no token"}', 'liveplanner')).toBe('liveplanner: error: no token\n');
    expect(asText('{"count":1}', 'x')).toBe('{"count":1}');
    expect(asText('a notice\n', 'x')).toBe('a notice\n');
  });
});
