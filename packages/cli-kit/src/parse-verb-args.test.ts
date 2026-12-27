import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CliError, type CliFailure } from './cli-error';
import { parseVerbArgs, type ParsableVerb } from './parse-verb-args';

const failureOf = (fn: () => unknown): CliFailure => {
  try {
    fn();
  } catch (err) {
    if (err instanceof CliError) return err.failure;
    throw err;
  }
  throw new Error('expected a CliError');
};

const itemSet: ParsableVerb = {
  id: 'item.set',
  input: z.object({
    project: z.string(),
    item: z.string(),
    fields: z.array(z.string()).optional(),
    clear: z.array(z.string()).optional(),
    dryRun: z.boolean().optional(),
  }),
  cli: { positionals: ['project', 'item'] },
};

const connect: ParsableVerb = {
  id: 'element.connect',
  input: z.object({ doc: z.string(), words: z.array(z.string()), tab: z.string().optional() }),
  cli: { positionals: ['doc', '...words'] },
};

describe('parseVerbArgs', () => {
  it('turns a switch off with --no-<flag>, the last of the two winning, never after --', () => {
    expect(parseVerbArgs('x', itemSet, ['P', '1', '--no-dry-run'])).toMatchObject({
      dryRun: false,
    });
    expect(parseVerbArgs('x', itemSet, ['P', '1', '--dry-run', '--no-dry-run'])).toMatchObject({
      dryRun: false,
    });
    expect(parseVerbArgs('x', itemSet, ['P', '1', '--no-dry-run', '--dry-run'])).toMatchObject({
      dryRun: true,
    });
    expect(parseVerbArgs('x', connect, ['D', '--', '--no-tab'])).toMatchObject({
      words: ['--no-tab'],
    });
    expect(failureOf(() => parseVerbArgs('x', itemSet, ['P', '1', '--no-fields']))).toMatchObject({
      code: 'usage',
    });
  });

  it('reads positionals in order and flags by their kebab-case names', () => {
    expect(parseVerbArgs('x', itemSet, ['Plan', '12', '--dry-run'])).toEqual({
      project: 'Plan',
      item: '12',
      dryRun: true,
    });
  });

  it('takes a list flag once per value, and its trailing key=value pairs too', () => {
    expect(
      parseVerbArgs('x', itemSet, [
        'P',
        '1',
        '--fields',
        'priority=urgent',
        'flagged=true',
        '--dry-run',
      ]),
    ).toMatchObject({ fields: ['priority=urgent', 'flagged=true'], dryRun: true });
    expect(
      parseVerbArgs('x', itemSet, ['P', '1', '--fields', 'a=1', '--fields', 'b=2']),
    ).toMatchObject({ fields: ['a=1', 'b=2'] });
    // A word that is no pair ends the list: it is the next positional or an error, never a field.
    expect(
      failureOf(() => parseVerbArgs('x', itemSet, ['P', '--fields', 'a=1', '9', 'x'])),
    ).toMatchObject({
      message: 'unexpected "x"',
    });
  });

  it('keeps the arrow of an edit operation as a word in its place', () => {
    expect(
      parseVerbArgs('x', connect, ['Doc', 'a', '->', 'b', 'label=go', '--tab', 'Flow']),
    ).toEqual({
      doc: 'Doc',
      words: ['a', '->', 'b', 'label=go'],
      tab: 'Flow',
    });
  });

  it('takes a value that starts with a dash as written, and still refuses a flag in its place', () => {
    const words = (...given: string[]) =>
      (parseVerbArgs('x', connect, ['D', ...given]) as { words: string[] }).words;
    expect(words('-5', '-.5', '- one\n- two', '---\ntitle: A', '--force is on')).toEqual([
      '-5',
      '-.5',
      '- one\n- two',
      '---\ntitle: A',
      '--force is on',
    ]);
    expect(parseVerbArgs('x', connect, ['D', 'a', '--tab', '- one'])).toMatchObject({
      tab: '- one',
      words: ['a'],
    });
    expect(parseVerbArgs('x', connect, ['D', 'a', '--tab', '->'])).toMatchObject({ tab: '->' });
    expect(parseVerbArgs('x', itemSet, ['P', '1', '--clear', '-1', '--clear', 'b'])).toMatchObject({
      clear: ['-1', 'b'],
    });
    expect(
      failureOf(() => parseVerbArgs('x', itemSet, ['P', '1', '--fields', '--dry-run'])),
    ).toMatchObject({ message: '--fields needs a value' });
    expect(failureOf(() => parseVerbArgs('x', connect, ['D', '--nope=a b', 'c']))).toMatchObject({
      message: 'unknown flag --nope for "element connect"',
    });
  });

  it('refuses unknown flags, missing values and missing arguments as usage, naming the command', () => {
    expect(
      failureOf(() => parseVerbArgs('liveplanner', itemSet, ['P', '1', '--nope'])),
    ).toMatchObject({
      exit: 2,
      message: 'unknown flag --nope for "item set"',
      hint: 'liveplanner item set --help',
    });
    expect(failureOf(() => parseVerbArgs('x', itemSet, ['P']))).toMatchObject({
      message: 'missing <item>',
    });
    expect(failureOf(() => parseVerbArgs('x', itemSet, ['P', '1', '--dry-run=yes']))).toMatchObject(
      {
        message: '--dry-run takes no value',
      },
    );
  });
});
