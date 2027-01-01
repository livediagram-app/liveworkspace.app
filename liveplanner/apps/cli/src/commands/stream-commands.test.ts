// `wait` and `watch` through the whole command (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33, CLI80): the suite every
// product CLI runs, over this CLI's item and room.
import { describe, expect, it } from 'vitest';
import { PROJECT_TRASHED_CLOSE } from '@liveplanner/api-schema';
import {
  describeStreamCommands,
  streamKit,
} from '@liveworkspace/cli-kit/testing/suites/stream-commands';
import { ITEM } from '../item';
import { run } from '../main';
import { capabilities, fakeIo, NOW, type Route } from '../testing/fake-io';
import { WAIT_SETTLE_MS } from './wait';

const facts = {
  item: ITEM,
  fakeIo,
  run,
  capabilities,
  trashedClose: PROJECT_TRASHED_CLOSE,
  missed: (ref: string) => `what changed meanwhile: liveplanner tab diff "${ref}"`,
  keepsCopies: true,
};

describeStreamCommands(facts);

const { DOC, tick, host, start, op } = streamKit(facts);

// A card's comments (docs/specs/026-plan/items.md "Comments"): on no tab, their thread sent whole on every write.
const said = (id: string, text: string) => ({ id, text, createdAt: NOW, authorName: 'Sam' });
const cardThread = (...comments: ReturnType<typeof said>[]) => ({
  id: 'th-1',
  title: 'Copy',
  resolved: false,
  comments,
  updatedAt: NOW,
  cards: [{ projectId: DOC, itemId: 'i1' }],
});
const plan =
  (threads: () => unknown[]): Route =>
  (request, url) => {
    if (url.pathname === `/api/projects/${DOC}/threads`)
      return Response.json({ threads: threads() });
    if (url.pathname === `/api/projects/${DOC}/items`) return Response.json({ items: [] });
    if (url.pathname === `/api/projects/${DOC}/plan`) return Response.json({ types: [] });
    return host()(request, url);
  };
const threads = (...upserts: unknown[]) => ({ kind: 'threads', upserts, removed: [] });

describe('a card’s comments', () => {
  it('end a wait for a comment, a thread sent again for anything else passed over', async () => {
    let now = [cardThread(said('cc1', 'First'))];
    const { io, exit } = await start(
      ['wait', DOC, '--for', 'comment', '--tab', 'Main'],
      plan(() => now),
    );
    op(io, threads({ ...cardThread(said('cc1', 'First')), resolved: true }));
    now = [cardThread(said('cc1', 'First'), said('cc2', 'Shorter?'))];
    op(io, threads(...now));
    expect(await exit).toBe(0);
    expect(io.out()).toContain('  cc2 Sam: Shorter?\n');
    expect(io.out()).toMatch(/^th-1 +open +"Copy"/);
  });

  it('are said alone when their thread has gone since', async () => {
    const { io, exit } = await start(
      ['wait', DOC, '--for', 'comment'],
      plan(() => []),
    );
    op(io, threads(cardThread(said('cc9', 'Gone?'))));
    expect(await exit).toBe(0);
    expect(io.out()).toBe('comment on card thread "Copy" by Sam: "Gone?"\n');
  });

  it('are printed by watch with the cards written, whatever tab it is on', async () => {
    const { io, exit } = await start(
      ['watch', DOC, '--tab', 'Main'],
      plan(() => []),
    );
    op(io, { kind: 'items', upserts: [{ key: 12, fields: { title: 'Ship' } }], removed: [] });
    op(io, threads(cardThread(said('cc1', 'Done?'))));
    op(io, threads(cardThread(said('cc1', 'Done?'))));
    op(io, { kind: 'sheets', tabId: 'main', sheetId: 's1', rev: 2 });
    await tick();
    io.interrupt();
    expect(await exit).toBe(0);
    expect(io.out()).toBe(
      'card #12 "Ship" changed\ncomment on card thread "Copy" by Sam: "Done?"\ntab "Main" changed\n',
    );
  });
});

describe('a plan’s cards', () => {
  it('hears a card written and the card types changed', async () => {
    const heard = async (value: unknown) => {
      const { io, exit } = await start(['wait', DOC, '--for', 'change']);
      op(io, value);
      await io.advance(WAIT_SETTLE_MS);
      expect(await exit).toBe(0);
      return io.out();
    };
    const card = { key: 12, fields: { title: 'Ship' } };
    expect(await heard({ kind: 'items', upserts: [card], removed: [] })).toBe(
      'card #12 "Ship" changed\n',
    );
    expect(await heard({ kind: 'item-types', itemTypes: null })).toBe('card types changed\n');
  });
});
