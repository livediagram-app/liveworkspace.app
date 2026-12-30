// What somebody had typed or moved and not saved when a kept diagram shut under them (docs/specs/027-repositories/
// github-diagrams.md "Unsaved when it locks"). It goes into History as a version of its own and **never into the
// diagram**: nothing here writes a tab, a tab's place or the deck, and the database it runs on refuses to (the room's
// own guard, keep-env.ts), so a locked diagram still matches its repository whatever is sent.
import {
  capElementActions,
  documentToEnvelopeText,
  isValidTab,
  migrateIncomingTab,
  type Element,
  type EnvelopeTab,
  type Tab,
} from '@livediagram/document';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import { takeSnapshot, type SnapshotAuthor } from '@liveworkspace/snapshots/server';
import { LATE_EDITS_EACH_MAX, LATE_EDITS_MAX, LATE_EDITS_MS } from '../../github/github-config';
import { MAX_DECK_LEN, MAX_TAB_BYTES, tabDataBytes } from '../../limits';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { lockTabWrite } from '../../whole-tab-lock';
import { readDocumentFile } from '../document-file';
import type { DocumentRoom } from '../document-room';
import { dropSnapshot, readHeld } from './keep-apply';
import { keptTab, sameContent, type KeptTab } from './keep-content';
import { KEPT_NAMES } from './keep-names';
import { mayEdit, type Keep } from './keep-state';

/** What an editor sends: each tab it had changed, whole, and the tabs in its order; the deck when that changed. */
export type LateEdits = {
  tabs: Tab[];
  order: { id: string; name: string; folder: string | null }[] | null;
  presentation?: string | null;
};

/** `history`: a version there holds them. `same`: they changed nothing. `open`: the diagram isn't shut to this person,
 *  so there is nothing to put anywhere. The rest is refused, and the editor offers a copy instead. */
export type LateKept = 'history' | 'same' | 'open' | 'late' | 'full' | 'invalid' | 'too_large';

const isText = (v: unknown): v is string => typeof v === 'string';

/** The request's body as edits, or null for one no editor sends. */
export function readLateEdits(body: Record<string, unknown>): LateEdits | null {
  const { tabs, order, presentation } = body;
  if (!Array.isArray(tabs)) return null;
  const read = tabs.map((t: unknown) => migrateIncomingTab(t) as Tab);
  if (!read.every(isValidTab) || new Set(read.map((t) => t.id)).size !== read.length) return null;
  if (presentation !== undefined && presentation !== null && !isText(presentation)) return null;
  let list: LateEdits['order'] = null;
  if (order !== undefined) {
    if (!Array.isArray(order)) return null;
    list = [];
    for (const row of order as unknown[]) {
      const { id, name, folder } = (row ?? {}) as Record<string, unknown>;
      if (!isText(id) || !isText(name)) return null;
      list.push({ id, name, folder: isText(folder) && folder.trim() ? folder : null });
    }
    if (new Set(list.map((r) => r.id)).size !== list.length) return null;
  }
  return { tabs: read, order: list, ...(presentation === undefined ? {} : { presentation }) };
}

/** Runs in the diagram's turn, so what it compares with is what stands. */
export async function keepLate(
  room: DocumentRoom,
  documentId: string,
  person: SnapshotAuthor,
  sent: LateEdits,
): Promise<LateKept> {
  const now = Date.now();
  const keep = room.keep.get();
  if (!keep || mayEdit(keep, person.id, now)) return 'open';
  if (keep.shutAt === undefined || now - keep.shutAt > LATE_EDITS_MS) return 'late';
  const thisLock = (keep.late ?? []).filter((v) => v.at >= keep.shutAt!);
  if (
    thisLock.length >= LATE_EDITS_MAX ||
    thisLock.filter((v) => v.by === person.id).length >= LATE_EDITS_EACH_MAX
  )
    return 'full';
  if (sent.tabs.some((t) => tabDataBytes(t) > MAX_TAB_BYTES)) return 'too_large';
  if ((sent.presentation?.length ?? 0) > MAX_DECK_LEN) return 'too_large';

  // The guarded database: a content write from here on would be refused.
  const env = room.requireEnv();
  const held = await readHeld(env, documentId);
  const stored = new Map(held.tabs.map((t) => [t.id, t]));
  const folders = new Map(held.content.tabs.map((t) => [t.id, t.folder ?? null]));
  const changed = new Map<string, Tab>();
  for (const tab of sent.tabs)
    changed.set(tab.id, await asSaved(env, documentId, tab, stored, person.id));

  const list =
    sent.order ??
    [...held.tabs, ...sent.tabs.filter((t) => !stored.has(t.id))].map((t) => ({
      id: t.id,
      name: changed.get(t.id)?.name ?? t.name,
      folder: folders.get(t.id) ?? null,
    }));
  const tabs = list.flatMap(({ id, name, folder }): { tab: Tab; folder: string | null }[] => {
    const tab = changed.get(id) ?? stored.get(id);
    if (!tab) return [];
    return [
      { tab: { ...tab, name: capStoredName(name, stored.get(id)?.name ?? null, 'tab') }, folder },
    ];
  });
  const presentation =
    sent.presentation === undefined ? held.content.presentation : sent.presentation;
  const content = {
    name: held.content.name,
    presentation,
    tabs: tabs.map(({ tab, folder }): KeptTab => keptTab(tab, folder)),
  };
  if (tabs.length === 0) return 'invalid';
  if (sameContent(held.content, content)) return 'same';

  const text = documentToEnvelopeText(
    { id: documentId, name: held.content.name, presentation },
    tabs.map(({ tab, folder }) => envelopeTab(tab, folder, held.colours)),
    now,
  );
  // Read as a restore would read it, so what is kept can be put back.
  if (!readDocumentFile(text, { keepIds: true }).ok) return 'invalid';
  const taken = await takeSnapshot(env.DOCUMENT_DB, {
    itemId: documentId,
    text,
    name: KEPT_NAMES.late,
    kind: 'manual',
    author: person,
    keep: null,
  });
  if (!taken.ok) return 'too_large';
  await note(room, documentId, { id: taken.snapshot.id, by: person.id, at: now });
  console.info('[github-diagrams] late', { documentId, tabs: sent.tabs.length });
  return 'history';
}

// The tab under the rules of a whole-tab save (routes/tab-put-route.ts): the ids this person was never shown put back,
// everyone else's votes and answers as they stand, and comments the diagram's own.
async function asSaved(
  env: ReturnType<DocumentRoom['requireEnv']>,
  documentId: string,
  sent: Tab,
  stored: ReadonlyMap<string, Tab>,
  personId: string,
): Promise<Tab> {
  const was = stored.get(sent.id) ?? null;
  const threads = new Map(was?.elements.map((el) => [el.id, threadOf(el)]));
  const elements = capElementActions(
    restoreHiddenPeople(sent, was).elements.map((el) => {
      const { commentThread: _sent, ...rest } = el as Element & { commentThread?: unknown };
      const thread = threads.get(el.id);
      return (thread === undefined ? rest : { ...rest, commentThread: thread }) as Element;
    }),
  );
  return lockTabWrite(env, documentId, sent.id, { ...sent, elements }, was, personId, 'save');
}

const threadOf = (el: Element): unknown => (el as { commentThread?: unknown }).commentThread;

function envelopeTab(
  tab: Tab,
  folder: string | null,
  colours: ReadonlyMap<string, string>,
): EnvelopeTab {
  const { folder: _folder, folderColor: _colour, ...rest } = tab as EnvelopeTab;
  const colour = folder ? colours.get(folder) : undefined;
  return {
    ...rest,
    ...(folder ? { folder } : {}),
    ...(colour ? { folderColor: colour } : {}),
  };
}

// Remembered on the Keep as it is now, and the oldest from an earlier lock let go past the count. Never one of this
// lock's: those are refused at the door instead.
async function note(
  room: DocumentRoom,
  documentId: string,
  version: NonNullable<Keep['late']>[number],
): Promise<void> {
  const keep = room.keep.get();
  // Let go of meanwhile: the version stays in History as any other does.
  if (!keep) return;
  const all = [...(keep.late ?? []), version];
  const gone = all.slice(0, Math.max(0, all.length - LATE_EDITS_MAX));
  room.keep.set({ ...keep, late: all.slice(gone.length) });
  for (const { id } of gone) await dropSnapshot(room, documentId, id);
}
