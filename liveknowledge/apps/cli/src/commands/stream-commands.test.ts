// `wait` and `watch` through the whole command (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33, CLI80): the suite every
// product CLI runs, over this CLI's item and room.
import { describe, expect, it } from 'vitest';
import { DOCUMENT_TRASHED_CLOSE } from '@liveknowledge/api-schema';
import {
  describeStreamCommands,
  streamKit,
} from '@liveworkspace/cli-kit/testing/suites/stream-commands';
import { ITEM } from '../item';
import { run } from '../main';
import { capabilities, fakeIo } from '../testing/fake-io';

const facts = {
  item: ITEM,
  fakeIo,
  run,
  capabilities,
  trashedClose: DOCUMENT_TRASHED_CLOSE,
  missed: (ref: string) => `what changed meanwhile: liveknowledge tab diff "${ref}"`,
  keepsCopies: true,
};

describeStreamCommands(facts);

const { DOC, tick, start, op } = streamKit(facts);

// A comment at the foot of a page (docs/specs/030-knowledgebase/page-comments.md): on no element.
const pageComment = {
  kind: 'page-thread',
  tabId: 'main',
  thread: {
    id: 'pt1',
    updatedAt: 9,
    comments: [
      { id: 'pc1', text: 'First', createdAt: 5, authorName: 'Ana' },
      { id: 'pc2', text: 'Out of date?', createdAt: 9, authorName: 'Sam' },
    ],
  },
};

describe('a page’s comments', () => {
  it('end a wait for a comment, and are printed by watch', async () => {
    const waiting = await start(['wait', DOC, '--for', 'comment']);
    op(waiting.io, { ...pageComment, thread: { ...pageComment.thread, updatedAt: 10 } });
    op(waiting.io, pageComment);
    expect(await waiting.exit).toBe(0);
    expect(waiting.io.out()).toBe('comment on page "Main" by Sam: "Out of date?"\n');
    const watching = await start(['watch', DOC]);
    op(watching.io, pageComment);
    op(watching.io, { kind: 'article', tabId: 'main', flow: 'f1', ops: [] });
    await tick();
    watching.io.interrupt();
    expect(await watching.exit).toBe(0);
    expect(watching.io.out()).toBe(
      'comment on page "Main" by Sam: "Out of date?"\ntab "Main" changed\n',
    );
  });

  it('name a page made since by its id', async () => {
    const { io, exit } = await start(['wait', DOC, '--for', 'comment']);
    op(io, { ...pageComment, tabId: 'fresh' });
    expect(await exit).toBe(0);
    expect(io.out()).toBe('comment on page "fresh" by Sam: "Out of date?"\n');
  });
});
