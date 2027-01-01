// `wait <site> --for comment|change` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33, CLI80):
// @liveworkspace/cli-kit's, over this product's room.

import { revOfEtag } from '@livesites/api-schema';
import { threadListingLines } from '@livesites/site-views';
import { createWait } from '@liveworkspace/cli-kit/item/wait';
import { STREAM } from '../room/stream';

export { WAIT_SETTLE_MS, type WaitInput } from '@liveworkspace/cli-kit/item/wait';

export const waitFor = createWait({
  ...STREAM,
  revOfEtag,
  threadLines: threadListingLines,
  ownAnswer: null,
});
