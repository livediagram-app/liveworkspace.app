// `wait` and `watch` through the whole command (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33, CLI80): the suite every
// product CLI runs, over this CLI's item and room.
import { DOCUMENT_TRASHED_CLOSE } from '@livedocuments/api-schema';
import { describeStreamCommands } from '@liveworkspace/cli-kit/testing/suites/stream-commands';
import { ITEM } from '../item';
import { run } from '../main';
import { capabilities, fakeIo } from '../testing/fake-io';

describeStreamCommands({
  item: ITEM,
  fakeIo,
  run,
  capabilities,
  trashedClose: DOCUMENT_TRASHED_CLOSE,
  missed: (ref: string) => `what changed meanwhile: livedocuments tab diff "${ref}"`,
  keepsCopies: true,
});
