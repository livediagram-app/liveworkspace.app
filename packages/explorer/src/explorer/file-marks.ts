// What a file card and a Shared With Me row say of an item (one-explorer.md "The file card: a dog-ear sheet"): its quiet marks,
// each a glyph with its name, and the one line under its name. Pure: the card reads the pins store, the viewer and the
// clock, and hands them in.

import { isSharedSpace, spacesHere } from '@liveworkspace/ui/own-space';
import type { Item } from '@liveworkspace/index-client';
import { relativeSince } from '../time';
import { itemWord } from '../words';
import {
  isTrashExpired,
  TRASH_NEXT_CLEAN_UP,
  trashCountdown,
  trashDaysWords,
} from '@liveworkspace/api-schema/trash';

export type FileMarkKey = 'team' | 'shared' | 'public' | 'ai' | 'pinned' | 'view' | 'archived';
export type FileMark = { key: FileMarkKey; label: string };

type Marked = Pick<
  Item,
  'teamId' | 'sharedVia' | 'summary' | 'source' | 'access' | 'archivedAt' | 'trashedAt'
> & { hasLinks?: boolean };

/**
 * The item's marks, in their order: whether others are in its space (Team; then Public, which wins over Shared), Made by AI, Pinned to
 * Home, View only and Archived. Private has no mark: most files are. A deleted item wears none.
 */
export function fileMarks(
  item: Marked,
  pinned: boolean,
  // Whether anyone else is in its space.
  shared: boolean = isSharedSpace(spacesHere(), item.teamId),
): FileMark[] {
  if (item.trashedAt) return [];
  const out: FileMark[] = [];
  if (shared) out.push({ key: 'team', label: 'Team: everyone in its space can open it' });
  if (item.summary?.public === true)
    out.push({ key: 'public', label: 'Public: anyone can find it' });
  else if (item.sharedVia)
    out.push({ key: 'shared', label: 'Shared: you reach it through a link' });
  else if (item.hasLinks)
    out.push({ key: 'shared', label: 'Shared: anyone with its link can open it' });
  if (item.source === 'ai') out.push({ key: 'ai', label: 'Made by AI' });
  if (pinned) out.push({ key: 'pinned', label: 'Pinned to Home' });
  if (item.access === 'view')
    out.push({ key: 'view', label: 'View only: you can read it, not change it' });
  if (item.archivedAt) out.push({ key: 'archived', label: 'Archived' });
  return out;
}

/** Whether only the reader reaches it: nobody else in its space, no link either way, not public. Said on hover, never
 *  marked. */
export function onlyYou(
  item: Marked,
  shared: boolean = isSharedSpace(spacesHere(), item.teamId),
): boolean {
  return !shared && !item.sharedVia && !item.hasLinks && item.summary?.public !== true;
}

// A livedocuments document's leading page kind (`summary.pageKind`), as the card names it.
const PAGE_KIND_WORDS: Record<string, string> = {
  slide: 'Slide deck',
  article: 'Article',
  infographic: 'Infographic',
  flashcard: 'Flashcards',
};

/** What the item is, in a word or two: its app's kind ("Canvas"), or a document's leading page kind ("Slide deck"). */
export function kindWordOf(item: Pick<Item, 'app' | 'title' | 'summary'>): string {
  const page = item.app === 'livedocuments' ? item.summary?.pageKind : undefined;
  return (typeof page === 'string' && PAGE_KIND_WORDS[page]) || itemWord(item);
}

/** "Deletes in 12 days", "Deletes in 1 day", "Deletes today" in its last 24 hours, "Deletes in under 7 days" just after a
 *  delete, "Removed at the next clean-up": a deleted item's countdown to its own `purgeAt`, never more than is left. */
export function deletesIn(item: Pick<Item, 'trashedAt' | 'purgeAt'>, now: number): string {
  const trashedAt = item.trashedAt ?? now;
  if (isTrashExpired(trashedAt, now, item.purgeAt)) return TRASH_NEXT_CLEAN_UP;
  const { days, under } = trashCountdown(trashedAt, now, item.purgeAt);
  if (days === 0) return 'Deletes today';
  return `Deletes in ${under ? 'under ' : ''}${trashDaysWords(days)}`;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** Who is here, from a call's names: "Priya is here now", "Priya and Sam are here", "Priya, Sam and 2 more are here". */
export function hereWords(people: number, names: readonly string[]): string {
  const known = names.slice(0, Math.min(people, 2)).map(firstName);
  if (known.length === 0)
    return people === 1 ? '1 person is here now' : `${people} people are here`;
  if (people === 1) return `${known[0]} is here now`;
  const more = people - known.length;
  if (more > 0) return `${known.join(', ')} and ${more} more are here`;
  return `${known[0]} and ${known[1]} are here`;
}

/** Whether someone else changed it since the viewer last opened it (your own edits never count). */
export function changedSinceOpened(
  item: Pick<Item, 'lastOpenedAt' | 'updatedAt' | 'lastEdit'>,
  viewerId: string | null,
): boolean {
  const edit = item.lastEdit;
  if (!edit || item.lastOpenedAt === null || !viewerId) return false;
  if (edit.editor.id === viewerId) return false;
  return item.updatedAt > item.lastOpenedAt && edit.at > item.lastOpenedAt;
}

export type FileLine = {
  text: string;
  // Said strongly: who is here, or who changed it.
  strong: boolean;
  // Someone else changed it since you looked: the brand dot before its name.
  changed: boolean;
  // People are in it now: the live dot, and their faces on the preview.
  live: boolean;
  faces: readonly string[];
};

/**
 * The line under the name: the Trash's countdown; who is here now; who changed it since you looked; otherwise what it
 * is and when it changed, in sentence case ("Canvas · 10 days ago"). `editorName` names the last editor where the app
 * sent no name (the people store's).
 */
export function fileLine(
  item: Pick<
    Item,
    | 'app'
    | 'title'
    | 'summary'
    | 'updatedAt'
    | 'trashedAt'
    | 'purgeAt'
    | 'lastOpenedAt'
    | 'lastEdit'
    | 'call'
  >,
  now: number,
  viewerId: string | null,
  editorName?: string | null,
): FileLine {
  const quiet = { strong: false, changed: false, live: false, faces: [] };
  if (item.trashedAt) return { ...quiet, text: deletesIn(item, now) };
  const call = item.call;
  if (call && call.people > 0) {
    const faces = call.names.slice(0, Math.min(call.people, 3));
    return {
      text: hereWords(call.people, call.names),
      strong: true,
      changed: false,
      live: true,
      faces,
    };
  }
  if (changedSinceOpened(item, viewerId)) {
    const edit = item.lastEdit!;
    const who = edit.editor.name || editorName || 'Someone';
    return {
      ...quiet,
      text: `${firstName(who)} edited ${relativeSince(edit.at, now)}`,
      strong: true,
      changed: true,
    };
  }
  return { ...quiet, text: `${kindWordOf(item)} · ${relativeSince(item.updatedAt, now)}` };
}
