// What a space's Dashboard works out from its reads (liveworkspace/docs/specs/004-index/one-explorer.md "A space's
// Dashboard"), with no React: the most used pictures, the storage split by format, the people and what each is doing,
// the words for a count, a time and an event. Each runs once per change of its inputs, never per render.

import type {
  ItemEditor,
  SpaceActivityType,
  SpaceDashCount,
  SpaceDashFiles,
} from '@liveworkspace/index-client';
import { isTrashExpired, trashPurgeDueAt } from '@liveworkspace/api-schema/trash';
import { agentForPerson } from '@liveworkspace/ui/agent-for-person';
import { dateFormat, TIME } from '@liveworkspace/ui/date-format';
import type { TeamMember, TeamRole } from '../../data/teams';
import type { GalleryImage, GalleryUsage } from '../../library/types';
import { keptForLabel } from '../trash-days';

/** How many pictures Most Used Images shows, three to a row. */
export const TOP_IMAGES_MAX = 6;
/** How many people the People widget lists before "+N more". */
export const PEOPLE_MAX_SHOWN = 8;
/** Within this long of their newest change, a person is "editing" it now. */
export const EDITING_NOW_MS = 5 * 60_000;

/** "214", "999+": a count as its card says it, in the reader's locale. */
export function countWords({ count, more }: SpaceDashCount): string {
  return `${count.toLocaleString()}${more ? '+' : ''}`;
}

/** "3.2 GB", "640 KB", "12 B": bytes as storage is written, one decimal under ten. Decimal units, as the tiers and the
 *  Assets and Usage meters write them (@liveworkspace/subscription formatBytes), so Free's limit reads 500 MB here too. */
export function bytesWords(n: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const;
  let value = Math.max(0, n);
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  if (unit === 0) return `${Math.round(value)} B`;
  const shown = value < 10 ? Math.round(value * 10) / 10 : Math.round(value);
  return `${shown.toLocaleString()} ${units[unit]}`;
}

export type TopImage = { image: GalleryImage; uses: number };

/** The pictures placed by the most items, the most first (then the newest), and how many items place any. Pictures
 *  nothing places are left out: "most used" means used. */
export function topImages(
  images: readonly GalleryImage[],
  usage: GalleryUsage,
  max = TOP_IMAGES_MAX,
): { top: TopImage[]; items: number } {
  const placing = new Set<string>();
  const ranked: TopImage[] = [];
  for (const image of images) {
    const uses = usage.uses[image.id] ?? [];
    for (const use of uses) placing.add(use.id);
    if (uses.length > 0) ranked.push({ image, uses: uses.length });
  }
  ranked.sort((a, b) => b.uses - a.uses || (b.image.createdAt ?? 0) - (a.image.createdAt ?? 0));
  return { top: ranked.slice(0, max), items: placing.size };
}

/** What the storage bar names, in its order: each format of picture, the rest as Other, then the space's own files. */
export const STORAGE_FORMATS = ['PNG', 'JPEG', 'SVG', 'GIF', 'WebP', 'Other', 'Files'] as const;
export type StorageFormat = (typeof STORAGE_FORMATS)[number];

function formatOf(image: GalleryImage): StorageFormat {
  const type = (image.contentType ?? '').toLowerCase();
  const name = (image.name ?? '').toLowerCase();
  const is = (mime: string, ...exts: string[]) =>
    type === mime || exts.some((ext) => name.endsWith(`.${ext}`));
  if (is('image/png', 'png')) return 'PNG';
  if (is('image/jpeg', 'jpg', 'jpeg')) return 'JPEG';
  if (is('image/svg+xml', 'svg')) return 'SVG';
  if (is('image/gif', 'gif')) return 'GIF';
  if (is('image/webp', 'webp')) return 'WebP';
  return 'Other';
}

export type StorageSplit = {
  total: number;
  count: number;
  /** Each format that holds any bytes, in STORAGE_FORMATS' order. */
  parts: { format: StorageFormat; bytes: number }[];
};

/** The space's bytes, all told and by format: its pictures', then the files it keeps (none known from an older index). */
export function storageSplit(
  images: readonly GalleryImage[],
  files: SpaceDashFiles = { count: 0, bytes: 0 },
): StorageSplit {
  const by = new Map<StorageFormat, number>();
  let total = 0;
  for (const image of images) {
    const bytes = Math.max(0, image.byteSize || 0);
    total += bytes;
    const format = formatOf(image);
    by.set(format, (by.get(format) ?? 0) + bytes);
  }
  if (files.bytes > 0) by.set('Files', files.bytes);
  return {
    total: total + files.bytes,
    count: images.length + files.count,
    parts: STORAGE_FORMATS.flatMap((format) => {
      const bytes = by.get(format) ?? 0;
      return bytes > 0 ? [{ format, bytes }] : [];
    }),
  };
}

/** Something a person did that the read holds: when, and to which item (its title). */
export type Doing = { at: number; editorId: string | null; title: string };

export type PersonRow = {
  member: TeamMember;
  /** Their newest doing the read holds, if any. */
  last: Doing | null;
  editing: boolean;
};

/** The team's joined members, those editing now first, then the most recently active, then by name. Their doings come
 *  from Recently Changed and Activity (who made each edit and event), matched by account id. */
export function peopleRows(
  members: readonly TeamMember[],
  doings: readonly Doing[],
  now: number,
): PersonRow[] {
  const newest = new Map<string, Doing>();
  for (const d of doings) {
    if (!d.editorId) continue;
    const had = newest.get(d.editorId);
    if (!had || d.at > had.at) newest.set(d.editorId, d);
  }
  const rows = members
    .filter((m) => m.status === 'joined')
    .map((member) => {
      const last = member.userId ? (newest.get(member.userId) ?? null) : null;
      return { member, last, editing: last !== null && now - last.at < EDITING_NOW_MS };
    });
  const name = (m: TeamMember) => (m.name ?? m.email ?? '').toLocaleLowerCase();
  return rows.sort(
    (a, b) =>
      Number(b.editing) - Number(a.editing) ||
      (b.last?.at ?? 0) - (a.last?.at ?? 0) ||
      name(a.member).localeCompare(name(b.member)),
  );
}

/** "Admin", "Member". */
export const ROLE_WORDS: Record<TeamRole, string> = { admin: 'Admin', member: 'Member' };

/** "just now", "12 min ago", "1 hr ago", "3 hr ago", "Yesterday", "Mon", "3 Nov": how long ago, short. */
export function agoWords(at: number, now: number): string {
  const mins = Math.max(0, Math.floor((now - at) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24 && sameDay(at, now)) return `${hours} hr ago`;
  return dayWords(at, now);
}

/** When an Activity row happened: the clock time today, else as `dayWords`. */
export function whenWords(at: number, now: number): string {
  return sameDay(at, now) ? TIME.format(at) : dayWords(at, now);
}

const WEEKDAY = dateFormat({ weekday: 'short' });
const DAY_MONTH = dateFormat({ day: 'numeric', month: 'short' });

/** "Yesterday", "Mon" within the week, else "3 Nov", in the reader's locale. */
function dayWords(at: number, now: number): string {
  const days = dayIndex(now) - dayIndex(at);
  if (days <= 0) return TIME.format(at);
  if (days === 1) return 'Yesterday';
  if (days < 7) return WEEKDAY.format(at);
  return DAY_MONTH.format(at);
}

function dayIndex(at: number): number {
  const d = new Date(at);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / (24 * 60 * 60 * 1000));
}

const sameDay = (a: number, b: number) => dayIndex(a) === dayIndex(b);

/** What happened, as Activity says it between the person and the item: "edited", "commented on". */
export const ACTIVITY_VERBS: Record<SpaceActivityType, string> = {
  created: 'made',
  renamed: 'renamed',
  moved: 'moved',
  restored: 'restored',
  shared: 'shared',
  unshared: 'stopped sharing',
  edited: 'edited',
  commented: 'commented on',
  comment_resolved: 'resolved a comment on',
  action_assigned: 'assigned an action on',
  action_done: 'finished an action on',
  synced: 'put back',
  approval_requested: 'asked for approval on',
  approval_approved: 'approved',
  approval_changes_requested: 'asked for changes on',
};

/** Who did it, from an editor as the index names one and the team's members: the member's name, the editor's own, an
 *  agent for its person ("Claude Code for you"), "You" for the reader; null while unknown. */
export function editorName(
  editor: ItemEditor | null,
  viewerId: string | null,
  members: ReadonlyMap<string, string>,
): string | null {
  if (!editor) return null;
  const mine = editor.id !== null && editor.id === viewerId;
  const person = mine
    ? 'You'
    : ((editor.id ? members.get(editor.id) : undefined) ?? editor.name ?? null);
  if (!editor.agent) return person;
  return agentForPerson(editor.agent, mine ? 'you' : person);
}

/** What the Trash stat's line says (Work Tracker 1687), by the Trash's real dates: how many go at the next clean-up, as
 *  the index counted them over the whole Trash (Work Tracker 2090), else how many are leaving soon and by when (both
 *  amber), else when the next goes, else, empty, how long the Trash keeps things. `count` is the Trash's count now where
 *  this page moved it since the read (a Restore from the card), so an emptied Trash reads empty at once, and `taken` how
 *  many of the due ones it took out since. */
export function trashLine(
  trash: {
    count: SpaceDashCount;
    due?: SpaceDashCount;
    soon: number;
    soonBy: number | null;
    nextAt: number | null;
    items: readonly { purgeAt?: number | null; trashedAt: number | null }[];
  },
  count: number | null,
  now: number,
  keepDays: number,
  taken = 0,
): { words: string; soon: boolean } {
  const held = count ?? trash.count.count;
  if (held === 0 || trash.nextAt === null) return { words: keptForLabel(keepDays), soon: false };
  const going = goingNext(trash, held, now, taken);
  if (going.count > 0)
    return {
      words: `${orMore(going)} ${going.count === 1 && !going.more ? 'goes' : 'go'} at the next clean-up`,
      soon: true,
    };
  // Every due one was just taken out here: what the answer says of the rest is from before that.
  const nextAt = trash.nextAt > now ? trash.nextAt : dueAt(trash.items[0], now);
  if (nextAt === null) return { words: keptForLabel(keepDays), soon: false };
  if (trash.nextAt > now && trash.soon > 0 && trash.soonBy !== null)
    return {
      words: `${orMore({ count: trash.soon, more: trash.due?.more ?? false })} leaving by ${DAY_MONTH.format(trash.soonBy)}`,
      soon: true,
    };
  return { words: `Next goes on ${DAY_MONTH.format(nextAt)}`, soon: false };
}

const orMore = ({ count, more }: SpaceDashCount) =>
  `${count.toLocaleString()}${more ? ' or more' : ''}`;

const dueAt = (
  item: { purgeAt?: number | null; trashedAt: number | null } | undefined,
  now: number,
): number | null => (item ? trashPurgeDueAt(item.trashedAt ?? now, item.purgeAt) : null);

/** How many go at the next clean-up: the index's count, less those taken out here since. With none from it (an older
 *  index, or dates that came after it counted), only what the card's few prove: all of them, when one on the card is not
 *  due or the card holds the whole Trash, else that many "or more". */
function goingNext(
  trash: Parameters<typeof trashLine>[0],
  held: number,
  now: number,
  taken: number,
): SpaceDashCount {
  const sent = trash.due ? Math.max(0, trash.due.count - taken) : 0;
  if (trash.due && sent > 0) return { count: sent, more: trash.due.more };
  const { items } = trash;
  const shown = items.filter((i) => isTrashExpired(i.trashedAt ?? now, now, i.purgeAt)).length;
  return { count: shown, more: shown > 0 && shown === items.length && shown < held };
}
