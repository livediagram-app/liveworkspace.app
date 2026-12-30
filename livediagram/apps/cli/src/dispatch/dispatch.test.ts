import { describe, expect, it } from 'vitest';
import { verbById, type Verb } from '@livediagram/agent-verbs';
import { fieldsOf } from '@liveworkspace/cli-kit/fields';
import { parseVerbArgs } from '@liveworkspace/cli-kit/parse-verb-args';
import { describeDispatch } from '@liveworkspace/cli-kit/testing/suites/dispatch';
import { PRODUCT } from '../product';
import { route } from './route';

// A command line into a verb and its input (docs/specs/015-api/blueprints/cli.md "One command" steps 1 and 2): the
// suite every product CLI runs, over this CLI's verbs.
describeDispatch({
  product: PRODUCT,
  item: 'document',
  arg: 'doc',
  alias: { word: 'doc', resource: 'document' },
  view: { other: 'graph', switch: 'coarse', says: 'layout: rows instead of geometry' },
  route,
  verbById,
});

const verb = (id: string): Verb => verbById(id)!;
const parse = (v: Verb, words: readonly string[]) => parseVerbArgs(PRODUCT.name, v, words);

describe('this CLI’s own verbs', () => {
  it('collect a list flag’s values in order, and read it as a list field', () => {
    const init = verb('link.init');
    expect(fieldsOf(init.input).find((f) => f.key === 'doc')).toMatchObject({ kind: 'list' });
    expect(parse(init, ['--doc', '3f9c', '--doc', '7a1b', '--level', 'files'])).toEqual({
      doc: ['3f9c', '7a1b'],
      level: 'files',
    });
    expect(parse(init, [])).toEqual({});
  });
});
