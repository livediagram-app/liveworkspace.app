import { describe, expect, it } from 'vitest';
import { verbById, type Verb } from '@liveknowledge/agent-verbs';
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
  it('read a page to write, a batch of pages, and the share defaults', () => {
    expect(parse(verb('write'), ['H', 'Deploys', '--no-cover'])).toEqual({
      doc: 'H',
      page: 'Deploys',
      noCover: true,
    });
    expect(parse(verb('document.create'), ['H', '--pages', 'p.json', '--no-mark-used'])).toEqual({
      name: 'H',
      pages: 'p.json',
      markUsed: false,
    });
    expect(parse(verb('document.share'), ['H'])).toEqual({
      doc: 'H',
      role: 'participate',
      expiry: 'never',
    });
  });
});
