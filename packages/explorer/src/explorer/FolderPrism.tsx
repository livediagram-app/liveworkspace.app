'use client';

// The folder card, drawn as a folder and lit by the apps inside it (one-explorer.md "The folder card: a prism folder",
// Work Tracker 1829): a tabbed back washed with the leading app's colour and lit from its corners by each app's, the
// newest three things inside standing in it like papers, and a frosted front pocket holding the name, the count, the
// menu and the app badges. Everything it shows comes from the folder previews the grid already asks for.
//
// Its geometry, light and states are explorer.css's `.lw-prism*` rules, over the custom properties set here; the brand
// colours of its states are Tailwind classes, so they follow the host's ramp.

import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Folder, FolderPreview, Item, ItemApp } from '@liveworkspace/index-client';
import { InlineRenameInput } from '../ui/InlineRenameInput';
import { EllipsisTriggerButton, useRowMenu } from '../ui/RowMenu';
import { RENAME_INPUT } from '../ui/classes';
import { ArrowDownToLineIcon, CheckIcon, ItemIcon } from '../ui/icons';
import { useDropTarget, useFolderDrag } from '../drag/drag';
import { DefaultFolderMarker } from '../defaults/DefaultFolderMarker';
import { folderCountLabel, siteOf } from '../words';
import { useExplorer } from './context';
import { FolderAppBadges, FolderElsewhere, FolderGlyph, useFolderInside } from './FolderInside';
import { FolderMenu } from './folder-menus';
import { useFolderBits } from './rows';

// ---------- The light ----------

/** How strongly each app's light and wash show, in % of its colour: the drop's strength (1.6 times the rest's), so
 *  the light can brighten for hover and drop by its layer's opacity alone (PRISM_GLOW_OPACITY), a compositor change. */
export const PRISM_MIX = {
  glow: { light: 35, dark: 48 },
  back: { light: 7, dark: 14 },
  wash: { light: 5, dark: 10 },
} as const;

/** The light's layer at rest, hovered and under a drag: 22% (30% dark) of each colour at rest. */
export const PRISM_GLOW_OPACITY = { rest: 0.625, hover: 0.8125, drop: 1 } as const;

// One corner (then a side's middle, the right's last) per app: the leading app's light comes from the top right, behind the tab's end.
const MESH_AT: readonly (readonly [number, number])[] = [
  [100, 0],
  [0, 0],
  [100, 100],
  [0, 100],
  [50, 0],
  [50, 100],
  [0, 50],
  [100, 50],
];

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Halfway between two #rrggbb colours: an app's accent and its deep shade make the step between (its 600). */
export function mixHex(a: string, b: string): string {
  const [x, y] = [hex(a), hex(b)];
  return `#${x
    .map((v, i) =>
      Math.round((v + y[i]!) / 2)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** An app's light: its accent in dark, the step between its accent and its deep shade in light (the canvas's). */
export function prismColour(app: ItemApp, dark: boolean): string {
  const site = siteOf(app);
  return dark ? site.accent : mixHex(site.accent, site.deep);
}

const mix = (colour: string, pct: number, over = 'transparent') =>
  `color-mix(in oklab, ${colour} ${pct}%, ${over})`;

/** The custom properties that light a folder's card from the apps inside it (the host's first, then by count), or
 *  none for a folder with no app's items (empty, holding only folders, or not yet known): the plain surface. */
export function prismTint(
  apps: readonly (readonly [ItemApp, number])[],
): CSSProperties | undefined {
  if (!apps.length) return undefined;
  const total = apps.reduce((sum, [, n]) => sum + n, 0) || 1;
  const mesh = (dark: boolean) =>
    apps
      .slice(0, MESH_AT.length)
      .map(([app, n], i) => {
        const share = Math.sqrt(n / total);
        const [x, y] = MESH_AT[i]!;
        const glow = mix(prismColour(app, dark), dark ? PRISM_MIX.glow.dark : PRISM_MIX.glow.light);
        return `radial-gradient(${Math.round(70 + 40 * share)}% ${Math.round(80 + 40 * share)}% at ${x}% ${y}%, ${glow}, transparent 70%)`;
      })
      .join(', ');
  const lead = apps[0]![0];
  return {
    ['--prism-glow' as string]: mesh(false),
    ['--prism-glow-dark' as string]: mesh(true),
    ['--prism-back' as string]: mix(prismColour(lead, false), PRISM_MIX.back.light, '#ffffff'),
    ['--prism-back-dark' as string]: mix(
      prismColour(lead, true),
      PRISM_MIX.back.dark,
      'var(--color-slate-800)',
    ),
    ['--prism-wash' as string]: mix(prismColour(lead, false), PRISM_MIX.wash.light),
    ['--prism-wash-dark' as string]: mix(prismColour(lead, true), PRISM_MIX.wash.dark),
  };
}

// ---------- The papers ----------

export type PrismPaper =
  | { kind: 'item'; key: string; item: Item; style: CSSProperties }
  | { kind: 'folder'; key: string; folder: Folder; style: CSSProperties };

// Where each paper stands, by how many there are: its left edge (% of the card) and its tilt (degrees).
const SPOTS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[27, 0]],
  2: [
    [13, -6],
    [41, 5],
  ],
  3: [
    [5, -8],
    [27, 0],
    [49, 7],
  ],
};

/** The newest three things inside, items first then subfolders, each with its place (paperStyles). */
export function prismPapers(
  preview: Pick<FolderPreview, 'items'> | undefined,
  subfolders: readonly Folder[],
): PrismPaper[] {
  const items = preview?.items ?? [];
  const picked: (
    { kind: 'item'; key: string; item: Item } | { kind: 'folder'; key: string; folder: Folder }
  )[] = [
    ...items.map((item) => ({ kind: 'item' as const, key: `i:${item.id}`, item })),
    ...subfolders.map((folder) => ({ kind: 'folder' as const, key: `f:${folder.id}`, folder })),
  ].slice(0, 3);
  const styles = paperStyles(picked.length);
  return picked.map((paper, i) => ({ ...paper, style: styles[i] }) as PrismPaper);
}

/** Where `n` papers (three at most) stand: each one's place (`--x`, `--r`, `--dy`) and how far it moves apart under a
 *  drag (`--fx`, % of its own width: 4% of the card each step from the middle). */
export function paperStyles(n: number): CSSProperties[] {
  const spots = SPOTS[Math.min(n, 3)] ?? [];
  return spots.map(([left, tilt], i) => {
    const step = i - (spots.length - 1) / 2;
    return {
      ['--x' as string]: `${left}%`,
      ['--r' as string]: `${tilt}deg`,
      ['--dy' as string]: `${tilt ? 8 : 0}px`,
      ['--fx' as string]: `${Math.round(step * (4 / 46) * 1000) / 10}%`,
    };
  });
}

// ---------- The frost's budget ----------

// The pocket's backdrop blur is drawn only for cards on screen or within a screen's height of it (explorer.css): one
// observer marks the cards further off `data-prism-away`, writing the DOM, never React state, so it costs no render.
// Nothing changes while the page scrolls. Switching the blur off for a scroll and on in each pause (as it once did)
// flashed the papers behind through the pocket under a finger on an iPad, where a touch scroll pauses, rubber-bands
// and flings (Work Tracker 1867); the screen's height of margin gives a card its frost before a fling brings it in.
export const PRISM_AWAY = 'data-prism-away';
/** How far off screen a card keeps its frost: a screen's height above and below. */
export const PRISM_FROST_MARGIN = '100% 0px';

let observer: IntersectionObserver | null = null;

function frostObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null;
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.target.toggleAttribute(PRISM_AWAY, !e.isIntersecting);
    },
    { rootMargin: PRISM_FROST_MARGIN },
  );
  return observer;
}

/** Keeps a card's frost within budget while it is mounted. */
export function usePrismFrost(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = frostObserver();
    io?.observe(el);
    return () => io?.unobserve(el);
  }, [ref]);
}

// ---------- The card ----------

// Its brand states (selected, a drag over it) wear one step of the host's ramp, brand-700 (400 in dark), as the
// "Move into" chip does, so a ring, its tick and the chip never read as two colours (on liveworkspace.app, with no
// app chosen, brand-500 is the platform's slate while 600 and 700 are sky). Keyboard focus stays the Explorer's 500.
// The back and tab take a dashed brand border under a drag; the brand is the host's ramp, so it is a class.
const EDGE =
  'border-slate-200 dark:border-slate-700 group-data-[drop-over]/prism:border-2 group-data-[drop-over]/prism:border-dashed group-data-[drop-over]/prism:border-brand-700 dark:group-data-[drop-over]/prism:border-brand-400';

/** A paper's place and what it shows. */
export type PaperShown = { key: string; kind: string; style: CSSProperties; content: ReactNode };

/**
 * The prism folder itself, for any folder: an account's (FolderPrismCard) or one kept in this browser
 * (LocalFolderCard). The card is a drop target and has a menu; the parts that differ come in filled.
 */
export function PrismFolder({
  attrs,
  name,
  tint,
  selected,
  dropOver,
  adding = false,
  onOpen,
  papers,
  papersArrive = false,
  elsewhere,
  rename,
  marker,
  menuButton,
  count,
  badges,
  children,
}: {
  // The card's own data attributes and its drag, drop and context menu handlers.
  attrs: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, string | undefined>;
  name: string;
  tint: CSSProperties | undefined;
  selected: boolean;
  dropOver: boolean;
  // What is over it is files from the computer: "Add to", not "Move into".
  adding?: boolean;
  // Undefined while it is renamed.
  onOpen: (() => void) | undefined;
  papers: readonly PaperShown[];
  // Its papers come after it is drawn (its previews were not known when it mounted): each fades in as it arrives
  // (one-explorer.md "Papers"). Papers known at mount show at once.
  papersArrive?: boolean;
  // In place of papers: the logos of the other apps with items inside, while none of the chosen apps' are.
  elsewhere?: ReactNode;
  // The rename field in place of the name, while renaming.
  rename: ReactNode;
  marker?: ReactNode;
  menuButton: ReactNode;
  count: ReactNode;
  badges?: ReactNode;
  // Its menu, while open.
  children?: ReactNode;
}) {
  const card = useRef<HTMLDivElement>(null);
  usePrismFrost(card);
  return (
    <div
      ref={card}
      {...attrs}
      data-prism=""
      data-tinted={tint ? '' : undefined}
      data-drop-over={dropOver || undefined}
      data-selected={selected || undefined}
      className="lw-prism group/prism relative isolate h-full min-h-[204px] rounded-[18px] outline-2 outline-offset-2 outline-transparent data-[selected]:outline-brand-700 has-[[data-prism-open]:focus-visible]:outline-offset-[3px] has-[[data-prism-open]:focus-visible]:outline-brand-500 sm:min-h-[258px] dark:data-[selected]:outline-brand-400 dark:has-[[data-prism-open]:focus-visible]:outline-brand-400"
      style={tint}
    >
      <span aria-hidden className={`lw-prism-tab border ${EDGE}`} />
      <span aria-hidden className={`lw-prism-back border ${EDGE}`}>
        <span className="lw-prism-glow" />
      </span>
      <button
        type="button"
        data-prism-open=""
        onClick={onOpen}
        onDoubleClick={onOpen}
        aria-label={`Open ${name}`}
        className="absolute inset-0 cursor-pointer rounded-[18px] focus-visible:outline-none"
      >
        {/* The papers stand inside the back, clipped to it, and never take the pointer: the button under them does. */}
        <span
          aria-hidden
          data-prism-arrive={papersArrive ? '' : undefined}
          className="lw-prism-papers"
        >
          {papers.map((paper) => (
            <span
              key={paper.key}
              data-prism-paper={paper.kind}
              className="lw-prism-paper flex items-center justify-center bg-white dark:bg-slate-800"
              style={paper.style}
            >
              {paper.content}
            </span>
          ))}
        </span>
      </button>
      {/* Over the button, above a pocket of two lines; out of the way of a drag's chip. */}
      {elsewhere ? (
        <div className="pointer-events-none absolute inset-x-3 bottom-[60px] top-3 z-[5] flex items-center justify-center transition-opacity group-data-[drop-over]/prism:opacity-0 motion-reduce:transition-none sm:bottom-[72px]">
          {elsewhere}
        </div>
      ) : null}
      {/* A folder with no badges (empty, or holding only folders) keeps no row for them: its pocket fits its name and
          count (Work Tracker 1853). */}
      <div
        data-prism-fit={badges ? undefined : ''}
        className="lw-prism-pocket pointer-events-none border border-slate-200 dark:border-slate-700"
      >
        <div className="flex min-w-0 items-center gap-2">
          {selected ? (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white dark:bg-brand-400 dark:text-brand-950">
              <CheckIcon size={12} />
            </span>
          ) : null}
          {rename ? (
            <span className="pointer-events-auto flex min-w-0 flex-1">{rename}</span>
          ) : (
            // The pocket lets the pointer through to the card's button, but its name opens the folder itself, so a
            // click aimed at the name lands on it (the papers stand behind the pocket).
            <span
              data-prism-name=""
              onClick={onOpen}
              className="pointer-events-auto min-w-0 flex-1 cursor-pointer truncate text-sm font-extrabold leading-[22px] tracking-[-0.02em] text-[#17153a] sm:text-base dark:text-slate-100"
            >
              {name}
            </span>
          )}
          {marker ? <span className="pointer-events-auto flex shrink-0">{marker}</span> : null}
          {menuButton ? (
            <span className="pointer-events-auto flex shrink-0">{menuButton}</span>
          ) : null}
        </div>
        <span
          data-folder-count=""
          className="truncate text-[12.5px] font-medium leading-[18px] text-slate-600 dark:text-slate-300"
        >
          {count}
        </span>
        {badges ? (
          <span data-prism-badges="" className="pointer-events-auto mt-auto flex self-start">
            {badges}
          </span>
        ) : null}
      </div>
      {dropOver ? (
        <span className="pointer-events-none absolute left-1/2 top-[52px] z-20 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-700 px-3 py-[7px] text-[12.5px] font-semibold leading-4 text-white shadow-[0_8px_20px_-8px_rgba(2,6,23,0.5)] sm:top-[66px] dark:bg-brand-400 dark:text-brand-950">
          <ArrowDownToLineIcon size={14} />
          <span className="text-optical-line">{`${adding ? 'Add to' : 'Move into'} ${name}`}</span>
        </span>
      ) : null}
      {children}
    </div>
  );
}

/** The pocket's count in words: "Empty", "3 folders", "1 folder · 5 plans", "No plans" (only other
 *  apps' files inside); a space while unknown, so the line holds
 *  its height. A folder holding only folders leaves the items out rather than saying "0 plans". */
export function pocketCount(
  empty: boolean | null,
  subfolders: number,
  items: number | undefined,
  words: Parameters<typeof folderCountLabel>[2],
): string {
  if (empty) return 'Empty';
  if (items === undefined && !subfolders) return '\u00a0';
  if (items === 0 && !subfolders) return `No ${words.lowerMany}`;
  return folderCountLabel(subfolders, items || (subfolders ? undefined : items), words);
}

/** The ⋯ a prism folder's pocket carries: the pocket's slate, a step darker than a row's, and a full 32 px target. */
export const PRISM_MENU_BUTTON = '!text-slate-600 sm:!size-8 dark:!text-slate-300';

export const FolderPrismCard = memo(function FolderPrismCard({
  folder,
  renaming,
  preview,
}: {
  folder: Folder;
  renaming: boolean;
  // What is inside, once the index has said (useFolderPreviews); the plain folder until then.
  preview?: FolderPreview;
}) {
  const bits = useFolderBits(folder);
  const { folders, renderThumbnail, words, apps, inScope } = useExplorer();
  const inside = useFolderInside(folder, preview);
  // Its previews not known yet as it mounts: the papers they bring fade in as they arrive.
  const [papersArrive] = useState(preview === undefined);
  const menu = useRowMenu({ disabled: renaming });
  const drop = useDropTarget({ teamId: folder.teamId, folderId: folder.id });
  const drag = useFolderDrag(folder, renaming);
  const subfolders = folders.childrenOf(folder.id, folder.teamId);
  const tint = useMemo(() => prismTint(inside.apps), [inside.apps]);
  const elsewhere = inside.elsewhere.length > 0;
  // Several chosen apps are read as every app's: only theirs stand as papers. Other apps' files alone are never shown.
  const shown = useMemo(
    () =>
      preview && apps ? { items: preview.items.filter((item) => inScope(item.app)) } : preview,
    [preview, apps, inScope],
  );
  const papers = (elsewhere ? [] : prismPapers(shown, subfolders)).map((paper): PaperShown => ({
    key: paper.key,
    kind: paper.kind,
    style: paper.style,
    content:
      paper.kind === 'item' ? (
        (renderThumbnail?.(paper.item, 'card') ?? (
          <span className="text-slate-300 dark:text-slate-600 [&_svg]:size-6">
            <ItemIcon />
          </span>
        ))
      ) : (
        // Its glyph and name near the paper's top, where the pocket leaves it in view.
        <span className="flex max-w-[90%] flex-col items-center gap-1 self-start pt-[24%]">
          <FolderGlyph
            size={22}
            tone="text-slate-400"
            inside={{
              folders: folders.childrenOf(paper.folder.id, paper.folder.teamId).length,
              empty: false,
            }}
          />
          <span className="max-w-full truncate text-[11px] font-semibold leading-[14px] text-slate-600 dark:text-slate-300">
            {paper.folder.name}
          </span>
        </span>
      ),
  }));
  return (
    <PrismFolder
      attrs={{
        'data-folder-card': folder.id,
        onContextMenu: menu.onContextMenu,
        ...drop.handlers,
        ...drag,
      }}
      name={folder.name}
      tint={tint}
      // The folder its menu acts on is the selected one.
      selected={menu.open}
      dropOver={drop.over}
      adding={drop.adding}
      onOpen={renaming ? undefined : bits.open}
      papers={papers}
      papersArrive={papersArrive}
      elsewhere={
        elsewhere ? (
          <FolderElsewhere inside={inside} onOpen={renaming ? undefined : bits.open} />
        ) : undefined
      }
      rename={
        renaming ? (
          <InlineRenameInput
            initial={folder.name}
            ariaLabel={`Rename ${folder.name}`}
            onCommit={bits.commitRename}
            onCancel={bits.cancelRename}
            className={`min-w-0 flex-1 ${RENAME_INPUT}`}
          />
        ) : null
      }
      marker={<DefaultFolderMarker folderId={folder.id} />}
      menuButton={
        renaming ? null : (
          <EllipsisTriggerButton
            {...menu.triggerProps}
            label={`Menu for ${folder.name}`}
            className={PRISM_MENU_BUTTON}
          />
        )
      }
      count={pocketCount(inside.empty, bits.childCount, preview?.itemCount, words)}
      badges={inside.apps.length ? <FolderAppBadges inside={inside} size="prism" /> : undefined}
    >
      {menu.open ? (
        <FolderMenu folder={folder} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </PrismFolder>
  );
});
