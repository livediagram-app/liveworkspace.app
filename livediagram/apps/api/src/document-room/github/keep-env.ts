// The databases a kept diagram's code runs on (docs/specs/027-repositories/blueprints/github-diagrams.md "The
// guard"). The room's own refuses a content write while the diagram is kept; the two here are the exceptions, each
// handed to a caller by name.
import { ItemDb } from '@liveworkspace/index-app';
import { closeAllReverted } from '@liveworkspace/index-app/room/sessions/sockets';
import { noteGeneration } from '@liveworkspace/snapshots/server';
import type { DocumentEnv } from '../../types';
import type { DocumentRoom } from '../document-room';
import { KeptInGithubError, writesContent } from './keep-guard';
import { mayEdit } from './keep-state';

function dbOver(room: DocumentRoom, guard?: (query: string) => void): ItemDb {
  const { storage } = room.state;
  return new ItemDb(storage.sql, {
    transaction: (fn) => storage.transactionSync(fn),
    ensureSchema: () => room.ensureSchema(),
    onWrite: () => room.noteWrite(),
    ...(guard ? { guard } : {}),
  });
}

/** Unguarded: for the comment routes, a sync, a closed account's name coming off, and the Explorer's rename. */
export const keepEnvOf = (room: DocumentRoom): DocumentEnv => ({
  ...room.requireEnv(),
  DOCUMENT_DB: dbOver(room).asD1(),
});

/** For one request of whoever holds the diagram, checked again at every statement: once their pull request starts
 *  being made, or an hour has gone by, nothing more of theirs lands. */
export const holderEnvOf = (room: DocumentRoom, personId: string): DocumentEnv => ({
  ...room.requireEnv(),
  DOCUMENT_DB: dbOver(room, (query) => {
    const keep = room.keep.get();
    if (keep && writesContent(query) && !mayEdit(keep, personId, Date.now()))
      throw new KeptInGithubError();
  }).asD1(),
});

/** The room's own guard. */
export function guardKept(room: DocumentRoom, query: string): void {
  if (room.keep.get() && writesContent(query)) throw new KeptInGithubError();
}

/** The content was replaced: the room's own handle on the store is told, since the replace may have run on one of the
 *  others here, and every open editor loads it again. */
export function reverted(room: DocumentRoom, generation: number): void {
  if (room.documentId) noteGeneration(room.db.asD1(), room.documentId, generation);
  closeAllReverted(room, room.ledger);
}
