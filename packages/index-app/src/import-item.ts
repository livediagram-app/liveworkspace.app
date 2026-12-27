// The import door's work every app shares (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps"): read the file, make
// the index's item as its owner's personal item in the folder named, then write the content into the new item's
// Durable Object. The app supplies the reading (its envelope parser, fresh ids, its limits) and the writing.
//
// The index's item comes first, as an app's own create does: a new item the index refuses (a folder that is not
// the owner's) leaves nothing behind. A write that fails after it takes the item away again, so nobody finds an
// empty one, and the error goes on to the door (503): the mirror asks again on its next pass.
//
// An item asked for under an id of its own (`input.newId`: one attempt of a send, tried again after an answer that
// never came, send-to.md "Trying again") is made once. When the id is already there it is the earlier try's: content it
// never got is written now, content it has is left as the person has it. Such an item is never taken away on a failed
// write, since another try of the same attempt may be filling it: the next try fills it, or the empty clean-up does
// its work. Its tabs get ids that follow from the item's, so what is found there is known for the attempt's own.

import {
  IndexError,
  type App,
  type IndexClient,
  type ItemSource,
} from '@liveworkspace/index-client';
import type { ImportInput, ImportResult } from './internal';

export type ImportRead<T> =
  { ok: true; content: T } | { ok: false; failure: 'invalid_file' | 'too_large' };

export type ImportSteps<T> = {
  // The file's text as the app's content, or why not. Pure: nothing is written yet.
  // `newTabId` mints each tab's id, in order.
  read: (file: string, newTabId: () => string) => ImportRead<T>;
  // The item's name as the app stores it (its own cap), never empty.
  title: (name: string) => string;
  // The content into the new item's Durable Object, as `owner`'s.
  // Refused, `…_not_empty` in its message, when the object already holds content.
  write: (id: string, content: T, title: string) => Promise<unknown>;
  // The ids of the tabs the item's Durable Object holds now.
  tabIds: (id: string) => Promise<readonly string[]>;
};

const ATTEMPT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** An id the index minted for an attempt's item: a lower-case UUID. */
export const isAttemptId = (v: unknown): v is string => typeof v === 'string' && ATTEMPT_ID.test(v);

// The item's id with its last group counting the tabs: the same tabs get the same ids on every try.
const tabStem = (itemId: string): string => itemId.slice(0, 24);
function attemptTabIds(itemId: string): () => string {
  let n = 0;
  return () => `${tabStem(itemId)}${(n += 1).toString(16).padStart(12, '0')}`;
}

/** The id of the first tab an attempt's item is made with. */
export const attemptFirstTabId = (itemId: string): string => attemptTabIds(itemId)();

const isCode = (err: unknown, code: string) => err instanceof IndexError && err.code === code;

// The attempt's item, made now or by an earlier try: then the caller's own, of this app and not put away.
async function claimItem(
  client: IndexClient,
  item: Parameters<IndexClient['createItem']>[0] & { id: string },
  owner: string,
): Promise<void> {
  try {
    await client.createItem(item);
  } catch (err) {
    if (!isCode(err, 'item_exists')) throw err;
    const { item: held } = await client.getItem(item.id);
    if (held.ownerId !== owner || held.app !== item.app || held.trashedAt || held.archivedAt)
      throw err;
  }
}

async function importAttempt<T>(
  client: IndexClient,
  app: App,
  input: ImportInput & { newId: string },
  steps: ImportSteps<T>,
  content: T,
  source: ItemSource,
): Promise<ImportResult> {
  const id = input.newId;
  const title = steps.title(input.name);
  await claimItem(client, { id, app, title, folderId: input.folderId, source }, input.owner);
  try {
    await steps.write(id, content, title);
  } catch (err) {
    if (!String(err).includes('_not_empty')) {
      console.error('[internal] import write failed', { id, error: String(err) });
      throw err;
    }
    // It holds content: this attempt's, landed whole in one transaction, or what the person began in it themselves.
    const stem = tabStem(id);
    const ours = (await steps.tabIds(id)).some((tab) => tab.startsWith(stem));
    return ours ? { status: 'ok', id, resumed: true } : { status: 'moved_on' };
  }
  return { status: 'ok', id };
}

export async function importItemAs<T>(
  // The index as the owner, with the app's key (the index's delegated mode, no teams): null when this deployment
  // has no index.
  client: IndexClient | null,
  app: App,
  input: ImportInput,
  steps: ImportSteps<T>,
  newId: () => string = () => crypto.randomUUID(),
  // How the item came to be, as the index records it: a Drive file's `import`, a kit's `template`.
  source: Extract<ItemSource, 'import' | 'template'> = 'import',
): Promise<ImportResult> {
  const read = steps.read(
    input.file,
    input.newId ? attemptTabIds(input.newId) : () => crypto.randomUUID(),
  );
  if (!read.ok) return { status: read.failure };
  if (!client) throw new Error('index_unavailable');
  if (input.newId)
    return importAttempt(
      client,
      app,
      { ...input, newId: input.newId },
      steps,
      read.content,
      source,
    );
  const title = steps.title(input.name);
  const id = newId();
  await client.createItem({ id, app, title, folderId: input.folderId, source });
  try {
    await steps.write(id, read.content, title);
  } catch (err) {
    console.error('[internal] import write failed', { id, error: String(err) });
    await client.deleteItem(id, { permanent: true, reason: 'empty' }).catch((undo: unknown) => {
      console.warn('[internal] import undo failed', { id, error: String(undo) });
    });
    throw err;
  }
  return { status: 'ok', id };
}
