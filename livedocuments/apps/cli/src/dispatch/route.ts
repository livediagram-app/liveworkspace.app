// Which of this product's verbs a command line names (docs/specs/015-api/blueprints/cli.md "One command" step 1):
// @liveworkspace/cli-kit's router over its catalogue.

import {
  COMMAND_ALIASES,
  RESOURCE_ALIASES,
  RESOURCES,
  TOP_LEVEL,
  verbById,
  verbsOf,
} from '@livedocuments/agent-verbs';
import { createRoute } from '@liveworkspace/cli-kit/app/route';
import { PRODUCT } from '../product';

export const route = createRoute(PRODUCT, {
  COMMAND_ALIASES,
  RESOURCE_ALIASES,
  RESOURCES,
  TOP_LEVEL,
  verbById,
  verbsOf,
});
