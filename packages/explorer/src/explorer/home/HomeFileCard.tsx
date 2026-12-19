'use client';

// Home's file card (one-explorer.md "Recent" and "The file card: a dog-ear sheet", Work Tracker 1876): the Explorer's
// dog-ear sheet, compact, as Pinned's tiles draw it, for Recent's grid and a Folder widget's. The same parts as the
// file card (FileCard.tsx): the sheet in its app's light, its preview, the faces on its corner, the brand dot, the
// line and the coin row of quiet marks. What Home adds: the red Live mark on the preview's other corner, the card's
// own words for the line (Recent's "Opened 2 hours ago · My Work"), and the pin button at the coin row's end.
//
// It asks nothing of its own: the marks and the line come from the list read and the pins store (useFileFacts), and
// its one blur is the pocket's, under the folder card's budget (usePrismFrost, in DogEar).

import { memo, type ReactNode } from 'react';
import type { ShownItem } from '../../data/overlay';
import { useNow } from '../../time';
import { EllipsisTriggerButton } from '../../ui/RowMenu';
import { CheckIcon } from '../../ui/icons';
import { DOG_EAR_OPEN, DogEar, FILE_MARKS_SHOWN, FilePaper, PreviewFaces } from '../FileCard';
import { AppCoin, ChangedDot, FileLineText, MarkCoin, useFileFacts } from '../FileMarks';
import { PRISM_MENU_BUTTON } from '../FolderPrism';
import { ItemMenu } from '../menus';
import {
  HomeItemName,
  ItemLine,
  LiveMark,
  PinButton,
  useHomeItem,
  type LiveInfo,
} from './HomeItem';

/** The name's type on a compact sheet: Pinned's tile and this card's. */
export const COMPACT_NAME =
  'text-[13.5px] font-extrabold leading-[18px] tracking-[-0.02em] text-[#17153a] dark:text-slate-100';

export const HomeFileCard = memo(function HomeFileCard({
  item,
  words,
  live = null,
  pin = false,
}: {
  item: ShownItem;
  /** The card's own line from where the item lives (Recent's "Opened 2 hours ago · My Work"); the file card's line
   *  where it is left out. */
  words?: (place: string | null) => string;
  /** Its live call, or someone else's edit just now: the red Live mark on the preview's corner. */
  live?: LiveInfo | null;
  /** The pin button at the coin row's end, which says Pinned itself (so the Pinned mark is left out). */
  pin?: boolean;
}) {
  const handle = useHomeItem(item);
  const { Link, bits, title, menu, renaming } = handle;
  const now = useNow();
  const facts = useFileFacts(item);
  const line = facts.line;
  const marks = pin ? facts.marks.filter((mark) => mark.key !== 'pinned') : facts.marks;
  const shown = marks.slice(0, FILE_MARKS_SHOWN.compact);
  const more = marks.length - shown.length;
  // The file card's line wins when it says who: someone else changed it since you looked, or people are in it now.
  const says: ReactNode =
    line && (words === undefined || line.live || line.changed) ? (
      <FileLineText line={line} className="text-xs leading-4" />
    ) : words !== undefined ? (
      <ItemLine>{words(bits.place?.label ?? null)}</ItemLine>
    ) : (
      <span className="h-4" />
    );
  return (
    <DogEar
      attrs={{
        'data-item-card': item.id,
        'data-home-card': '',
        // The pin button shows on the card's hover, as it did.
        className: 'group',
        onContextMenu: menu.onContextMenu,
        ...handle.drag,
      }}
      app={item.app}
      size="compact"
      selected={menu.open}
      ghost={handle.drag.draggable ? `${title} was here` : undefined}
      opener={(paper) =>
        renaming ? (
          <span className={DOG_EAR_OPEN}>{paper}</span>
        ) : (
          <Link href={bits.href} aria-label={title} className={DOG_EAR_OPEN} data-prism-open="">
            {paper}
          </Link>
        )
      }
      paper={<FilePaper item={item} size="compact" />}
      over={
        <>
          {line ? <PreviewFaces line={line} small /> : null}
          {live && now ? (
            <span className="lw-dogear-corner left-[calc(var(--pad)+6px)]">
              <LiveMark live={live} now={now} />
            </span>
          ) : null}
        </>
      }
      pocket={
        <>
          <div className="flex min-w-0 items-center gap-1.5">
            {menu.open ? (
              <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand-700 text-white dark:bg-brand-400 dark:text-brand-950">
                <CheckIcon size={11} />
              </span>
            ) : null}
            {line?.changed ? <ChangedDot /> : null}
            <span className={`flex min-w-0 flex-1 ${renaming ? 'pointer-events-auto' : ''}`}>
              <HomeItemName handle={handle} item={item} className={COMPACT_NAME} />
            </span>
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
          {says}
          <div
            data-file-coins=""
            className="pointer-events-auto mt-auto flex min-w-0 items-center gap-1 pt-1.5"
          >
            <AppCoin item={item} />
            {shown.map((mark) => (
              <MarkCoin key={mark.key} mark={mark} />
            ))}
            {more > 0 ? (
              <span
                data-file-marks-more={more}
                className="ml-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >{`+${more}`}</span>
            ) : null}
            <span className="flex-1" />
            {pin ? (
              <span className="mr-1 flex">
                <PinButton item={item} />
              </span>
            ) : null}
          </div>
        </>
      }
    >
      {menu.open ? (
        <ItemMenu item={item} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </DogEar>
  );
});
