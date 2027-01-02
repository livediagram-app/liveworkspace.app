'use client';

// What a folder holds, at a glance (liveworkspace/docs/specs/004-index/one-explorer.md "What a folder holds, at a
// glance", Work Tracker 1517): a small stack of the apps' logos with items anywhere inside it, a stacked glyph when
// it holds folders, and a muted outline when it holds nothing at all. One part for the Explorer's cards, its list
// and Details rows and the editors' panel, so they never drift. The counts are the index's (`apps` on the folder
// previews the cards already ask for), counted for folders the person reaches, so nothing hints at what they can't open.
// Narrowed to one app (the header's Which apps, Work Tracker 1681), only that app's count and logo show; a folder with
// none of the chosen apps' items but some of another's shows those apps' logos, never Empty (Work Tracker 2056).

import { FileSign, glyphOfFile } from '../files/FileSign';
import type { FileGlyph } from '@liveworkspace/files';
import { useId, useMemo } from 'react';
import { BrandGlyph } from '@liveworkspace/brand';
import {
  APPS,
  FOLDER_PREVIEW_COUNT_CAP,
  type App,
  type Folder,
  type FolderPreview,
  type ItemApp,
  FILE_KIND,
  isApp,
} from '@liveworkspace/index-client';
import { HoverCard } from '@liveworkspace/ui';
import { FolderOutlineIcon, FolderSolidIcon, FolderLayersIcon } from '../ui/icons';
import { useFolderPreviews } from '../data/useFolderPreviews';
import { kindWords, siteOf, type Words } from '../words';
import { useExplorer } from './context';

// Three logos, then "+N": past three a stack stops being read at a glance.
const SHOWN = 3;

export type FolderInsideCounts = {
  // Each app with items anywhere inside, the host's first, then by count; empty while unknown.
  apps: [ItemApp, number][];
  // While apps are chosen and none of theirs is inside: the other apps with items anywhere inside, by count. `apps` is
  // then empty.
  elsewhere: [ItemApp, number][];
  // Items inside at any depth, every app's (or this app's and the other apps' own, from an index without `apps`).
  items: number;
  // The signs of the files among its newest items, in their order: what stands for its files beside the apps' logos.
  signs: FileGlyph[];
  // Folders directly inside.
  folders: number;
  // The count reached the index's cap: "at least".
  capped: boolean;
  // Nothing inside at all; null until the index has said.
  empty: boolean | null;
};

// A file's place among the apps: after them all.
const orderOf = (app: ItemApp) => (isApp(app) ? APPS.indexOf(app) : APPS.length);

const sumOf = (apps: readonly (readonly [ItemApp, number])[]) =>
  apps.reduce((sum, [, n]) => sum + n, 0);

/** What a folder holds, from its preview and its subfolders; `chosen` the apps the header's Which apps
 *  has ticked (null for All Apps). One narrows the counts to it; several leave them every app's. */
export function folderInside(
  preview: FolderPreview | undefined,
  folders: number,
  host: App,
  chosen: readonly App[] | null = null,
): FolderInsideCounts {
  if (!preview)
    return {
      apps: [],
      elsewhere: [],
      items: 0,
      signs: [],
      folders,
      capped: false,
      empty: folders ? false : null,
    };
  const every = (Object.entries(preview.apps ?? {}) as [ItemApp, number][])
    .filter(([, n]) => n > 0)
    .sort(
      ([a, n], [b, m]) =>
        Number(b === host) - Number(a === host) || m - n || orderOf(a) - orderOf(b),
    );
  const only = chosen?.length === 1 ? chosen[0]! : null;
  // Counted at the cap, the walk may have stopped before the chosen app's: its own direct count still speaks for it.
  const holdsChosen =
    !chosen ||
    every.some(([a]) => isApp(a) && chosen.includes(a)) ||
    (only !== null && preview.itemCount > 0);
  const elsewhere = holdsChosen ? [] : [...every].sort(([, n], [, m]) => m - n);
  const apps = holdsChosen ? every.filter(([a]) => !only || a === only) : [];
  // An index from before `apps` says only what is directly inside.
  const items = preview.apps ? sumOf(apps) : preview.itemCount;
  const signs = [
    ...new Set(preview.items.filter((i) => i.kind === FILE_KIND).map((i) => glyphOfFile(i))),
  ];
  return {
    apps,
    elsewhere,
    items,
    signs,
    folders,
    capped: (elsewhere.length ? sumOf(elsewhere) : items) >= FOLDER_PREVIEW_COUNT_CAP,
    empty: items === 0 && folders === 0 && elsewhere.length === 0,
  };
}

/** What this folder holds, its subfolders from the folders already loaded, the host's logo first. */
export function useFolderInside(folder: Folder, preview: FolderPreview | undefined) {
  const { folders, app, apps } = useExplorer();
  const sub = folders.childrenOf(folder.id, folder.teamId).length;
  return useMemo(() => folderInside(preview, sub, app, apps), [preview, sub, app, apps]);
}

const NO_IDS: readonly string[] = [];

/** An open folder whose list came back empty while apps are chosen: what it says when only other apps' items are
 *  inside, or null (nothing inside, All Apps, or not known). Asks the folder's preview only then. */
export function useFolderElsewhere(
  folderId: string | null,
  listEmpty: boolean,
): { title: string; description: string } | null {
  const { client, epoch, placedEpoch, app, apps, only, words } = useExplorer();
  const asked = listEmpty && apps ? folderId : null;
  const folderIds = useMemo(() => (asked ? [asked] : NO_IDS), [asked]);
  const previews = useFolderPreviews({ client, folderIds, epoch, placedEpoch, app: only });
  const preview = asked ? previews.get(asked) : undefined;
  return useMemo(() => {
    const inside = folderInside(preview, 0, app, apps);
    return inside.elsewhere.length ? elsewhereCopy(inside, words) : null;
  }, [preview, app, apps, words]);
}

const withFiles = (inside: FolderInsideCounts) => inside.elsewhere.some(([app]) => !isApp(app));

/** "No plans in this folder", "It holds 3 canvases and 1 document from other apps.", or with files among them, which are
 *  no app's, "It holds 3 canvases and 2 files." */
export function elsewhereCopy(inside: FolderInsideCounts, words: Pick<Words, 'lowerMany'>) {
  const held = insidePhrase({ ...inside, apps: inside.elsewhere, elsewhere: [], folders: 0 });
  return {
    title: `No ${words.lowerMany} in this folder`,
    description: `It holds ${held[0]!.toLowerCase()}${held.slice(1)}${withFiles(inside) ? '' : ' from other apps'}.`,
  };
}

/** "3 canvases, 1 document and 2 folders"; "at least …" once the count reaches the cap; "Empty". With only other apps'
 *  items inside: "In other apps: 3 canvases and 1 document", or with files among them "Also inside: …". */
export function insidePhrase(inside: FolderInsideCounts): string {
  if (inside.elsewhere.length) {
    const held = insidePhrase({ ...inside, apps: inside.elsewhere, elsewhere: [], folders: 0 });
    return `${withFiles(inside) ? 'Also inside' : 'In other apps'}: ${held[0]!.toLowerCase()}${held.slice(1)}`;
  }
  const parts = inside.apps.map(([app, n]) => {
    const w = kindWords(app);
    return `${n} ${n === 1 ? w.lowerOne : w.lowerMany}`;
  });
  if (inside.folders)
    parts.push(`${inside.folders} ${inside.folders === 1 ? 'folder' : 'folders'}`);
  if (!parts.length) return 'Empty';
  const list =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]!;
  return inside.capped ? `At least ${list}` : list;
}

// The disc sizes: the prism card's pocket (26 px, 22 px on a phone), a card's, the panel card's, a row's. The glyph
// fills most of its disc, so it reads at a glance.
const DISC = {
  prism: 'size-[22px] sm:size-[26px] [&_svg]:size-[13px] sm:[&_svg]:size-[15px]',
  card: 'size-[22px] [&_svg]:size-3.5',
  pane: 'size-[18px] [&_svg]:size-3',
  row: 'size-[18px] [&_svg]:size-3',
} as const;
const MORE = {
  prism: '',
  card: 'h-[22px] min-w-[26px] pl-2 pr-1.5 text-[10px]',
  pane: 'h-[18px] min-w-[22px] pl-1.5 pr-1 text-[9px]',
  row: 'h-[18px] min-w-[22px] pl-1.5 pr-1 text-[9px]',
} as const;
// On a card or the panel's card the stack sits over the picture, so it rides on a small pill of the card's own colour;
// in a row it sits on the row itself.
const TRAY = {
  prism: '',
  card: 'rounded-full bg-white/95 p-[3px] shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-800/95 dark:ring-slate-600/70',
  pane: 'rounded-full bg-white/95 p-0.5 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-800/95 dark:ring-slate-600/70',
  row: '',
} as const;
// A thin ring the colour of the card behind, so overlapping discs read as separate coins.
const RING = 'ring-[1.5px] ring-white dark:ring-slate-800';
// On the prism card's pocket: a 2 px ring of the pocket's surface, the discs overlapping by 7 px.
const PRISM_RING = 'ring-2 ring-white dark:ring-slate-800';
// The prism card shows four logos, three on a phone; its "+N" is a quiet word rather than a chip.
const PRISM_SHOWN = 4;
const PRISM_PHONE_SHOWN = 3;
const PRISM_MORE = 'ml-1.5 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300';

type BadgeSize = keyof typeof DISC;

type Badge = { key: string; app: ItemApp; sign: FileGlyph | null };

/** A folder's badges: each app's logo, and in the files' place a sign for each kind of file among its newest. */
export function folderBadges(
  apps: readonly (readonly [ItemApp, number])[],
  signs: readonly FileGlyph[],
): Badge[] {
  return apps.flatMap(([app]): Badge[] =>
    isApp(app)
      ? [{ key: app, app, sign: null }]
      : (signs.length ? signs : (['file'] as const)).map((sign) => ({
          key: `file:${sign}`,
          app,
          sign,
        })),
  );
}

// A logo, or a file's sign: a stroke, so a little smaller than a logo's solid shape in the same disc.
const BadgeGlyph = ({ badge }: { badge: Badge }) =>
  badge.sign ? <FileSign glyph={badge.sign} size={14} /> : <BrandGlyph />;
const badgeColour = (badge: Badge) => (badge.sign ? undefined : siteOf(badge.app).accent);
const SIGN = 'text-slate-600 dark:text-slate-300';

/** The apps' logos and the files' signs, overlapping, three at most then "+N", naming what is inside on hover, focus or a long press. */
export function FolderAppBadges({
  inside,
  size,
  className,
}: {
  inside: FolderInsideCounts;
  size: BadgeSize;
  className?: string;
}) {
  const apps = inside.apps.length ? inside.apps : inside.elsewhere;
  if (!apps.length) return null;
  const badges = folderBadges(apps, inside.signs);
  const prism = size === 'prism';
  const shown = badges.slice(0, prism ? PRISM_SHOWN : SHOWN);
  const more = badges.length - shown.length;
  // On a phone the pocket holds three: the fourth hides and its "+N" counts it.
  const phoneMore = prism ? badges.length - Math.min(PRISM_PHONE_SHOWN, badges.length) : more;
  const phrase = insidePhrase(inside);
  return (
    <HoverCard
      title={phrase}
      line={inside.folders ? `${phrase}, counted through every folder inside` : undefined}
      description={inside.folders ? 'Counted through every folder inside.' : undefined}
      pressWithText
      className={className}
    >
      <span
        role="img"
        aria-label={phrase}
        data-folder-apps={apps.map(([app]) => app).join(' ')}
        className={`flex items-center ${TRAY[size]}`}
      >
        {shown.map((badge, i) => (
          <span
            key={badge.key}
            data-folder-app={badge.app}
            style={{ color: badgeColour(badge), zIndex: shown.length - i }}
            className={`relative flex shrink-0 items-center justify-center rounded-full ${
              prism
                ? `bg-white dark:bg-slate-800 ${PRISM_RING} ${i ? '-ml-[7px]' : ''} ${i >= PRISM_PHONE_SHOWN ? 'max-sm:hidden' : ''}`
                : `bg-white dark:bg-slate-900 ${RING} ${i ? '-ml-1.5' : ''}`
            } ${DISC[size]} ${badge.sign ? SIGN : ''}`}
          >
            <BadgeGlyph badge={badge} />
          </span>
        ))}
        {prism ? (
          <>
            {more > 0 ? (
              <span
                data-folder-apps-more={more}
                className={`${PRISM_MORE} ${phoneMore !== more ? 'max-sm:hidden' : ''}`}
              >
                {`+${more}`}
              </span>
            ) : null}
            {phoneMore !== more ? (
              <span className={`${PRISM_MORE} sm:hidden`}>{`+${phoneMore}`}</span>
            ) : null}
          </>
        ) : more > 0 ? (
          <span
            data-folder-apps-more={more}
            className={`relative -ml-1.5 flex shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold tabular-nums leading-none text-slate-700 dark:bg-slate-700 dark:text-slate-200 ${RING} ${MORE[size]}`}
          >
            {`+${more}`}
          </span>
        ) : null}
      </span>
    </HoverCard>
  );
}

/** Where a card's papers would stand, when only other apps' items are inside: those apps' logos, larger, never their
 *  files (one-explorer.md "Holding only other apps' files"). A press opens the folder, as one on its papers does. */
export function FolderElsewhere({
  inside,
  onOpen,
}: {
  inside: FolderInsideCounts;
  onOpen: (() => void) | undefined;
}) {
  const apps = inside.elsewhere;
  const badges = folderBadges(apps, inside.signs);
  const phrase = insidePhrase(inside);
  const more = (shown: number, className: string) =>
    badges.length > shown ? (
      <span
        className={`text-sm font-semibold tabular-nums text-slate-600 dark:text-slate-300 ${className}`}
      >
        {`+${badges.length - shown}`}
      </span>
    ) : null;
  return (
    <HoverCard
      title={phrase}
      line={inside.folders ? `${phrase}, counted through every folder inside` : undefined}
      description={inside.folders ? 'Counted through every folder inside.' : undefined}
      pressWithText
      className="pointer-events-auto"
    >
      <span
        role="img"
        aria-label={phrase}
        data-folder-elsewhere={apps.map(([app]) => app).join(' ')}
        onClick={onOpen}
        className="flex cursor-pointer items-center gap-1.5 sm:gap-2"
      >
        {badges.slice(0, PRISM_SHOWN).map((badge, i) => (
          <span
            key={badge.key}
            style={{ color: badgeColour(badge) }}
            className={`flex size-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white sm:size-10 dark:border-slate-600 dark:bg-slate-900 [&_svg]:size-[18px] sm:[&_svg]:size-[22px] ${
              i >= PRISM_PHONE_SHOWN ? 'max-sm:hidden' : ''
            } ${badge.sign ? SIGN : ''}`}
          >
            <BadgeGlyph badge={badge} />
          </span>
        ))}
        {more(PRISM_SHOWN, 'max-sm:hidden')}
        {more(PRISM_PHONE_SHOWN, 'sm:hidden')}
      </span>
    </HoverCard>
  );
}

/** The folder's glyph: stacked when it holds folders, a muted outline when it holds nothing, else the solid one.
 *  `tint` (the List and Details rows, one-explorer.md "The folder card: a prism folder") fills it with a gradient of
 *  the first three apps' colours inside, or slate when it holds only folders. */
export function FolderGlyph({
  inside,
  size = 13,
  tone = 'text-amber-500',
  tint,
}: {
  inside: Pick<FolderInsideCounts, 'folders' | 'empty'>;
  size?: number;
  // The colour of a folder with something in it (the panel's card wears its brand).
  tone?: string;
  tint?: readonly (readonly [ItemApp, number])[];
}) {
  const gradientId = `folder-tint-${useId().replace(/[^\w-]/g, '')}`;
  if (inside.empty)
    return (
      <span data-folder-glyph="empty" className="inline-flex text-slate-400 dark:text-slate-500">
        <FolderOutlineIcon size={size} />
      </span>
    );
  const kind = inside.folders > 0 ? 'stack' : 'folder';
  const icon =
    kind === 'stack' ? <FolderLayersIcon size={size} /> : <FolderSolidIcon size={size} />;
  if (!tint)
    return (
      <span data-folder-glyph={kind} className={`inline-flex ${tone}`}>
        {icon}
      </span>
    );
  const colours = tint.slice(0, 3).map(([app]) => siteOf(app).accent);
  if (!colours.length)
    return (
      <span data-folder-glyph={kind} className="inline-flex text-slate-500 dark:text-slate-400">
        {icon}
      </span>
    );
  return (
    <span
      data-folder-glyph={kind}
      data-folder-tint={tint
        .slice(0, 3)
        .map(([app]) => app)
        .join(' ')}
      className="relative inline-flex [&_path]:[fill:var(--folder-tint)]"
      style={{ ['--folder-tint' as string]: `url(#${gradientId})` }}
    >
      <svg aria-hidden width="0" height="0" className="absolute">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            {colours.map((colour, i) => (
              <stop
                key={i}
                offset={colours.length === 1 ? 0 : i / (colours.length - 1)}
                stopColor={colour}
              />
            ))}
          </linearGradient>
        </defs>
      </svg>
      {icon}
    </span>
  );
}
