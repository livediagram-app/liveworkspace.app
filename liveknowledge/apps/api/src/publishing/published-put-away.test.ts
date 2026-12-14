// A knowledgebase put away answers nothing on its public site (docs/specs/030-knowledgebase/publishing.md "Put away";
// blueprint P20a): in the Trash or archived, every public read is the same not-found as a miss, and a restore brings
// the same site back. The room decides from where it heard the knowledgebase stands, before the snapshot is read.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOC, roomWorld } from '../document-room/automations/test-automation-world';
import type { PublishedAnswer, PublishedRead } from './published-reads';

const SNAPSHOT: PublishedAnswer = {
  status: 'ok',
  site: { address: 'guide', name: 'Guide', style: {} as never, noindex: false, tree: [] },
};

vi.mock('./published-reads', async (original) => ({
  ...(await original<typeof import('./published-reads')>()),
  readPublished: vi.fn(async () => SNAPSHOT),
}));

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const READS: PublishedRead[] = [
  { kind: 'page', address: null },
  { kind: 'search', query: 'guide' },
  { kind: 'sitemap' },
  { kind: 'media', imageId: 'img_1' },
];

describe('a published knowledgebase put away', () => {
  it('answers none on every public read while archived or in the Trash, and its site again once back', async () => {
    const w = roomWorld();
    await w.create();
    for (const read of READS) expect(await w.room.publishedRead(DOC, read)).toEqual(SNAPSHOT);

    await w.room.takeStanding(DOC, { archived: false, trashed: true, at: Date.now() });
    for (const read of READS)
      expect(await w.room.publishedRead(DOC, read)).toEqual({ status: 'none' });

    await w.room.takeStanding(DOC, { archived: true, trashed: false, at: Date.now() + 1 });
    for (const read of READS)
      expect(await w.room.publishedRead(DOC, read)).toEqual({ status: 'none' });

    await w.room.takeStanding(DOC, { archived: false, trashed: false, at: Date.now() + 2 });
    for (const read of READS) expect(await w.room.publishedRead(DOC, read)).toEqual(SNAPSHOT);
  });
});
