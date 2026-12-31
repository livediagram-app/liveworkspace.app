// A document's Community post as the document keeps it (liveworkspace/docs/specs/007-community/community.md "What
// lives where", "Keeping in step"): the share code of its link (an index share link, view, never expiring), the
// post's id at the service, what the link's doors show of it, and the listing state last sent. At most one row, in
// the document's own SQLite (its room's `community_post`, COMMUNITY_POST_TABLE). Every app's document room keeps it
// the same way; the posts themselves, their likes, copies and reports are the service's.
//
// Where the post's document stands is the index's (its Trash, its team, its share password): the document asks it with
// the app's key (checkCommunityPost), as the service's sweep does, from its own alarm, every COMMUNITY_CHECK_MS while it
// has a post, and sends the service what changed. Whose document it is counts for nothing: the post is its space's, in
// the name of the person who published it (`author_id`). The same check hears whether the service hid the post after reports, or
// no longer holds it (the document went away, or the service's sweep removed it): then the post is withdrawn, its
// link removed at the index, and its row goes once the link has.

import { itemSpaceId, myWorkId } from '@liveworkspace/api-schema/my-work';
import type {
  CommunityStanding,
  CommunityStateAnswer,
  CommunityStateAsk,
} from '@liveworkspace/index-client';
import {
  COMMUNITY_ANONYMOUS_AUTHOR,
  COMMUNITY_UNKNOWN_AUTHOR,
  type CommunityAuthor,
} from '../authors';
import type { CommunityAppSync, CommunityDocumentState } from '../service';
import {
  communityEnabled,
  communityServiceConfigured,
  type CommunityAppClient,
  type CommunityAppEnv,
} from './client';

// How often a document with a post asks the index where it stands, and the service whether it hid the post. A change
// at the index (the document to the Trash, into a team, behind a password) reaches the listing within this.
export const COMMUNITY_CHECK_MS = 10 * 60_000;

// The room's table, for its schema. An app adds its own triggers on it (its summary outbox).
export const COMMUNITY_POST_TABLE = `CREATE TABLE IF NOT EXISTS community_post (
  share_code TEXT    PRIMARY KEY,
  author_id  TEXT    NOT NULL,
  post_id    TEXT    NOT NULL,
  title      TEXT    NOT NULL,
  anonymous  INTEGER NOT NULL DEFAULT 1,
  hidden_at  INTEGER NULL,
  sent_state TEXT    NULL,
  checked_at INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;`;

// Listed in the Community, as the document's summary reads it: a post not hidden after reports, whose document the
// listing last heard was public (nothing heard yet, just after publishing, counts).
export const COMMUNITY_LISTED_QUERY = `SELECT 1 AS listed FROM community_post
        WHERE hidden_at IS NULL AND (sent_state IS NULL OR sent_state IN ('listed', 'public')) LIMIT 1`;

// The document's own SQLite behind the D1 surface, as much of it as the post needs.
export type CommunityPostStatement = {
  bind(...values: unknown[]): CommunityPostStatement;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<unknown>;
};
export type CommunityPostDb = {
  prepare(sql: string): CommunityPostStatement;
  batch(statements: CommunityPostStatement[]): Promise<unknown>;
};

// What the post reads of the document itself: whose it is and its team. Null once it is gone.
export type CommunityDocumentMeta = { ownerId: string; teamId: string | null };

// The index as somebody in the document's space: where they and it stand, its share links, and making and removing the
// community link.
export type CommunityIndex = {
  communityStanding(id: string): Promise<CommunityStanding>;
  listShareLinks(id: string): Promise<{
    links: { code: string }[];
    passwordSet: boolean;
    signIn?: { requireAccount: boolean };
  }>;
  createShareLink(
    id: string,
    input: { level: 'view'; expiry: 'never'; public: true },
  ): Promise<{ link: { code: string } }>;
  revokeShareLink(code: string, options?: { byApp?: boolean }): Promise<unknown>;
};

/** The index as the app acting for `personId` in the team `teamId` (null: their own work); null when there is none. */
export type CommunityIndexAs = (personId: string, teamId: string | null) => CommunityIndex | null;

export type CommunityPost = {
  shareCode: string;
  authorId: string;
  postId: string;
  title: string;
  anonymous: boolean;
  hiddenAt: number | null;
  // What the listing last heard. `listed`: public by the spaces' rule, which a post in a shared space opens by; `public`,
  // by the rule before it, opens one in its publisher's own work alone (community.md "Posts closed before this rule").
  // `withdrawn`: the service no longer holds the post, and the community link is still to be removed at the index. A
  // withdrawn row opens nothing.
  sentState: CommunityDocumentState | 'listed' | 'gone' | 'withdrawn' | null;
  checkedAt: number;
};

type CommunityPostRow = {
  share_code: string;
  author_id: string;
  post_id: string;
  title: string;
  anonymous: number;
  hidden_at: number | null;
  sent_state: string | null;
  checked_at: number;
};

function postOf(row: CommunityPostRow | null): CommunityPost | null {
  if (!row) return null;
  return {
    shareCode: row.share_code,
    authorId: row.author_id,
    postId: row.post_id,
    title: row.title,
    anonymous: row.anonymous === 1,
    hiddenAt: row.hidden_at,
    sentState: (row.sent_state as CommunityPost['sentState']) ?? null,
    checkedAt: row.checked_at,
  };
}

export async function readCommunityPost(db: CommunityPostDb): Promise<CommunityPost | null> {
  const row = await db
    .prepare(
      'SELECT share_code, author_id, post_id, title, anonymous, hidden_at, sent_state, checked_at FROM community_post LIMIT 1',
    )
    .first<CommunityPostRow>();
  return postOf(row ?? null);
}

// The post's state as its space's own read of the document carries it (`communityState`), so the editor's header badge
// reads Public after a reload, not only right after publishing: 'listed' while it is in the Community, 'hidden' once
// reports hid it, null with no post or one that is closed (a password, an organisation that turned publishing off).
export async function spaceCommunityState(
  db: CommunityPostDb,
): Promise<'listed' | 'hidden' | null> {
  const post = await readCommunityPost(db);
  if (!post || post.sentState === 'withdrawn') return null;
  if (post.hiddenAt !== null) return 'hidden';
  return post.sentState === 'closed' || post.sentState === 'away' ? null : 'listed';
}

// The share code that opens the document as its Community post right now, or null: the Community switched on, a post
// not hidden after reports, and, in a team or anybody's work but its publisher's own, one the listing last heard was
// listed by the spaces' rule. The index refuses the link itself for a document in the Trash, behind a password or in a
// team whose organisation has publishing off, so a grant through it never reaches here then.
export function openCommunityCode(
  env: Pick<CommunityAppEnv, 'COMMUNITY_ENABLED'>,
  post: CommunityPost | null,
  meta: CommunityDocumentMeta | null,
): string | null {
  if (!post || !meta || !communityEnabled(env)) return null;
  if (post.hiddenAt !== null || post.sentState === 'withdrawn') return null;
  // Their own space by either name (own-space.md): a file whose space takes its id closes no post.
  const publishersOwn =
    meta.ownerId === post.authorId && itemSpaceId(meta) === myWorkId(post.authorId);
  if (!publishersOwn && post.sentState !== 'listed') return null;
  return post.shareCode;
}

// Who a post shows on its link's doors: "Anonymous" when its publisher chose it, else their display identity as the app
// knows it (`participant`: their name and colour, or null when it knows none).
export async function communityPostAuthor(
  post: CommunityPost,
  participant: (personId: string) => Promise<{ name: string; color: string } | null>,
): Promise<CommunityAuthor> {
  if (post.anonymous) return COMMUNITY_ANONYMOUS_AUTHOR;
  const p = await participant(post.authorId);
  if (!p) return COMMUNITY_UNKNOWN_AUTHOR;
  return { name: p.name, color: p.color, picture: null };
}

// After the service took a first publish: the post, replacing any before it.
export async function saveCommunityPost(
  db: CommunityPostDb,
  post: Pick<CommunityPost, 'shareCode' | 'authorId' | 'postId' | 'title' | 'anonymous'>,
  now: number,
): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM community_post'),
    db
      .prepare(
        `INSERT INTO community_post (share_code, author_id, post_id, title, anonymous, sent_state, checked_at)
       VALUES (?, ?, ?, ?, ?, 'listed', ?)`,
      )
      .bind(post.shareCode, post.authorId, post.postId, post.title, post.anonymous ? 1 : 0, now),
  ]);
}

// After an Edit Listing, or publishing again a post closed since before the spaces' rule: what the link's doors show of
// the post, listed.
export async function updateCommunityPost(
  db: CommunityPostDb,
  post: { title: string; anonymous: boolean; hiddenAt?: number | null },
): Promise<void> {
  await db
    .prepare(
      `UPDATE community_post SET title = ?, anonymous = ?, hidden_at = COALESCE(hidden_at, ?),
         sent_state = 'listed'`,
    )
    .bind(post.title, post.anonymous ? 1 : 0, post.hiddenAt ?? null)
    .run();
}

// The post `shareCode` opens leaves the document (its index share link is removed by the caller). Never one published
// in its place meanwhile.
async function deleteCommunityPost(db: CommunityPostDb, shareCode: string): Promise<void> {
  await db.prepare('DELETE FROM community_post WHERE share_code = ?').bind(shareCode).run();
}

// When the document next asks where its post stands, or null for a document with no post.
export function communityCheckDueAt(post: Pick<CommunityPost, 'checkedAt'> | null): number | null {
  return post ? post.checkedAt + COMMUNITY_CHECK_MS : null;
}

export type CommunityCheck = {
  env: CommunityAppEnv;
  db: CommunityPostDb;
  service: CommunityAppClient;
  documentId: string;
  meta: CommunityDocumentMeta | null;
  // Where posts' documents stand, asked of the index with the app's key (its app client's `communityStates`); null
  // when there is no index.
  states: ((asks: CommunityStateAsk[]) => Promise<CommunityStateAnswer[]>) | null;
  indexAs: CommunityIndexAs;
  now: number;
};

// The index for taking away what a post left behind: as its publisher in the document's team, whether or not they are
// still in it (the app answers for them), else as whoever's work it is in.
const removerOf = (check: CommunityCheck, post: CommunityPost): CommunityIndex | null => {
  const { meta } = check;
  if (!meta) return null;
  return check.indexAs(meta.teamId === null ? meta.ownerId : post.authorId, meta.teamId);
};

// What the listing hears of an answer: `listed` by the spaces' rule, unless the document's organisation has publishing
// off, when the service holds the post back by itself; the state as it is from an index older than the rule.
const heardOf = (answer: CommunityStateAnswer): CommunityPost['sentState'] => {
  if (!answer.spaces || answer.state !== 'public') return answer.state;
  return answer.off ? 'closed' : 'listed';
};

// Ask the index where the post's document stands and the service whether it hid the post; send the service what
// changed. Answers the post as it now is (null once it is gone). Throws when either cannot be reached, or can't say (a
// team accounts can't speak for): the alarm tries again on its next check, and nothing changes meanwhile.
export async function checkCommunityPost(check: CommunityCheck): Promise<CommunityPost | null> {
  const { env, db, service, documentId, meta, now } = check;
  const post = await readCommunityPost(db);
  if (!post) return null;
  // Nothing to ask without the service, but the check still counts as made: the room's next one is due a full
  // COMMUNITY_CHECK_MS on, never at the stale `checkedAt`, which would put its alarm in the past on every ring.
  if (!communityServiceConfigured(env)) return { ...post, checkedAt: now };
  const send = async (sync: CommunityAppSync, state: string): Promise<void> => {
    const res = await service.sync(env, sync);
    if (!res.ok) throw new Error(`community sync answered ${res.status}`);
    console.info('[community] state sent', { state });
  };
  // The document is not here any more.
  if (!meta) {
    await send({ documents: [], gone: [documentId], spaces: true }, 'gone');
    await deleteCommunityPost(db, post.shareCode);
    return null;
  }
  const withdraw = (what: CommunityPost) =>
    withdrawCommunityPost(db, removerOf(check, what), what, now, { byApp: true });
  // Withdrawn already: only its link is left to remove.
  if (post.sentState === 'withdrawn') return withdraw(post);
  // The service first: whether the spaces' rule holds for the post is its to say. It no longer holds it: away (the Trash)
  // removed it, its publisher did from My Shares or closed their account, or the sweep did. Restoring the document must
  // not reopen it through its old link.
  let { post: held } = await service.readPost(env, documentId, post.authorId);
  const unchanged = async () => {
    const current = await readCommunityPost(db);
    return current?.postId === post.postId && current.sentState === post.sentState;
  };
  if (!held) return (await unchanged()) ? withdraw(post) : readCommunityPost(db);
  if (!check.states) throw new Error('no index');
  const [answer] = await check.states([
    {
      id: documentId,
      code: post.shareCode,
      owner: post.authorId,
      ...(held.spaces ? { spaces: true } : {}),
    },
  ]);
  if (!answer) throw new Error('the index can not say where the document stands');
  // Removed, or published again, while they were asked: the answer is about a post that is no longer the document's.
  if (!(await unchanged())) return readCommunityPost(db);
  const { state } = answer;
  const heard = heardOf(answer);
  const byRule = answer.spaces ? { spaces: true as const } : {};
  if (state === 'gone') {
    // The document is still here (an index older than the spaces' rule says this of a closed account's), so it may still
    // have the link: the post is withdrawn, and its row goes only once the link has.
    await send({ documents: [], gone: [documentId], ...byRule }, state);
    return withdraw(post);
  }
  if (heard !== post.sentState) {
    const organisation = answer.spaces ? { organisation: answer.organisation ?? null } : {};
    await send(
      { documents: [{ document: documentId, state, ...byRule, ...organisation }], gone: [] },
      state,
    );
    if (state === 'away') {
      ({ post: held } = await service.readPost(env, documentId, post.authorId));
      if (!held) return withdraw(post);
    }
  }
  const hiddenAt = post.hiddenAt ?? (held.state === 'hidden' ? now : null);
  await db
    .prepare(
      'UPDATE community_post SET sent_state = ?, hidden_at = ?, checked_at = ? WHERE share_code = ?',
    )
    .bind(heard, hiddenAt, now, post.shareCode)
    .run();
  return { ...post, sentState: heard, hiddenAt, checkedAt: now };
}

// A post the service no longer holds is withdrawn: its row says so at once (so it opens nothing), its community link is
// removed at the index, and the row goes once the index has let the link go (or answers 404: it is already gone). Until
// then it stays withdrawn, and the next check tries the link again: without the row the link would open the document
// as a plain view link. Answers the post as it now is (null once it is gone).
export async function withdrawCommunityPost(
  db: CommunityPostDb,
  index: CommunityIndex | null,
  post: CommunityPost,
  now: number,
  // The app does it by itself, for nobody: the audit log then names no one.
  options: { byApp?: boolean } = {},
): Promise<CommunityPost | null> {
  await db
    .prepare(
      "UPDATE community_post SET sent_state = 'withdrawn', checked_at = ? WHERE share_code = ?",
    )
    .bind(now, post.shareCode)
    .run();
  const kept: CommunityPost = { ...post, sentState: 'withdrawn', checkedAt: now };
  if (!index) return kept;
  try {
    await index.revokeShareLink(post.shareCode, options);
  } catch (err) {
    const status = (err as { status?: unknown } | null)?.status;
    if (!(err instanceof Error && err.name === 'IndexError' && status === 404)) {
      console.warn('[community] link not removed yet', { error: String(err) });
      return kept;
    }
  }
  await deleteCommunityPost(db, post.shareCode);
  console.info('[community] withdrawn');
  return null;
}

// A document going for good takes its post with it: the service hears it is gone. Best effort: a send that fails is
// caught by the service's sweep (community.md "The sweep"), which finds the document gone at the index.
export async function leaveCommunity(
  env: CommunityAppEnv,
  db: CommunityPostDb,
  service: CommunityAppClient,
  documentId: string,
): Promise<void> {
  if (!communityServiceConfigured(env)) return;
  try {
    if (!(await readCommunityPost(db))) return;
    await service.sync(env, { documents: [], gone: [documentId], spaces: true });
  } catch (error) {
    console.warn('[community] gone not sent', { error: String(error) });
  }
}
