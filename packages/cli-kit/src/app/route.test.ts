import { describe, expect, it } from 'vitest';
import { CliError, type CliFailure } from '../cli-error';
import { createRoute } from './route';

const VERBS = ['guide', 'tab.view', 'change.apply'].map((id) => ({ id }));
const catalogue = {
  COMMAND_ALIASES: { edit: 'change.apply' },
  RESOURCE_ALIASES: { t: 'tab' },
  RESOURCES: [{ name: 'tab' }, { name: 'change' }],
  TOP_LEVEL: ['guide'],
  verbById: (id: string) => VERBS.find((v) => v.id === id),
  verbsOf: (resource: string) => VERBS.filter((v) => v.id.startsWith(`${resource}.`)),
};
const plain = createRoute({ name: 'live' }, catalogue);
const retiring = createRoute(
  { name: 'live' },
  {
    ...catalogue,
    RETIRED_VERBS: {
      'tab.add': { message: 'one tab only', hint: 'live tab view' },
      push: { message: 'nothing to push', hint: 'live guide' },
    },
  },
);

function failureOf(fn: () => unknown): CliFailure {
  try {
    fn();
  } catch (err) {
    if (err instanceof CliError) return err.failure;
    throw err;
  }
  throw new Error('expected a CliError');
}

describe('createRoute', () => {
  it('finds a top-level verb, a command alias, a resource by either name, and its verb', () => {
    expect(plain([])).toEqual({ kind: 'top' });
    expect(plain(['guide', 'x'])).toEqual({ kind: 'verb', verb: { id: 'guide' }, rest: ['x'] });
    expect(plain(['edit', 'd'])).toEqual({
      kind: 'verb',
      verb: { id: 'change.apply' },
      rest: ['d'],
    });
    expect(plain(['t'])).toEqual({ kind: 'resource', resource: 'tab' });
    expect(plain(['tab', 'view', 'd'])).toEqual({
      kind: 'verb',
      verb: { id: 'tab.view' },
      rest: ['d'],
    });
  });

  it('refuses an unknown word, naming a near one when there is one', () => {
    expect(failureOf(() => plain(['tabs']))).toMatchObject({
      message: 'unknown command "tabs"',
      lines: ['did you mean: tab'],
      hint: 'live --help',
    });
    expect(failureOf(() => plain(['zzzzzz']))).not.toHaveProperty('lines');
    expect(failureOf(() => plain(['tab', 'vew']))).toMatchObject({
      message: 'unknown verb "vew" for "tab"',
      lines: ['did you mean: view'],
      hint: 'live tab --help',
    });
    expect(failureOf(() => plain(['tab', 'zzzzzz']))).not.toHaveProperty('lines');
  });

  it('refuses a command the product no longer has in its own words, and any other as unknown', () => {
    expect(failureOf(() => retiring(['tab', 'add', 'x']))).toEqual({
      exit: 2,
      code: 'usage',
      message: 'one tab only',
      hint: 'live tab view',
    });
    expect(failureOf(() => retiring(['push']))).toMatchObject({ message: 'nothing to push' });
    expect(failureOf(() => retiring(['tab', 'vew'])).message).toBe('unknown verb "vew" for "tab"');
    expect(failureOf(() => retiring(['constructor'])).message).toBe(
      'unknown command "constructor"',
    );
  });
});
