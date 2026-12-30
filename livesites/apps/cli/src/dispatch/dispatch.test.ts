import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { defineVerb, verbById, type Verb } from '@livesites/agent-verbs';
import { CliError, type CliFailure } from '../output/cli-error';
import { didYouMean } from '@liveworkspace/cli-kit/did-you-mean';
import { fieldsOf, flagOf } from '@liveworkspace/cli-kit/fields';
import { parseVerbArgs } from './parse-flags';
import { route } from './route';

function failureOf(fn: () => unknown): CliFailure {
  try {
    fn();
  } catch (err) {
    if (err instanceof CliError) return err.failure;
    throw err;
  }
  throw new Error('expected a CliError');
}

const verb = (id: string): Verb => verbById(id)!;

describe('didYouMean', () => {
  it('names the nearest word within two edits, or nothing', () => {
    expect(didYouMean('vew', ['ls', 'view', 'lint'])).toBe('view');
    expect(didYouMean('stie', ['site', 'tab'])).toBe('site');
    expect(didYouMean('zzzzzz', ['site', 'tab'])).toBeNull();
  });
});

describe('route', () => {
  it('finds a top-level verb, a resource, an alias and a resource verb', () => {
    expect(route([])).toEqual({ kind: 'top' });
    expect(route(['guide', 'edit'])).toMatchObject({
      kind: 'verb',
      verb: { id: 'guide' },
      rest: ['edit'],
    });
    // `site` is the item's resource; the fork's `design` and `doc` still reach it.
    for (const word of ['site', 'site', 'doc'])
      expect(route([word])).toEqual({ kind: 'resource', resource: 'site' });
    expect(route(['site', 'ls'])).toMatchObject({ kind: 'verb', verb: { id: 'site.ls' } });
    expect(route(['tab', 'view', 'x'])).toMatchObject({
      kind: 'verb',
      verb: { id: 'tab.view' },
      rest: ['x'],
    });
  });

  it('refuses an unknown command or verb with a suggestion when one is near', () => {
    expect(failureOf(() => route(['tabs']))).toMatchObject({
      exit: 2,
      lines: ['did you mean: tab'],
      hint: 'livesites --help',
    });
    expect(failureOf(() => route(['zzzzzz']))).toEqual({
      exit: 2,
      code: 'usage',
      message: 'unknown command "zzzzzz"',
      hint: 'livesites --help',
    });
    // An object's own keys only: a word that names a built-in property is no command.
    expect(failureOf(() => route(['constructor']))).toMatchObject({ exit: 2, code: 'usage' });
    expect(failureOf(() => route(['tab', 'vew']))).toMatchObject({
      lines: ['did you mean: view'],
      hint: 'livesites tab --help',
    });
    expect(failureOf(() => route(['tab', 'zzzzzz']))).not.toHaveProperty('lines');
  });

  // A site has one tab (docs/specs/015-api/cli.md "One tab"): the fork's tab verbs are refused in their own words.
  it('refuses a tab verb a site no longer has, saying what to run instead', () => {
    expect(failureOf(() => route(['tab', 'add', 'Auth flow', 'Board']))).toEqual({
      exit: 2,
      code: 'usage',
      message:
        'A livesites site has one page tree in one tab; add a page with livesites site change instead.',
      hint: 'livesites site change --help',
    });
    for (const word of ['rename', 'rm', 'folder'])
      expect(
        failureOf(() => route(['tab', word])),
        word,
      ).toMatchObject({
        exit: 2,
        code: 'usage',
        message: expect.stringMatching(/^A livesites site has one page tree in one tab/),
      });
  });

  // docs/specs/015-api/cli.md "No drawn elements".
  it.each([
    ['edit', 'd', '-f', 'x'],
    ['push', 'x.livesites.json'],
    ['element', 'add', 'd', 'square'],
    ['el', 'rm', 'd', 'n1'],
    ['schema', 'elements'],
    ['page', 'set', 'd'],
    ['component', 'make', 'd'],
    ['changeset', 'apply', 'd', '-f', 'x'],
  ])('refuses %s %s, pointing at site change', (...words) => {
    const failure = failureOf(() => route(words));
    expect(failure).toMatchObject({
      exit: 2,
      code: 'usage',
      message: expect.stringContaining('livesites site change'),
    });
    expect(failure.hint).toBe('livesites site change --help');
  });

  it.each(['lint', 'diff'])('refuses tab %s, pointing at the site view', (word) => {
    expect(failureOf(() => route(['tab', word, 'd'])).message).toContain('livesites site outline');
  });
});

describe('fieldsOf', () => {
  it("reads each key's kind, whether it is required, its values and its description", () => {
    const fields = fieldsOf(verb('tab.view').input);
    expect(fields.find((f) => f.key === 'site')).toMatchObject({ kind: 'string', required: true });
    expect(fields.find((f) => f.key === 'view')).toMatchObject({
      kind: 'enum',
      required: false,
      values: ['site', 'comments'],
    });
    expect(fields.find((f) => f.key === 'budget')).toMatchObject({
      kind: 'number',
      required: false,
    });
    expect(fields.find((f) => f.key === 'all')).toMatchObject({
      kind: 'boolean',
      description: 'comments: include resolved threads',
    });
    expect(fieldsOf(verb('skill.print').input)).toEqual([]);
  });

  it('writes a key as its kebab-case flag', () => {
    expect(flagOf('withToken')).toBe('--with-token');
    expect(flagOf('tab')).toBe('--tab');
  });
});

describe('parseVerbArgs', () => {
  it('maps positionals in order and flags by kebab case, then checks the schema', () => {
    expect(
      parseVerbArgs(verb('tab.view'), [
        'Auth flow',
        '--tab',
        'Overview',
        '--budget',
        '300',
        '--all',
      ]),
    ).toEqual({
      site: 'Auth flow',
      tab: 'Overview',
      view: 'site',
      budget: 300,
      all: true,
    });
    expect(parseVerbArgs(verb('auth.login'), ['--with-token'])).toEqual({ withToken: true });
    expect(parseVerbArgs(verb('site.ls'), [])).toEqual({ limit: 20 });
  });

  it('refuses an unknown flag, an extra word, a missing argument and a bad value', () => {
    expect(failureOf(() => parseVerbArgs(verb('site.ls'), ['--token', 'x']))).toMatchObject({
      exit: 2,
      message: 'unknown flag --token for "site ls"',
      hint: 'livesites site ls --help',
    });
    expect(failureOf(() => parseVerbArgs(verb('tab.ls'), ['a', 'b']))).toMatchObject({
      message: 'unexpected "b"',
    });
    expect(failureOf(() => parseVerbArgs(verb('tab.ls'), []))).toMatchObject({
      message: 'missing <site>',
    });
    expect(failureOf(() => parseVerbArgs(verb('changeset.show'), ['site']))).toMatchObject({
      message: 'missing <changeset>',
    });
    expect(
      failureOf(() => parseVerbArgs(verb('tab.view'), ['d', '--view', 'nope'])).message,
    ).toMatch(/^--view: /);
    expect(failureOf(() => parseVerbArgs(verb('site.ls'), ['--limit', '0'])).message).toMatch(
      /^--limit: /,
    );
  });
});

describe('a verb without a CLI projection', () => {
  const bare = defineVerb({
    id: 'probe.bare',
    summary: 's',
    description: 'd',
    behaviour: 'read',
    input: z.object({ name: z.string() }),
    output: z.object({}),
  });

  it('takes every key as a flag, undescribed keys with an empty description', () => {
    expect(parseVerbArgs(bare, ['--name', 'x'])).toEqual({ name: 'x' });
    expect(fieldsOf(bare.input)).toEqual([
      { key: 'name', kind: 'string', required: true, description: '' },
    ]);
    expect(failureOf(() => parseVerbArgs(bare, []))).toMatchObject({ message: 'missing --name' });
  });
});

describe('flag problems', () => {
  it('name a valued flag without its value, a switch given one, and a short flag the verb lacks', () => {
    expect(failureOf(() => parseVerbArgs(verb('site.ls'), ['--limit']))).toMatchObject({
      message: '--limit needs a value',
    });
    expect(failureOf(() => parseVerbArgs(verb('tab.view'), ['d', '--all=1']))).toMatchObject({
      message: '--all takes no value',
    });
    expect(failureOf(() => parseVerbArgs(verb('tab.ls'), ['-x']))).toMatchObject({
      message: 'unknown flag -x for "tab ls"',
    });
  });
});

describe('rest positionals', () => {
  const words = defineVerb({
    id: 'probe.words',
    summary: 's',
    description: 'd',
    behaviour: 'write',
    input: z.object({
      site: z.string(),
      words: z.array(z.string()),
      dryRun: z.boolean().optional(),
    }),
    output: z.object({}),
    cli: {
      positionals: ['site', '...words'],
      examples: ['livesites probe words 3f9c a', 'livesites probe words 3f9c a b'],
      prints: 'nothing',
    },
  });

  it('collect the remaining words, past a flag and after --', () => {
    expect(parseVerbArgs(words, ['d', 'n3', 'label=Sign in', '--dry-run'])).toEqual({
      site: 'd',
      words: ['n3', 'label=Sign in'],
      dryRun: true,
    });
    expect(parseVerbArgs(words, ['d', 'n3', '--', '-20,0'])).toMatchObject({
      words: ['n3', '-20,0'],
    });
    expect(failureOf(() => parseVerbArgs(words, ['d']))).toMatchObject({
      message: 'missing <words…>',
    });
  });
});

describe('repeated flags', () => {
  const set = defineVerb({
    id: 'probe.set',
    summary: 's',
    description: 'd',
    behaviour: 'write',
    input: z.object({
      site: z.string(),
      clear: z.array(z.string()).optional(),
      kind: z.string().optional(),
    }),
    output: z.object({}),
    cli: {
      positionals: ['site'],
      examples: ['livesites probe set 3f9c --clear a', 'livesites probe set 3f9c'],
      prints: 'nothing',
    },
  });

  it('collect a list flag’s values in order, and read it as a list field', () => {
    expect(fieldsOf(set.input).find((f) => f.key === 'clear')).toMatchObject({ kind: 'list' });
    expect(
      parseVerbArgs(set, ['3f9c', '--clear', 'labels', '--clear', 'due', '--kind', 'bug']),
    ).toEqual({ site: '3f9c', clear: ['labels', 'due'], kind: 'bug' });
  });
});
