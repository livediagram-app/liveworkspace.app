// The people kept in this browser alone (livemanage/docs/specs/007-editor/offline.md). Each record holds one person's file, and
// the rules asked of it are the server's own (@livemanage/person-file).
import { actionsOf, sourceWord, type PersonFile, type PersonRecord } from '@livemanage/people';
import {
  keptPerson,
  MemoryPerson,
  personRequest,
  type Answer,
  type Ask,
  type KeptPerson,
} from '@livemanage/person-file';
import {
  inboxSnapshotKeeper,
  readThisBrowser,
  thisBrowserPublisher,
} from '@liveworkspace/explorer/this-browser';
import type { InboxLocalRows } from '@liveworkspace/explorer';
import type { InboxAction } from '@liveworkspace/index-client';
import type { OfflineStore } from '@liveworkspace/sites';
import {
  indexedDbBackend,
  OfflineStoreUnavailableError,
  type OfflineBackend,
} from '@liveworkspace/workbench/lib/offline/offline-backend';
import { noteMoved } from '@liveworkspace/workbench/lib/offline/item-moves';
import { createOfflineIds } from '@liveworkspace/workbench/lib/offline/offline-ids';
import { reportApiWarning } from '../api/error-report';

/** `openedAt`: when they were last opened here, for the Explorer's order. */
export type KeptRecord = {
  id: string;
  name: string;
  folderId: string | null;
  createdAt: number;
  savedAt: number;
  openedAt: number | null;
  person: KeptPerson;
};

/** Who writes in a file kept here while signed out. */
export const NO_ACCOUNT = 'offline';

/** livemanage's row of the sites registry (`APP_ITEMS.livemanage.offlineStore`; kept.test.ts holds them equal), which the
 *  Explorer deletes from in place. Named here so a page that only opens the store doesn't load every app's row. */
export const OFFLINE_STORE: OfflineStore = { db: 'livemanage-offline', store: 'persons' };

let backend: OfflineBackend<KeptRecord> = indexedDbBackend(OFFLINE_STORE);

const list = thisBrowserPublisher<KeptRecord & { opens: number | null }>(
  'livemanage',
  (opens) => (typeof opens === 'number' ? opens : null),
  () => inboxSnapshot.schedule(),
);
// The shared list leaves out a file untouched since it was made, as blank. Someone with a name never is, so each counts as
// changed from the start.
const listed = (rec: KeptRecord) => ({
  ...rec,
  savedAt: Math.max(rec.savedAt, rec.createdAt + 1),
  opens: rec.openedAt,
});

const ids = createOfflineIds<KeptRecord>({
  channel: OFFLINE_STORE.db,
  allRecords: () => backend.all(),
  holds: (id) => backend.has(id),
  publish: (records) => list.publish(records.map(listed)),
  isStoreUnavailable: (err) => err instanceof OfflineStoreUnavailableError,
  warn: reportApiWarning,
});

/** Whether `id` is kept in this browser, so nothing asks the server for them. */
export const isKeptHere = ids.isOfflineId;
/** Told of each person who joins or leaves this browser, in this tab or another. */
export const onKept = ids.subscribeOfflineIds;

export const listKept = (): Promise<KeptRecord[]> => backend.all();
export const readKept = (id: string): Promise<KeptRecord | undefined> => backend.get(id);

async function putKept(rec: KeptRecord): Promise<void> {
  await backend.put(rec);
  ids.rememberOfflineId(rec.id);
  list.note(rec.id, listed(rec));
}

export async function removeKept(id: string): Promise<void> {
  await backend.delete(id);
  ids.forgetOfflineId(id);
  list.note(id, 'delete');
}

/** The same, unless they changed since `savedAt`, read and done at once. Answers whether they went. */
export async function removeUnchanged(id: string, savedAt: number): Promise<boolean> {
  let changed = false;
  await backend.update(id, (rec) => {
    changed = rec !== undefined && rec.savedAt !== savedAt;
    return rec && !changed ? 'delete' : undefined;
  });
  if (changed) return false;
  noteMoved(id, 'server');
  ids.forgetOfflineId(id);
  list.note(id, 'delete');
  return true;
}

/** Someone new kept here, from a file. */
export async function keepFile(
  file: PersonFile,
  { id, ownerId, folderId = null }: { id: string; ownerId: string; folderId?: string | null },
  now = Date.now(),
): Promise<void> {
  await putKept({
    id,
    name: file.name,
    folderId,
    createdAt: now,
    savedAt: now,
    openedAt: now,
    person: keptPerson({ id, ownerId }, file, now),
  });
}

/** Asks one kept person's file what the server would be asked, and saves what it changed. */
export async function askKept(
  id: string,
  ask: Ask,
  who: { id: string; name: string },
  now = Date.now(),
): Promise<Answer> {
  let answer: Answer = { status: 404, body: { error: 'not_found' } };
  let after: KeptRecord | null = null;
  await backend.update(id, (rec) => {
    if (!rec) return undefined;
    const store = new MemoryPerson(rec.person);
    answer = personRequest(
      store,
      ask,
      { id: who.id, name: who.name, agent: null, level: 'owner' },
      {
        now,
        // Paid limits are an account's; nothing kept here is counted against one.
        limits: { reviews: null, ownScale: true },
        newId: () => crypto.randomUUID(),
        keeper: null,
      },
    );
    if (answer.status >= 300) return undefined;
    const { name, savedAt } = store.kept.head;
    const reading = ask.method === 'GET';
    after = {
      ...rec,
      name,
      savedAt: reading ? rec.savedAt : savedAt,
      openedAt: reading ? now : rec.openedAt,
      person: store.kept,
    };
    return after;
  });
  if (after) list.note(id, listed(after));
  return answer;
}

const wordOf = (records: readonly { id: string; record: PersonRecord }[], id: string) =>
  sourceWord(records.find((row) => row.id === id)?.record.kind);

/** The Inbox's rows for actions assigned to whoever is signed in, on people kept here. */
export async function inboxRows(account: string): Promise<InboxLocalRows> {
  // As the server decides it: none where they stay in the file, nor for one that is a card on a board.
  const kept = (await listKept()).filter((rec) => rec.person.head.details.actionsTo !== 'file');
  const actions: InboxAction[] = kept.flatMap((rec) =>
    actionsOf(rec.person.records)
      .filter(
        ({ action }) => action.assignee === account && action.doneOn === null && !action.sentTo,
      )
      .map(({ recordId, action }) => ({
        app: 'livemanage' as const,
        itemId: rec.id,
        itemTitle: rec.name,
        itemTeamId: null,
        teamId: null,
        tabId: recordId,
        tabName: wordOf(rec.person.records, recordId),
        elementId: recordId,
        elementLabel: wordOf(rec.person.records, recordId),
        actionId: action.id,
        name: action.text,
        description: '',
        assigneeId: account,
        assigneeName: null,
        assignerId: account,
        assignerName: null,
        status: 'open' as const,
        createdAt: rec.savedAt,
        updatedAt: rec.savedAt,
        card: null,
      })),
  );
  return { actions, threads: [] };
}

export const inboxSnapshot = inboxSnapshotKeeper({
  app: 'livemanage',
  hasItems: () => readThisBrowser('livemanage').length > 0,
  compute: async (account) =>
    account ? { ownerIds: [account], rows: await inboxRows(account) } : null,
});

/** Tests only. */
export function setKeptBackend(next: OfflineBackend<KeptRecord>): void {
  backend = next;
  ids.resetOfflineIds();
}
