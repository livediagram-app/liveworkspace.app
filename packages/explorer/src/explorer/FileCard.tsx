'use client';

// The file card, drawn as a sheet with its top-right corner folded over, answering the folder card's tab (one-explorer.md
// "The file card: a dog-ear sheet", Work Tracker 1857). It is built from the folder card's own parts: the light of its
// app (prismTint), the glow and the frosted pocket (explorer.css `.lw-prism*`) and the frost's budget (usePrismFrost);
// explorer.css's `.lw-dogear*` rules draw what differs (the cut corner, the fold, the standing preview).
//
// Everything it says comes from the list read (`lastEdit`, `call`, `access`, `purgeAt`, `summary`) and the pins store:
// a card asks nothing of its own.

import {
  memo,
  useMemo,
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { type ItemApp, FILE_KIND } from '@liveworkspace/index-client';
import { BrandGlyph } from '@liveworkspace/brand';
import type { ShownItem } from '../data/overlay';
import { canBringBackItem } from '@liveworkspace/api-schema/archive-rules';
import { useItemDrag } from '../drag/drag';
import { InlineRenameInput } from '../ui/InlineRenameInput';
import { EllipsisTriggerButton, useRowMenu } from '../ui/RowMenu';
import { RENAME_INPUT } from '../ui/classes';
import { CheckIcon, RestoreIcon } from '../ui/icons';
import { siteOf } from '../words';
import { useExplorer } from './context';
import { useExtras } from './extras';
import { FolderChip, OnlyYou } from './badges';
import { Faces } from './faces';
import type { FileLine, FileMark } from './file-marks';
import { AppCoin, ChangedDot, FileLineText, MarkBare, MarkCoin, useFileFacts } from './FileMarks';
import { PRISM_MENU_BUTTON, prismColour, prismTint, usePrismFrost } from './FolderPrism';
import { ItemMenu } from './menus';
import { useItemBits, useOwnerLabel, type RowOptions } from './rows';

// ---------- The sheet ----------

export type DogEarSize = 'card' | 'compact' | 'mini';

/** The custom properties that light a sheet by its app: the folder's light for a folder of that one app, and the
 *  fold's underside (its colour, and a step of it over the surface where the fold turns). */
export function dogEarTint(app: ItemApp): CSSProperties {
  const fold = (dark: boolean) =>
    `color-mix(in oklab, ${prismColour(app, dark)} ${dark ? 55 : 35}%, ${dark ? 'var(--color-slate-800)' : '#ffffff'})`;
  return {
    ...prismTint([[app, 1]]),
    ['--fold-a' as string]: fold(false),
    ['--fold-a-dark' as string]: fold(true),
    ['--fold-b' as string]: prismColour(app, false),
    ['--fold-b-dark' as string]: prismColour(app, true),
  };
}

// While a card is dragged its place holds as an empty dashed slot saying what was there. Set after the browser has taken the drag's picture, and
// on the DOM, so the picture is the card and no render runs.
function markDragging(e: React.DragEvent<HTMLElement>, on: boolean) {
  const el = e.currentTarget;
  if (on) requestAnimationFrame(() => el.setAttribute('data-dragging', ''));
  else el.removeAttribute('data-dragging');
}

/**
 * The dog-ear sheet itself, for a file card and Home's Pinned tiles: its light, the cut corner and its fold, the
 * preview standing in it (inside `opener`, the link that opens it, laid over the whole sheet as the folder's button is),
 * and the frosted pocket. The parts that differ come in filled.
 */
export function DogEar({
  attrs,
  app,
  size = 'card',
  selected = false,
  trashed = false,
  opener,
  paper,
  over,
  pocket,
  ghost,
  children,
}: {
  attrs: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, string | undefined>;
  app: ItemApp;
  size?: DogEarSize;
  selected?: boolean;
  trashed?: boolean;
  // Wraps the preview in what opens the item (a link), or a plain span while it can't open (renaming).
  opener: (paper: ReactNode) => ReactNode;
  paper: ReactNode;
  // Over the preview's corners, above the opener: the faces, the phone's capsule, Home's Live mark.
  over?: ReactNode;
  pocket: ReactNode;
  // What its empty slot says while the card is dragged away ("<title> was here").
  ghost?: string;
  children?: ReactNode;
}) {
  const card = useRef<HTMLDivElement>(null);
  usePrismFrost(card);
  // A deleted item is the plain surface, greyed.
  const tint = useMemo(() => (trashed ? undefined : dogEarTint(app)), [app, trashed]);
  const { onDragStart, onDragEnd, className, ...rest } = attrs;
  return (
    <div
      ref={card}
      {...rest}
      onDragStart={
        onDragStart
          ? (e) => {
              onDragStart(e);
              markDragging(e, true);
            }
          : undefined
      }
      onDragEnd={
        onDragEnd
          ? (e) => {
              onDragEnd(e);
              markDragging(e, false);
            }
          : undefined
      }
      data-prism=""
      data-dogear=""
      data-size={size === 'card' ? undefined : size}
      data-tinted={tint ? '' : undefined}
      data-selected={selected || undefined}
      data-trashed={trashed || undefined}
      className={`lw-prism lw-dogear group/prism relative isolate h-full rounded-[18px] ${className ?? ''} ${
        size === 'card'
          ? 'min-h-[204px] sm:min-h-[258px]'
          : size === 'compact'
            ? 'min-h-[196px]'
            : 'min-h-[132px]'
      }`}
      style={tint}
    >
      <span aria-hidden className="lw-dogear-shadow" />
      <div className="lw-dogear-sheet">
        <span aria-hidden className="lw-prism-glow" />
        {opener(
          <span data-dogear-paper="" className="lw-dogear-paper bg-white dark:bg-slate-800">
            {paper}
          </span>,
        )}
        {over}
        <div className="lw-prism-pocket lw-dogear-pocket pointer-events-none border-t">
          {pocket}
        </div>
      </div>
      <span aria-hidden className="lw-dogear-fold" />
      {ghost ? (
        <span aria-hidden className="lw-dogear-ghost">
          {ghost}
        </span>
      ) : null}
      {children}
    </div>
  );
}

// The sheet's link: the whole sheet opens the item, under the pocket (as the folder's button), and its focus rings the
// sheet's own edge (explorer.css), so the ring follows the fold.
export const DOG_EAR_OPEN = 'absolute inset-0 block rounded-[18px] focus-visible:outline-none';

// ---------- The file card ----------

/** The preview: the host's snapshot, or for an item with nothing to draw (asking for no picture) its app's prism on
 *  its own light, saying so. */
function FilePaper({ item, size }: { item: ShownItem; size: DogEarSize }) {
  const { renderThumbnail } = useExplorer();
  if (item.summary?.empty !== true) {
    const thumb = renderThumbnail?.(item, 'card');
    if (thumb) return <span className="flex size-full items-center justify-center">{thumb}</span>;
  }
  const site = siteOf(item.app);
  return (
    <span
      data-no-preview=""
      className="lw-dogear-blank flex size-full flex-col items-center justify-center gap-2"
    >
      <span
        aria-hidden
        className={`flex opacity-55 ${size === 'card' ? 'size-10 max-sm:size-[30px]' : 'size-[30px]'}`}
        style={{ color: site.accent }}
      >
        <BrandGlyph className="size-full" />
      </span>
      {size === 'mini' ? null : (
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          No preview yet
        </span>
      )}
    </span>
  );
}

/** People in it now, on the preview's top-right corner beside the fold (clear of it as it grows on hover): a near-opaque
 *  pill (no blur), named as the line says. */
export function PreviewFaces({ line, small = false }: { line: FileLine; small?: boolean }) {
  if (!line.live || line.faces.length === 0) return null;
  return (
    <span
      role="img"
      aria-label={line.text}
      data-file-faces=""
      className="lw-dogear-corner right-[calc(var(--fold)*1.2+6px)] flex rounded-full bg-white/90 p-[3px] shadow-sm dark:bg-slate-800/90"
    >
      <Faces names={line.faces} size={small ? 18 : 22} />
    </span>
  );
}

/** On a phone, more marks than the row holds fold into one capsule on the preview's top-left corner. */
function MarkCapsule({ marks }: { marks: readonly FileMark[] }) {
  return (
    <span
      data-file-capsule=""
      className="lw-dogear-corner left-[calc(var(--pad)+8px)] hidden h-6 items-center gap-1.5 rounded-full bg-white/90 px-2 shadow-sm ring-1 ring-slate-900/[0.06] max-sm:flex dark:bg-slate-800/90 dark:ring-white/[0.08]"
    >
      <span className="text-optical-centre flex items-center gap-1.5">
        {marks.map((mark) => (
          <MarkBare key={mark.key} mark={mark} size={11} />
        ))}
      </span>
    </span>
  );
}

// How many marks a row shows before "+N": four on a desktop card, two on a phone or a compact one.
const SHOWN = { card: 4, phone: 2, compact: 2 } as const;

/** The coin row: the app, then the marks ("+N" past the room), then the way back: Restore for a deleted item, Bring Back
 *  for one in the Archive. */
function CoinRow({
  item,
  marks,
  compact,
  capsule,
  back,
  extra,
}: {
  item: ShownItem;
  marks: readonly FileMark[];
  compact: boolean;
  // On a phone the marks are on the preview's capsule, not here.
  capsule: boolean;
  back: { verb: 'Restore' | 'Bring Back'; run: () => void } | null;
  // The host's mark beside the time (renderItemMark's 'time').
  extra?: ReactNode;
}) {
  const shown = compact ? SHOWN.compact : SHOWN.card;
  const more = marks.length - Math.min(marks.length, shown);
  return (
    <div
      data-file-coins=""
      className="pointer-events-auto mt-auto flex min-w-0 items-center gap-1 pt-2 max-sm:pt-1.5"
    >
      <AppCoin item={item} />
      {marks.slice(0, shown).map((mark) => (
        <MarkCoin key={mark.key} mark={mark} className={capsule ? 'max-sm:hidden' : ''} />
      ))}
      {more > 0 ? (
        <span
          data-file-marks-more={more}
          className={`ml-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300 ${capsule ? 'max-sm:hidden' : ''}`}
        >
          {`+${more}`}
        </span>
      ) : null}
      {extra}
      <span className="flex-1" />
      {back ? (
        <button
          type="button"
          onClick={back.run}
          aria-label={`${back.verb} ${item.title || 'Untitled'}`}
          className="mr-1.5 inline-flex shrink-0 whitespace-nowrap max-sm:mr-0 h-7 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#17153a] transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <RestoreIcon size={13} />
          <span className="text-optical-line">{back.verb}</span>
        </button>
      ) : null}
    </div>
  );
}

/** The file card (one-explorer.md "The file card: a dog-ear sheet"). */
export const FileCard = memo(function FileCard({
  item,
  renaming,
  options,
}: {
  item: ShownItem;
  renaming: boolean;
  options: RowOptions;
}) {
  const { Link, renderItemMark, actions } = useExplorer();
  const { leaving } = useExtras();
  const bits = useItemBits(item);
  const menu = useRowMenu({ disabled: renaming });
  const drag = useItemDrag(item, renaming);
  const title = item.title || 'Untitled';
  const { marks: facts, line } = useFileFacts(item);
  const trashed = item.trashedAt !== null;
  const back = trashed
    ? { verb: 'Restore' as const, run: () => void actions.restore(item) }
    : options.bringBack && canBringBackItem(item)
      ? { verb: 'Bring Back' as const, run: () => void actions.bringBack(item) }
      : null;
  // Where everything listed is archived, the Archived mark says nothing.
  const marks = useMemo(
    () => (options.bringBack ? facts.filter((m) => m.key !== 'archived') : facts),
    [facts, options.bringBack],
  );
  // On a phone, more than two marks leave the coin row for the capsule; beside Bring Back, any do.
  const capsule = marks.length > (back?.verb === 'Bring Back' ? 0 : SHOWN.phone);
  const ownerWords = useOwnerLabel(item, options.showOwner === true);
  const owner = options.showOwner ? ownerWords : null;
  return (
    <DogEar
      attrs={{
        'data-item-card': item.id,
        className: leaving.has(item.id) ? 'lw-row-out' : undefined,
        onContextMenu: menu.onContextMenu,
        ...drag,
      }}
      app={item.app}
      selected={menu.open}
      trashed={trashed}
      ghost={drag.draggable ? `${title} was here` : undefined}
      opener={(paper) =>
        renaming ? (
          <span className={DOG_EAR_OPEN}>{paper}</span>
        ) : (
          <Link
            href={bits.href}
            className={DOG_EAR_OPEN}
            aria-label={`Open ${title}`}
            data-prism-open=""
          >
            {paper}
          </Link>
        )
      }
      paper={<FilePaper item={item} size="card" />}
      over={
        <>
          {line ? <PreviewFaces line={line} /> : null}
          {capsule ? <MarkCapsule marks={marks} /> : null}
        </>
      }
      pocket={
        <>
          <div className="flex min-w-0 items-start gap-1.5">
            {menu.open ? (
              <span className="mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand-700 text-white dark:bg-brand-400 dark:text-brand-950">
                <CheckIcon size={11} />
              </span>
            ) : null}
            {line?.changed ? <ChangedDot className="mt-1.5 max-sm:mt-[5px]" /> : null}
            {renaming ? (
              <span className="pointer-events-auto flex min-w-0 flex-1">
                <InlineRenameInput
                  initial={item.title}
                  file={item.kind === FILE_KIND}
                  ariaLabel={`Rename ${title}`}
                  onCommit={bits.commitRename}
                  onCancel={bits.cancelRename}
                  className={`min-w-0 flex-1 ${RENAME_INPUT}`}
                />
              </span>
            ) : (
              // The name is a link named by its words, as a list row's is, beside the sheet's "Open" link.
              <Link
                href={bits.href}
                data-file-title=""
                className={`pointer-events-auto line-clamp-2 min-w-0 flex-1 cursor-pointer break-words text-[13.5px] font-extrabold leading-[18px] tracking-[-0.02em] sm:text-[15px] sm:leading-5 ${
                  trashed
                    ? 'text-slate-600 dark:text-slate-300'
                    : 'text-[#17153a] dark:text-slate-100'
                }`}
              >
                {title}
              </Link>
            )}
            {renderItemMark ? (
              <span className="pointer-events-auto flex shrink-0">
                {renderItemMark(item, 'title')}
              </span>
            ) : null}
            {renaming ? null : (
              <span className="pointer-events-auto -my-1.5 flex shrink-0">
                <EllipsisTriggerButton
                  {...menu.triggerProps}
                  label={`Menu for ${title}`}
                  className={PRISM_MENU_BUTTON}
                />
              </span>
            )}
          </div>
          {line ? (
            <FileLineText
              line={line}
              wrap={item.trashedAt !== null}
              className="text-xs leading-4 sm:text-[12.5px] sm:leading-[18px]"
            />
          ) : (
            <span className="h-4 sm:h-[18px]" />
          )}
          {options.showAlone && item.archivedAlone ? (
            <span className="pointer-events-auto text-[11.5px] leading-4">
              <OnlyYou />
            </span>
          ) : null}
          {(options.showFolder && bits.place) || owner ? (
            <span className="pointer-events-auto flex min-w-0 items-center gap-1 text-[11.5px] leading-4 text-slate-600 dark:text-slate-300">
              {options.showFolder && bits.place ? <FolderChip {...bits.place} /> : null}
              {owner ? (
                <span data-file-owner="" className="min-w-0 truncate">
                  {options.showFolder && bits.place ? `· ${owner}` : owner}
                </span>
              ) : null}
            </span>
          ) : null}
          <CoinRow
            item={item}
            marks={marks}
            compact={false}
            capsule={capsule}
            back={back}
            extra={renderItemMark?.(item, 'time')}
          />
        </>
      }
    >
      {menu.open ? (
        <ItemMenu item={item} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </DogEar>
  );
});

export { SHOWN as FILE_MARKS_SHOWN, FilePaper, MarkCapsule };
