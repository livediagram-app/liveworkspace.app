// Every product's words into a verb and its input (each product's docs/specs/015-api/blueprints/cli.md "One command"
// steps 1 and 2), run by its dispatch/dispatch.test.ts over its own verbs.
import { describe, expect, it } from 'vitest';
import { defineVerb } from '@liveworkspace/agent-verbs/define';
import { z } from 'zod';
import type { Routed } from '../../app/route';
import { CliError, type CliFailure } from '../../cli-error';
import { fieldsOf, flagOf } from '../../fields';
import { parseVerbArgs as parseIn, type ParsableVerb } from '../../parse-verb-args';
import type { AnyVerb } from '../../app/verb';

export function describeDispatch(f: {
  product: { name: string };
  item: string;
  /** The positional its verbs name an item by: `doc`, `project`. */
  arg: string;
  /** A resource's short name. */
  alias: { word: string; resource: string };
  /** `tab view`'s own: its default view where that is not `outline`, another of its views, and a switch with what help
   *  says of it. */
  view: { default?: string; other: string; switch: string; says: string };
  /** False for a product whose verbs change no element (no `element set`, `changeset apply` or `edit`). */
  elements?: boolean;
  route: (words: readonly string[]) => Routed<AnyVerb>;
  verbById: (id: string) => AnyVerb | undefined;
}): void {
  const { item, arg, view, route } = f;
  const product = f.product.name;
  const defaultView = view.default ?? 'outline';
  function failureOf(fn: () => unknown): CliFailure {
    try {
      fn();
    } catch (err) {
      if (err instanceof CliError) return err.failure;
      throw err;
    }
    throw new Error('expected a CliError');
  }

  const verb = (id: string) => f.verbById(id)!;
  const parseVerbArgs = (v: ParsableVerb, words: readonly string[]) =>
    parseIn(f.product.name, v, words);

  describe('route', () => {
    it('finds a top-level verb, a resource, an alias and a resource verb', () => {
      expect(route([])).toEqual({ kind: 'top' });
      expect(route(['guide', 'edit'])).toMatchObject({
        kind: 'verb',
        verb: { id: 'guide' },
        rest: ['edit'],
      });
      expect(route([f.alias.word])).toEqual({ kind: 'resource', resource: f.alias.resource });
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
        hint: `${product} --help`,
      });
      expect(failureOf(() => route(['zzzzzz']))).toEqual({
        exit: 2,
        code: 'usage',
        message: 'unknown command "zzzzzz"',
        hint: `${product} --help`,
      });
      // An object's own keys only: a word that names a built-in property is no command.
      expect(failureOf(() => route(['constructor']))).toMatchObject({ exit: 2, code: 'usage' });
      expect(failureOf(() => route(['tab', 'vew']))).toMatchObject({
        lines: ['did you mean: view'],
        hint: `${product} tab --help`,
      });
      expect(failureOf(() => route(['tab', 'zzzzzz']))).not.toHaveProperty('lines');
    });
  });

  describe('fieldsOf', () => {
    it("reads each key's kind, whether it is required, its values and its description", () => {
      const fields = fieldsOf(verb('tab.view').input);
      expect(fields.find((field) => field.key === arg)).toMatchObject({
        kind: 'string',
        required: true,
      });
      expect(fields.find((field) => field.key === 'view')).toMatchObject({
        kind: 'enum',
        required: false,
        values: expect.arrayContaining([defaultView, view.other]) as unknown,
      });
      expect(fields.find((field) => field.key === 'budget')).toMatchObject({
        kind: 'number',
        required: false,
      });
      expect(fields.find((field) => field.key === view.switch)).toMatchObject({
        kind: 'boolean',
        description: view.says,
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
          `--${view.switch}`,
        ]),
      ).toEqual({
        [arg]: 'Auth flow',
        tab: 'Overview',
        view: defaultView,
        budget: 300,
        [view.switch]: true,
      });
      expect(parseVerbArgs(verb('auth.login'), ['--with-token'])).toEqual({ withToken: true });
      expect(parseVerbArgs(verb(`${item}.ls`), [])).toEqual({ limit: 20 });
    });

    it('refuses an unknown flag, an extra word, a missing argument and a bad value', () => {
      expect(failureOf(() => parseVerbArgs(verb(`${item}.ls`), ['--token', 'x']))).toMatchObject({
        exit: 2,
        message: `unknown flag --token for "${item} ls"`,
        hint: `${product} ${item} ls --help`,
      });
      expect(failureOf(() => parseVerbArgs(verb('tab.ls'), ['a', 'b']))).toMatchObject({
        message: 'unexpected "b"',
      });
      expect(failureOf(() => parseVerbArgs(verb('tab.ls'), []))).toMatchObject({
        message: `missing <${arg}>`,
      });
      expect(failureOf(() => parseVerbArgs(verb('changeset.show'), ['doc']))).toMatchObject({
        message: 'missing <changeset>',
      });
      expect(
        failureOf(() => parseVerbArgs(verb('tab.view'), ['d', '--view', 'nope'])).message,
      ).toMatch(/^--view: /);
      expect(failureOf(() => parseVerbArgs(verb(`${item}.ls`), ['--limit', '0'])).message).toMatch(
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
      expect(failureOf(() => parseVerbArgs(verb(`${item}.ls`), ['--limit']))).toMatchObject({
        message: '--limit needs a value',
      });
      expect(
        failureOf(() => parseVerbArgs(verb('tab.view'), ['d', `--${view.switch}=1`])),
      ).toMatchObject({
        message: `--${view.switch} takes no value`,
      });
      expect(failureOf(() => parseVerbArgs(verb('tab.ls'), ['-x']))).toMatchObject({
        message: 'unknown flag -x for "tab ls"',
      });
    });
  });

  describe.runIf(f.elements !== false)('rest positionals and short flags', () => {
    it('collect the remaining words, read -f, and route the edit alias', () => {
      expect(
        parseVerbArgs(verb('element.set'), [
          'Auth flow',
          'n3',
          'label=Sign in',
          '--tab',
          'Main',
          '--dry-run',
        ]),
      ).toEqual({
        [arg]: 'Auth flow',
        tab: 'Main',
        words: ['n3', 'label=Sign in'],
        dryRun: true,
      });
      expect(parseVerbArgs(verb('element.rm'), ['d', 'n3', '--', '-20,0'])).toMatchObject({
        words: ['n3', '-20,0'],
      });
      expect(parseVerbArgs(verb('changeset.apply'), ['d', '-f', '-'])).toMatchObject({ file: '-' });
      expect(route(['edit', 'd', '-f', 'x'])).toMatchObject({
        kind: 'verb',
        verb: { id: 'changeset.apply' },
        rest: ['d', '-f', 'x'],
      });
    });

    it('name a missing rest, a short flag without its value, and the alias as a suggestion', () => {
      expect(failureOf(() => parseVerbArgs(verb('element.rm'), ['d']))).toMatchObject({
        message: 'missing <words…>',
      });
      expect(failureOf(() => parseVerbArgs(verb('changeset.apply'), ['d', '-f']))).toMatchObject({
        message: '--file needs a value',
      });
      expect(failureOf(() => parseVerbArgs(verb('changeset.apply'), ['d']))).toMatchObject({
        message: 'missing --file',
      });
      expect(failureOf(() => route(['edt']))).toMatchObject({ lines: ['did you mean: edit'] });
    });
  });

  describe('repeated flags', () => {
    const set = defineVerb({
      id: 'probe.set',
      summary: 's',
      description: 'd',
      behaviour: 'write',
      input: z.object({
        doc: z.string(),
        clear: z.array(z.string()).optional(),
        kind: z.string().optional(),
      }),
      output: z.object({}),
      cli: {
        positionals: ['doc'],
        examples: [`${product} probe set 3f9c --clear a`, `${product} probe set 3f9c`],
        prints: 'nothing',
      },
    });

    it('collect a list flag’s values in order, and read it as a list field', () => {
      expect(fieldsOf(set.input).find((field) => field.key === 'clear')).toMatchObject({
        kind: 'list',
      });
      expect(
        parseVerbArgs(set, ['3f9c', '--clear', 'labels', '--clear', 'due', '--kind', 'bug']),
      ).toEqual({ doc: '3f9c', clear: ['labels', 'due'], kind: 'bug' });
    });
  });
}
