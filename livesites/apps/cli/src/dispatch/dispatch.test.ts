import { defineVerb, verbById } from '@livesites/agent-verbs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseVerbArgs } from '@liveworkspace/cli-kit/parse-verb-args';
import { describeDispatch } from '@liveworkspace/cli-kit/testing/suites/dispatch';
import { CliError, type CliFailure } from '../output/cli-error';
import { PRODUCT } from '../product';
import { route } from './route';

// A command line into a verb and its input (docs/specs/015-api/blueprints/cli.md "One command" steps 1 and 2): the
// suite every product CLI runs, over this CLI's verbs.
describeDispatch({
  product: PRODUCT,
  item: 'site',
  arg: 'site',
  alias: { word: 'doc', resource: 'site' },
  view: {
    default: 'site',
    other: 'comments',
    switch: 'all',
    says: 'comments: include resolved threads',
  },
  elements: false,
  route,
  verbById,
});

function failureOf(fn: () => unknown): CliFailure {
  try {
    fn();
  } catch (err) {
    if (err instanceof CliError) return err.failure;
    throw err;
  }
  throw new Error('expected a CliError');
}

describe('the commands a site no longer has', () => {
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
    expect(parseVerbArgs(PRODUCT.name, words, ['d', 'n3', 'label=Sign in', '--dry-run'])).toEqual({
      site: 'd',
      words: ['n3', 'label=Sign in'],
      dryRun: true,
    });
    expect(parseVerbArgs(PRODUCT.name, words, ['d', 'n3', '--', '-20,0'])).toMatchObject({
      words: ['n3', '-20,0'],
    });
    expect(failureOf(() => parseVerbArgs(PRODUCT.name, words, ['d']))).toMatchObject({
      message: 'missing <words…>',
    });
  });
});
