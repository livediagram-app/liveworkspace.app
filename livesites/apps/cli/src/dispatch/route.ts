// Which of this product's verbs a command line names (docs/specs/015-api/blueprints/cli.md "One command" step 1):
// @liveworkspace/cli-kit's router over its catalogue, a verb a site no longer has (RETIRED_VERBS) refused in its own
// words.

import {
  RESOURCE_ALIASES,
  RESOURCES,
  RETIRED_VERBS,
  TOP_LEVEL,
  verbById,
  verbsOf,
} from '@livesites/agent-verbs';
import { createRoute } from '@liveworkspace/cli-kit/app/route';
import { PRODUCT } from '../product';

export const route = createRoute(PRODUCT, {
  COMMAND_ALIASES: {},
  RESOURCE_ALIASES,
  RESOURCES,
  RETIRED_VERBS,
  TOP_LEVEL,
  verbById,
  verbsOf,
});
