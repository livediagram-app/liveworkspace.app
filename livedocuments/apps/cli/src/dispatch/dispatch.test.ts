import { verbById } from '@livedocuments/agent-verbs';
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
