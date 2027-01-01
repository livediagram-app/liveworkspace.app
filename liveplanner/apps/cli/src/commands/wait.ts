// `wait <project> --for comment|change` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33, CLI80):
// @liveworkspace/cli-kit's, over this product's room.

import { revOfEtag } from '@liveplanner/api-schema';
import { threadListingLines } from '@liveplanner/project-views';
import { createWait } from '@liveworkspace/cli-kit/item/wait';
import { ownAnswer } from '../room/card-comments';
import { STREAM } from '../room/stream';

export { WAIT_SETTLE_MS, type WaitInput } from '@liveworkspace/cli-kit/item/wait';

export const waitFor = createWait({
  ...STREAM,
  revOfEtag,
  threadLines: threadListingLines,
  ownAnswer: ownAnswer,
});
