import { readFileSync } from 'node:fs';
import { fakeIo } from '@liveworkspace/cli-kit/testing/fake-io';
import { SUITE, SUITE_SOURCE_VERSION } from '@liveworkspace/cli-kit/suite';
import { describe, expect, it, vi } from 'vitest';

// Each app's real entry, stood in for: loading all six apps' sources is the build's job (scripts/build.mjs), and
// what this checks is that each spec loads its own.
for (const name of [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'liveknowledge',
  'livesites',
  'livepeople',
])
  vi.doMock(`@${name}/cli/entry`, () => ({ run: async () => 0, nodeIo: () => name }));
import { APPS, appOf, type AppEntry, type AppSpec } from './apps';
import { runSuite, topHelp } from './main';

const PRODUCT = { envPrefix: SUITE.envPrefix };

// Stand-in apps: each records the words it ran with and answers the exit code it was given.
function standIns(codes: Record<string, number> = {}) {
  const ran: { app: string; words: string[] }[] = [];
  const apps: AppSpec[] = APPS.map((spec) => ({
    ...spec,
    load: async (): Promise<AppEntry> => ({
      run: async (words) => {
        ran.push({ app: spec.id, words });
        return codes[spec.id] ?? 0;
      },
      nodeIo: () => fakeIo(PRODUCT),
    }),
  }));
  return { apps, ran };
}

async function suite(argv: string[], codes?: Record<string, number>) {
  const io = fakeIo(PRODUCT);
  const { apps, ran } = standIns(codes);
  const code = await runSuite(argv, { io, appIo: (entry) => entry.nodeIo(), apps });
  return { code, out: io.out(), err: io.err(), ran };
}

describe('the one CLI', () => {
  it('keeps its version equal to its package.json', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    };
    expect(SUITE_SOURCE_VERSION).toBe(pkg.version);
    expect(SUITE.version).toBe(pkg.version);
  });

  it('runs an app by its id, an alias or its own command, with the rest of the words', async () => {
    for (const word of ['diagram', 'diagrams', 'livediagram']) {
      const { code, ran } = await suite([word, 'tab', 'view', 'Auth flow']);
      expect(code).toBe(0);
      expect(ran).toEqual([{ app: 'diagram', words: ['tab', 'view', 'Auth flow'] }]);
    }
    expect((await suite(['kb', 'search', 'Wiki', 'deploys'])).ran).toEqual([
      { app: 'knowledge', words: ['search', 'Wiki', 'deploys'] },
    ]);
    for (const word of ['person', 'people', 'livepeople'])
      expect((await suite([word, 'action', 'ls'])).ran).toEqual([
        { app: 'person', words: ['action', 'ls'] },
      ]);
    for (const word of ['site', 'website', 'livesites'])
      expect((await suite([word, 'site', 'ls'])).ran).toEqual([
        { app: 'site', words: ['site', 'ls'] },
      ]);
  });

  it('searches every app for find', async () => {
    const { code, ran } = await suite(['find', 'auth']);
    expect(code).toBe(0);
    expect(ran.map((r) => r.app)).toEqual([
      'diagram',
      'plan',
      'doc',
      'design',
      'knowledge',
      'site',
      'person',
    ]);
  });

  it("answers an app's exit code", async () => {
    expect((await suite(['plan', 'item', 'ls', 'x'], { plan: 3 })).code).toBe(3);
  });

  it('prints the apps for no words and for help', async () => {
    for (const argv of [[], ['--help'], ['-h'], ['help']]) {
      const { code, out, ran } = await suite(argv);
      expect(code).toBe(0);
      expect(ran).toEqual([]);
      expect(out).toBe(topHelp());
      for (const app of APPS) expect(out).toContain(app.command);
    }
  });

  it("prints an app's help for help <app>, and help after the app's word", async () => {
    expect((await suite(['help', 'diagram'])).ran).toEqual([{ app: 'diagram', words: ['--help'] }]);
    expect((await suite(['help', 'kb', 'search'])).ran).toEqual([
      { app: 'knowledge', words: ['search', '--help'] },
    ]);
    expect((await suite(['--help', 'plan'])).ran).toEqual([{ app: 'plan', words: ['--help'] }]);
    // A valued flag's value is never taken for the app.
    expect((await suite(['--profile', 'local', 'help', 'diagram'])).ran).toEqual([
      { app: 'diagram', words: ['--profile', 'local', '--help'] },
    ]);
    const unknown = await suite(['help', 'nope']);
    expect(unknown.out).toBe(topHelp());
  });

  it('finds the app after global flags and hands the flags on', async () => {
    expect((await suite(['--json', 'diagram', 'document', 'ls'])).ran).toEqual([
      { app: 'diagram', words: ['--json', 'document', 'ls'] },
    ]);
    expect((await suite(['--profile', 'work', 'plan', 'project', 'ls'])).ran).toEqual([
      { app: 'plan', words: ['--profile', 'work', 'project', 'ls'] },
    ]);
    expect((await suite(['--json', 'auth', 'status'])).ran).toEqual([
      { app: 'diagram', words: ['auth', '--json', 'status'] },
    ]);
    const bogus = await suite(['--json', 'bogus']);
    expect(JSON.parse(bogus.err)).toMatchObject({
      message: expect.stringContaining('bogus is not an app'),
    });
  });

  it('ends with where the docs are', () => {
    expect(topHelp().trimEnd().split('\n').at(-1)).toBe(`docs: ${SUITE.guide}`);
  });

  it('lines up the start lines in one column', () => {
    const lines = topHelp().split('\n');
    const from = lines.indexOf('start:') + 1;
    const start = lines.slice(from, lines.indexOf('', from));
    const columns = start.map(
      (line) => line.search(/\S {2,}\S/) + line.match(/\S {2,}/)![0].length,
    );
    expect(new Set(columns).size).toBe(1);
  });

  it('routes over the real apps unless given others', async () => {
    const io = fakeIo(PRODUCT);
    expect(await runSuite(['design', 'x'], { io, appIo: () => io })).toBe(0);
  });

  it('prints its version', async () => {
    for (const flag of ['--version', '-V']) {
      const { out } = await suite([flag]);
      expect(out).toBe(`${SUITE.version}\n`);
    }
  });

  it('signs in and sets telemetry for every app through the first app', async () => {
    expect((await suite(['auth', 'login', '--device'])).ran).toEqual([
      { app: 'diagram', words: ['auth', 'login', '--device'] },
    ]);
    expect((await suite(['telemetry', 'off'])).ran).toEqual([
      { app: 'diagram', words: ['telemetry', 'off'] },
    ]);
  });

  it("installs every app's skill, answering the first failure", async () => {
    const { code, ran } = await suite(['skill', 'install', '--to', '/s'], { doc: 4, design: 1 });
    expect(ran.map((r) => r.app)).toEqual(APPS.map((a) => a.id));
    expect(ran.every((r) => r.words.join(' ') === 'skill install --to /s')).toBe(true);
    expect(code).toBe(4);
  });

  it('refuses a word that is no app, suggesting the nearest or the diagram app', async () => {
    const near = await suite(['diagam', 'tab', 'ls']);
    expect(near.code).toBe(2);
    expect(near.err).toContain('diagam is not an app; the apps are diagram, plan, doc, design');
    expect(near.err).toContain('hint: liveworkspace diagram tab ls');
    const far = await suite(['tab', 'ls']);
    expect(far.err).toContain('hint: liveworkspace diagram tab ls');
    const alone = await suite(['zzzzzzzz']);
    expect(alone.err).toContain('hint: liveworkspace diagram zzzzzzzz');
    expect(near.ran).toEqual([]);
  });

  it('refuses as JSON under --json', async () => {
    const { err } = await suite(['nope', '--json']);
    expect(JSON.parse(err)).toMatchObject({ error: 'usage' });
  });

  it('lets an error that is not a CLI failure through', async () => {
    const io = fakeIo(PRODUCT);
    const apps = APPS.map((spec) => ({
      ...spec,
      load: async () => {
        throw new Error('boom');
      },
    }));
    await expect(runSuite(['plan'], { io, appIo: () => io, apps })).rejects.toThrow('boom');
  });

  it('loads each real app lazily, by its own entry', async () => {
    expect(appOf('nothing')).toBeNull();
    for (const app of APPS) {
      const entry = await app.load();
      expect(typeof entry.run).toBe('function');
      expect(entry.nodeIo()).toBe(app.command);
    }
  });
});

describe('image get through the one CLI', () => {
  it('runs the app a ref names, with every word as it came', async () => {
    const { code, ran } = await suite(['image', 'get', 'plan:9f2c', 'img-1', '-o', 'shot.png']);
    expect(code).toBe(0);
    expect(ran).toEqual([
      { app: 'plan', words: ['image', 'get', 'plan:9f2c', 'img-1', '-o', 'shot.png'] },
    ]);
    expect(
      (await suite(['image', 'get', '--out', 'a.png', 'knowledgebase:kb1', 'x'])).ran[0]!.app,
    ).toBe('knowledge');
    expect((await suite(['image', 'get', '--json', 'design:d1', 'x'])).ran[0]!.app).toBe('design');
    // Flags before the app's word are handed on with their values (cli.md "Commands").
    expect((await suite(['--profile', 'local', 'image', 'get', 'plan:9f2c', 'img-1'])).ran).toEqual(
      [{ app: 'plan', words: ['image', '--profile', 'local', 'get', 'plan:9f2c', 'img-1'] }],
    );
    expect(
      (await suite(['image', '--host', 'http://localhost:3200', 'get', 'plan:9f2c'])).ran[0]!.app,
    ).toBe('plan');
  });

  it('runs the app whose site a picture’s link is on', async () => {
    const link = 'https://www.liveplanner.app/api/images/img-1?p=9f2c';
    expect((await suite(['image', 'get', link])).ran).toEqual([
      { app: 'plan', words: ['image', 'get', link] },
    ]);
    expect(
      (await suite(['--json', 'image', 'get', 'https://staging.livedesign.app/api/images/i?d=x']))
        .ran[0]!.app,
    ).toBe('design');
  });

  it('refuses anything but get with a ref or an app’s link', async () => {
    for (const argv of [
      ['image', 'ls'],
      ['image', 'get'],
      ['image', 'get', 'Bug triage', 'img-1'],
      ['image', 'get', 'sketch:1', 'img-1'],
      ['image', 'get', 'http://localhost:3201/api/images/img-1?p=x'],
    ]) {
      const { code, ran, err } = await suite(argv);
      expect(code, argv.join(' ')).toBe(2);
      expect(ran).toEqual([]);
      expect(err).toContain('image get plan:<id> <picture>');
    }
  });
});
