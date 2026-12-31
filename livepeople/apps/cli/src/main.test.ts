import { describe, expect, it } from 'vitest';
import {
  GUIDE_TOPICS,
  renderSkill,
  RESOURCES,
  TOOLS,
  VERBS,
  verbById,
} from '@livepeople/agent-verbs';
import { fakePeople, ME, PRIYA } from '@livepeople/agent-verbs/testing';
import { PERSON_FORMAT } from '@livepeople/api-schema';
import { readFile } from '@livepeople/people';
import { fieldsOf, flagOf } from '@liveworkspace/cli-kit/fields';
import { fakeIo, hostCapabilities, TOKEN } from '@liveworkspace/cli-kit/testing/fake-io';
import { describeDebugLog } from '@liveworkspace/cli-kit/testing/suites/debug';
import { describeTransport } from '@liveworkspace/cli-kit/testing/suites/transport';
import { debugLog } from '@liveworkspace/cli-kit/debug';
import { transport } from '@liveworkspace/cli-kit/transport';
import { PRODUCT, route, run, topHelp } from './main';
import { COMMAND_OF_TOOL, inCliWords } from './words';

function start(options?: Parameters<typeof fakePeople>[0]) {
  const people = fakePeople(options);
  const capabilities = hostCapabilities({
    apiBase: 'https://livepeople.app/api',
    authEnabled: true,
    personFormat: PERSON_FORMAT,
  });
  const io = () =>
    fakeIo(PRODUCT, {
      env: { LIVEPEOPLE_TOKEN: TOKEN },
      routes: [capabilities, (request) => people.answer(request)],
    });
  const cli = async (...argv: string[]) => {
    const at = io();
    const code = await run(argv, at);
    return { code, out: at.out(), err: at.err(), io: at };
  };
  return { ...people, cli };
}

describe('the livepeople command', () => {
  it('has a command for every tool, and names it in a refusal', () => {
    for (const { tool } of TOOLS) {
      const command = COMMAND_OF_TOOL[tool.mcp.tool]!;
      expect(verbById(command.replace(' ', '.')), tool.mcp.tool).toBeDefined();
    }
    expect(inCliWords('Look with find_persons first.')).toBe(
      'Look with livepeople person ls first.',
    );
  });

  it('says a refusal in words, not as a code', async () => {
    const { answer } = fakePeople();
    const io = fakeIo(PRODUCT, {
      env: { LIVEPEOPLE_TOKEN: TOKEN },
      routes: [
        hostCapabilities({
          apiBase: 'https://livepeople.app/api',
          authEnabled: true,
          personFormat: PERSON_FORMAT,
        }),
        (request) =>
          request.method === 'PATCH'
            ? Response.json({ error: 'needs_a_person' }, { status: 403 })
            : answer(request),
      ],
    });
    await run(['person', 'details', 'Priya Nair', '--email', 'new@example.com'], io);
    expect(io.err()).toContain('only a human may do that');
    expect(io.err()).not.toContain('needs_a_person');
  });

  it('writes a catchup down from flags, and reads it back', async () => {
    const { cli, file } = start();
    const { code, err } = await cli(
      'record',
      'add',
      'Priya Nair',
      'catchup',
      '--date',
      '2026-07-20',
      '--sentiment',
      'good',
      '--note',
      'Course: public speaking',
      '--note',
      'Tired',
      '--action',
      'Book it by 2026-08-01',
      '--my-action',
      'Find a budget',
      '--theme',
      'Growth',
    );
    expect(err).toBe('');
    expect(code).toBe(0);
    const { record } = file().records[0]!;
    expect(record).toMatchObject({
      parts: [
        { heading: 'Course', text: 'public speaking' },
        { heading: '', text: 'Tired' },
      ],
      actions: [
        { text: 'Book it', due: '2026-08-01', assignee: null },
        { text: 'Find a budget', assignee: ME },
      ],
      themes: ['Growth'],
    });
    const { out } = await cli('person', 'view', 'Priya Nair');
    expect(out).toContain('Priya Nair');
    expect(out).toContain('Tired');
    expect(out).not.toContain(ME);
    expect((await cli('action', 'ls', '--overdue')).out).toContain('Book it  due 2026-08-01');
  });

  it('reads numbers, and clears with nothing between the quotes', async () => {
    const { cli, file } = start();
    await cli('person', 'details', PRIYA, '--email', 'p@example.com', '--since', '2024-02-01');
    expect(file().head.details.since).toBe('2024-02-01');
    expect((await cli('person', 'details', 'aaaa1111', '--since', '')).code).toBe(0);
    expect(file().head.details.since).toBeNull();
    await cli(
      'review',
      'add',
      'Priya Nair',
      '--start',
      '2026-07-01',
      '--end',
      '2026-12-31',
      '--rating',
      '4',
    );
    expect(file().reviews[0]!.content.rating).toBe(4);
  });

  it('exits by what went wrong', async () => {
    const { cli } = start({ level: 'view' });
    expect((await cli('person', 'rename', 'Priya Nair', 'x')).code).toBe(4);
    expect((await cli('person', 'view', 'Nobody')).code).toBe(3);
    expect((await cli('person', 'fly')).code).toBe(2);
    expect((await cli('export')).code).toBe(2);
  });

  it('says a change was made to something newer', async () => {
    const { cli, file } = start();
    await cli('record', 'add', 'Priya Nair', 'comment', '--text', 'Hi');
    const { id } = file().records[0]!;
    const set = (version: string) =>
      cli('record', 'set', 'Priya Nair', id, '--version-read', version, '--text', 'Hello');
    expect((await set('1')).code).toBe(0);
    expect((await set('1')).code).toBe(5);
  });

  it('exports everyone to files only this account reads', async () => {
    const { cli } = start();
    await cli('record', 'add', 'Priya Nair', 'comment', '--text', 'Hi there');
    const { code, out, io } = await cli('export', '--all', '--to', 'backup/');
    expect(code).toBe(0);
    const path = 'backup/priya-nair-aaaa1111.livepeople';
    expect(out.split('\n')).toContain(path);
    expect(readFile((await io.files.read(path))!)?.records).toHaveLength(1);
    const { io: md } = await cli('export', 'Priya Nair', '--to', 'backup', '--format', 'md');
    expect(await md.files.read('backup/priya-nair-aaaa1111.md')).toContain('Hi there');
  });
});

describe('its help', () => {
  it('fits a screen, and every resource and verb answers', async () => {
    const { cli } = start();
    expect(topHelp().length).toBeLessThan(2600);
    for (const { name } of RESOURCES) {
      expect(topHelp()).toContain(name);
      const { code, out } = await cli(name, '--help');
      expect(code, name).toBe(0);
      expect(out.length, name).toBeLessThan(1000);
    }
    for (const { id } of VERBS) {
      const { code, out } = await cli(...id.split('.'), '--help');
      expect(code, id).toBe(0);
      expect(out, id).toContain('Usage');
      expect(out, id).not.toMatch(/undefined|livesites|workbench/);
    }
  });

  it('only shows commands and flags there are', () => {
    const texts = [
      ...VERBS.flatMap(({ cli }) => cli?.examples ?? []),
      ...Object.values(GUIDE_TOPICS).flatMap(({ text }) =>
        text
          .replace(/\\\n\s+/g, '')
          .split('\n')
          .filter((line) => line.startsWith('  livepeople ')),
      ),
    ];
    for (const line of texts) {
      const words = line
        .trim()
        .replace(/"[^"]*"/g, 'x')
        .replace(/ --profile \w+|^\w+=\S+ /g, '')
        .split(/\s+/)
        .slice(1);
      const routed = route(words.filter((word) => !word.startsWith('-')));
      expect(routed.kind, line).toBe('verb');
      if (routed.kind !== 'verb') continue;
      const flags = fieldsOf(routed.verb.input).flatMap(({ key }) => [
        flagOf(key),
        `--no-${flagOf(key).slice(2)}`,
      ]);
      for (const word of words.filter((w) => w.startsWith('--')))
        expect([...flags, '--json', '--device', '--profile'], line).toContain(word);
    }
  });

  it('prints a skill that says to keep what it reads to itself', () => {
    expect(renderSkill()).toContain('keep it out of files');
    expect(renderSkill().length).toBeLessThan(6000);
  });
});

const forProduct = {
  product: PRODUCT,
  fakeIo: (options?: Parameters<typeof fakeIo>[1]) => fakeIo(PRODUCT, options),
};
describeTransport({
  ...forProduct,
  item: 'person',
  transport: (io, base, log) => transport(io, base, log, PRODUCT),
});
describeDebugLog({ ...forProduct, debugLog: (io, scope) => debugLog(io, PRODUCT, scope) });
