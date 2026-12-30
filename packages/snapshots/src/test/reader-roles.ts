// The role contract every product's snapshot routes hold (docs/specs/013-workspace/snapshots.md "Whose ids a reader
// sees"): each product's own test arranges an item holding COMMENTS, wired as its room wires it, and runs this. Not a
// `.test.ts` file, so it is only ever run from one.
import { describe, expect, it } from 'vitest';

export const SIGNED_IN = {
  owner: 'user_ada',
  editor: 'user_bo',
  participant: 'user_dee',
  viewer: 'user_eve',
};
export const SIGNED_OUT = {
  owner: 'guest_ada',
  editor: 'guest_bo',
  participant: 'guest_dee',
  viewer: 'guest_eve',
};

type TestComment = {
  id: string;
  text: string;
  createdAt: number;
  authorName: string;
  authorColor: string;
  authorId: string;
  tokenId?: string;
};

const comment = (authorId: string, over: Partial<TestComment> = {}): TestComment => ({
  id: `by-${authorId}`,
  text: 'Hello',
  createdAt: 1,
  authorName: 'Someone',
  authorColor: '#123456',
  authorId,
  ...over,
});

/** A comment by everyone, signed in and signed out, the signed-in Editor's posted with a token. */
export const COMMENTS: TestComment[] = [
  ...Object.values(SIGNED_IN).map((id) =>
    comment(id, id === SIGNED_IN.editor ? { tokenId: 'tok_bo' } : {}),
  ),
  ...Object.values(SIGNED_OUT).map((id) => comment(id)),
];

/** A thread holding COMMENTS, each comment's id under `prefix` where the item holds more than one. */
export const threadOfEveryone = (prefix = '') => ({
  resolved: false,
  comments: COMMENTS.map((c) => ({ ...c, id: `${prefix}${c.id}` })),
});

type Level = 'edit' | 'participate' | 'view';
type SendAs = { id: string | null; level: Level };

export type ReaderRolesItem = {
  /** One snapshot route on the item, asked by this person through a grant at this level. */
  send: (method: string, path: string, as: SendAs) => Promise<Response>;
  /** Everything the item holds that carries a thread, as stored. */
  stored: () => Promise<unknown>;
  /** The same as the live item's own reads hand it to this person, who is not its owner. */
  live: (readerId: string) => Promise<unknown>;
  /** Takes every thread off the item, so a revert has something to put back. */
  clear: () => Promise<void>;
};

type AuthorIds = Record<string, { authorId?: unknown; tokenId?: unknown }>;

// Each comment anywhere in a value, by id, with the ids it carries.
function authorsIn(value: unknown, found: AuthorIds = {}): AuthorIds {
  if (typeof value !== 'object' || value === null) return found;
  const { comments } = value as { comments?: unknown };
  if (Array.isArray(comments)) {
    for (const c of comments as { id: string; authorId?: unknown; tokenId?: unknown }[]) {
      found[c.id] = {
        ...(c.authorId === undefined ? {} : { authorId: c.authorId }),
        ...(c.tokenId === undefined ? {} : { tokenId: c.tokenId }),
      };
    }
  }
  for (const child of Object.values(value)) authorsIn(child, found);
  return found;
}

const everyId = [...Object.values(SIGNED_IN), ...Object.values(SIGNED_OUT), 'tok_bo'];
const idsNamed = (text: string) => everyId.filter((id) => text.includes(`"${id}"`));

type Read = { snapshot: { author: { id: string; name: string } | null }; text: string };

/** Runs the contract over an item made by `arrange` for an owner with this id. */
export function describeSnapshotReaders(arrange: (ownerId: string) => Promise<ReaderRolesItem>) {
  const taken = async (ownerId: string) => {
    const item = await arrange(ownerId);
    const owner: SendAs = { id: ownerId, level: 'edit' };
    const res = await item.send('POST', '/snapshots', owner);
    expect(res.status).toBe(201);
    const { snapshot } = (await res.json()) as { snapshot: { id: string } };
    return { item, owner, path: `/snapshots/${snapshot.id}` };
  };
  const read = async (item: ReaderRolesItem, path: string, as: SendAs) => {
    const res = await item.send('GET', path, as);
    expect(res.status).toBe(200);
    return (await res.json()) as Read;
  };

  describe.each([
    ['signed in', SIGNED_IN],
    ['signed out', SIGNED_OUT],
  ])('whose ids a snapshot shows, %s', (_how, people) => {
    it('shows the owner every id', async () => {
      const { item, owner, path } = await taken(people.owner);
      const seen = await read(item, path, owner);
      expect(authorsIn(JSON.parse(seen.text))).toEqual(authorsIn(await item.stored()));
      expect(Object.keys(authorsIn(JSON.parse(seen.text))).length).toBeGreaterThanOrEqual(
        COMMENTS.length,
      );
      expect(idsNamed(seen.text).sort()).toEqual([...everyId].sort());
      expect(seen.snapshot.author?.id).toBe(people.owner);
    });

    it('shows an Editor through a link their own ids alone, as the live item does', async () => {
      const { item, path } = await taken(people.owner);
      const editor: SendAs = { id: people.editor, level: 'edit' };
      const seen = await read(item, path, editor);
      const file: unknown = JSON.parse(seen.text);
      expect(authorsIn(file)).toEqual(authorsIn(await item.live(people.editor)));
      expect(idsNamed(seen.text)).toEqual(
        people.editor === SIGNED_IN.editor ? [people.editor, 'tok_bo'] : [people.editor],
      );
      // Nor whose id took it, here or in the list.
      expect(seen.snapshot.author?.id).toBe('');
      const list = await (await item.send('GET', '/snapshots', editor)).text();
      expect(idsNamed(list)).toEqual([]);
    });

    it('shows a Participant and a Viewer nothing', async () => {
      const { item, path } = await taken(people.owner);
      for (const as of [
        { id: people.participant, level: 'participate' },
        { id: people.viewer, level: 'view' },
        { id: null, level: 'view' },
      ] as const) {
        for (const at of [path, '/snapshots']) {
          const res = await item.send('GET', at, as);
          expect(res.status).toBe(404);
          expect(idsNamed(await res.text())).toEqual([]);
        }
      }
    });

    it("keeps every author through an Editor's read and their revert", async () => {
      const { item, owner, path } = await taken(people.owner);
      const before = authorsIn(await item.stored());
      const editor: SendAs = { id: people.editor, level: 'edit' };
      await read(item, path, editor);
      expect(authorsIn(JSON.parse((await read(item, path, owner)).text))).toEqual(before);
      await item.clear();
      expect(authorsIn(await item.stored())).toEqual({});
      expect((await item.send('POST', `${path}/revert`, editor)).status).toBe(200);
      expect(authorsIn(await item.stored())).toEqual(before);
    });
  });
}
