// Putting a version into a kept diagram (docs/specs/027-repositories/github-diagrams.md "No lost work"): compared
// first, so content that already matches is not written; then the version on screen goes into History; then the tabs
// are replaced as a revert replaces them, and every open editor reloads onto them.
import { cutText, migrateStoredTab, type Tab } from '@livediagram/document';
import { silently } from '@liveworkspace/automations/room';
import {
  advanceGeneration,
  deleteSnapshot,
  SNAPSHOT_NAME_MAX,
  takeSnapshot,
  type SnapshotAuthor,
} from '@liveworkspace/snapshots/server';
import { snapshotTextOf } from '@liveworkspace/index-app/room/storage/snapshots';
import { replaceTabs } from '../../db/tabs';
import type { DocumentEnv } from '../../types';
import { readContentTabRows, readDocumentHead, setDocumentPresentation } from '../document-content';
import { exportDocumentFile } from '../document-file';
import type { DocumentRoom } from '../document-room';
import {
  keptTab,
  sameContent,
  withHeldParts,
  type KeptContent,
  type TabRowFields,
} from './keep-content';
import { keepEnvOf } from './keep-env';

export type HeldContent = {
  content: KeptContent;
  // The tabs as stored, with their comments and people.
  tabs: Tab[];
  rows: Map<string, TabRowFields>;
  colours: Map<string, string>;
};

/** What the diagram holds now. */
export async function readHeld(env: DocumentEnv, documentId: string): Promise<HeldContent> {
  const [rows, head, revs] = await Promise.all([
    readContentTabRows(env, documentId, null),
    readDocumentHead(env, documentId),
    env.DOCUMENT_DB.prepare('SELECT id, rev, updated_at FROM tabs').all<{
      id: string;
      rev: number;
      updated_at: number;
    }>(),
  ]);
  const colours = new Map<string, string>();
  const tabs = rows.map((row) => {
    if (row.folder && row.folder_color) colours.set(row.folder, row.folder_color);
    const body = migrateStoredTab(JSON.parse(row.data) as Omit<Tab, 'id' | 'name'>);
    return { ...body, id: row.id, name: row.name };
  });
  return {
    content: {
      name: head.meta?.name ?? '',
      presentation: head.presentation,
      tabs: tabs.map((tab, i) => keptTab(tab, rows[i]!.folder)),
    },
    tabs,
    rows: new Map(revs.results.map((r) => [r.id, { rev: r.rev, updatedAt: r.updated_at }])),
    colours,
  };
}

export type PutResult =
  { ok: true; changed: false } | { ok: true; changed: true; snapshot: string } | { ok: false };

/** `want` made the diagram's content, the version it replaces kept in History as `named`. Not ok: that version is
 *  too large to keep, so nothing was replaced. */
export async function putContent(
  room: DocumentRoom,
  documentId: string,
  want: KeptContent,
  named: string,
  // Whose version it replaces, where that is known.
  author: SnapshotAuthor | null = null,
): Promise<PutResult> {
  const env = keepEnvOf(room);
  const held = await readHeld(env, documentId);
  if (sameContent(held.content, want)) return { ok: true, changed: false };
  const text = snapshotTextOf(await exportDocumentFile(env, documentId, null, { keepLinks: true }));
  if (text === null) return { ok: false };
  const taken = await takeSnapshot(env.DOCUMENT_DB, {
    itemId: documentId,
    text,
    name: cutText(named, SNAPSHOT_NAME_MAX),
    // Nobody reverted anything: its name says why it is there.
    kind: 'manual',
    author,
    // Never pushes out a snapshot a person took; the caller bounds the ones made here.
    keep: null,
  });
  if (!taken.ok) return { ok: false };
  const tabs = withHeldParts(want.tabs, held.tabs).map(({ folder, ...tab }) => ({
    tab: tab as Tab,
    folder: folder ?? null,
    folderColor: folder ? (held.colours.get(folder) ?? null) : null,
    connection: undefined,
  }));
  await silently(env, async () => {
    await replaceTabs(env, documentId, tabs);
    await setDocumentPresentation(env, documentId, want.presentation);
  });
  const generation = await advanceGeneration(env.DOCUMENT_DB, documentId);
  env.SNAPSHOT_REVERTED?.(generation);
  return { ok: true, changed: true, snapshot: taken.snapshot.id };
}

/** Somebody as History names them, without the colour their profile has. */
export const historyAuthor = (person: { id: string; name: string }): SnapshotAuthor => ({
  id: person.id,
  name: person.name,
  color: '',
});

/** What a change made in the repository is said to be by: never a GitHub username. */
export const BY_GITHUB: SnapshotAuthor = { id: '', name: 'GitHub', color: '' };

export const dropSnapshot = (room: DocumentRoom, documentId: string, id: string) =>
  deleteSnapshot(room.db.asD1(), documentId, id);
