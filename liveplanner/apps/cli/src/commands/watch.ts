// `watch <project>` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33): @liveworkspace/cli-kit's, over this
// product's room.

import { computeRefs } from '@liveplanner/project';
import { createWatch } from '@liveworkspace/cli-kit/item/watch';
import { STREAM } from '../room/stream';

export const watch = createWatch({ ...STREAM, computeRefs });
