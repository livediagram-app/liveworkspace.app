// `wait <doc> --for comment|change` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33, CLI80):
// @liveworkspace/cli-kit's, over this product's room.

import { revOfEtag } from '@liveknowledge/api-schema';
import { threadListingLines } from '@liveknowledge/document-views';
import { createWait } from '@liveworkspace/cli-kit/item/wait';
import { pageCommentLine } from '../room/room-events';
import { STREAM } from '../room/stream';

export { WAIT_SETTLE_MS, type WaitInput } from '@liveworkspace/cli-kit/item/wait';

export const waitFor = createWait({
  ...STREAM,
  revOfEtag,
  threadLines: threadListingLines,
  ownAnswer: (_ctx, { tabs }, event) => [
    pageCommentLine(event, tabs.find((t) => t.id === event.tabId)?.name ?? event.tabId),
  ],
});
