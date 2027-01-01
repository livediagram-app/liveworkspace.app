// `wait` and `watch` through the whole command (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33, CLI80): the suite every
// product CLI runs, over this CLI's item and room.
import { SITE_TRASHED_CLOSE } from '@livesites/api-schema';
import { describeStreamCommands } from '@liveworkspace/cli-kit/testing/suites/stream-commands';
import { ITEM } from '../item';
import { run } from '../main';
import { capabilities, fakeIo } from '../testing/fake-io';

describeStreamCommands({
  item: ITEM,
  fakeIo,
  run,
  capabilities,
  trashedClose: SITE_TRASHED_CLOSE,
  missed: (ref: string) => `how it stands now: livesites site outline "${ref}"`,
  keepsCopies: false,
});
