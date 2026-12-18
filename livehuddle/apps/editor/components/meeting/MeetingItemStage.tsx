'use client';

// The call's item in a Meeting (docs/specs/012-collaboration/calls-from-items.md "The item in a Meeting", Work Tracker
// 1937): pinned, it takes the main stage as a shared screen does, its live read-only frame opened with the viewer's own
// access and taking the pointer, under a bar with the app's logo, its name, Open Item and Unpin; the people's tiles in
// a strip beside it (below on a phone). Unpinned, or while a screen is shared, it is a tile the size of a person's:
// its logo, its name and its app, with Pin and Open Item.
import { memo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { AppBrandMark, Button, lucideGlyph } from '@livehuddle/ui';
import {
  lucideExternalLink,
  lucideLock,
  lucideMaximize2,
  lucideMinimize2,
  lucideRefreshCw,
} from '@liveworkspace/icons/lucide';
import { useLiveEmbedFrame } from '@liveworkspace/workbench/components/live-embed/useLiveEmbedFrame';
import { RequestAccessButton } from '@liveworkspace/workbench/components/request-access/RequestAccessButton';
import { useDeferredAuth } from '@liveworkspace/workbench/components/providers/deferred-auth';
import { openCallItem } from '@/components/item-call/CallItemCard';
import { SCREEN_FRAME_SANDBOX } from '@/components/canvas/collab/ScreenFileFace';
import { screenWords } from '@/components/canvas/collab/screen-words';
import type { MeetingItem } from '@/lib/meeting/meeting-item';

const OpenGlyph = lucideGlyph(lucideExternalLink, 15);
const UnpinGlyph = lucideGlyph(lucideMinimize2, 15);
const PinGlyph = lucideGlyph(lucideMaximize2, 14);
const LockGlyph = lucideGlyph(lucideLock, 22);
const RetryGlyph = lucideGlyph(lucideRefreshCw, 14);

export const OPEN_ITEM = 'Open Item';
export const UNPIN_ITEM = 'Unpin';
export const PIN_ITEM = 'Pin';

const NEVER_CHANGES = () => () => {};
// Inside a frame of its own (an embed), frames never nest.
const isFramed = () => window.parent !== window;

/** The item on the main stage, the people's tiles (`children`) in the strip beside it. */
export function MeetingItemStage({
  item,
  phone,
  onUnpin,
  children,
}: {
  item: MeetingItem;
  phone: boolean;
  onUnpin: () => void;
  children: ReactNode;
}) {
  return (
    <div
      data-meeting-item-stage=""
      className={`flex min-h-0 flex-1 gap-3 ${phone ? 'flex-col' : 'flex-row'}`}
    >
      <figure
        aria-label={`${item.title}, pinned`}
        className={`relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-300/70 dark:bg-slate-900 dark:ring-slate-700/70 ${
          phone ? 'min-h-[40dvh]' : 'min-h-0'
        }`}
      >
        <figcaption className="flex h-11 shrink-0 items-center gap-2 border-b border-slate-200 px-3 dark:border-slate-800">
          <AppBrandMark app={item.live.app} className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
            <bdi>{item.title}</bdi>
          </span>
          <Button
            variant="ghost"
            size="xs"
            data-meeting-item-open=""
            onClick={() => openCallItem(item.call)}
            aria-label={OPEN_ITEM}
            className="pointer-coarse:min-h-11"
          >
            <OpenGlyph />
            <span className="hidden sm:inline">{OPEN_ITEM}</span>
          </Button>
          <Button
            variant="ghost"
            size="xs"
            data-meeting-item-unpin=""
            onClick={onUnpin}
            aria-label={UNPIN_ITEM}
            className="pointer-coarse:min-h-11"
          >
            <UnpinGlyph />
            <span className="hidden sm:inline">{UNPIN_ITEM}</span>
          </Button>
        </figcaption>
        <ItemFrame item={item} />
      </figure>
      <ul
        aria-label="People in this meeting"
        className={`flex shrink-0 gap-3 overflow-auto ${
          phone ? 'flex-row pb-1' : 'w-56 flex-col pr-1'
        }`}
      >
        {children}
      </ul>
    </div>
  );
}

// The item's own read-only frame, with the viewer's access; why there is none, where there is none. Memoised: the
// Meeting view draws again on every voice level, and the frame never needs to.
const ItemFrame = memo(function ItemFrame({ item }: { item: MeetingItem }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const nested = useSyncExternalStore(NEVER_CHANGES, isFramed, () => true);
  const frame = useLiveEmbedFrame({
    item: item.live,
    active: !nested,
    hostName: 'livehuddle',
    frameRef,
  });
  const { isSignedIn } = useDeferredAuth();
  const live = frame.state === 'live';
  const words = screenWords;
  return (
    <div data-meeting-item-frame={frame.state} className="relative min-h-0 flex-1">
      {live ? (
        <iframe
          ref={frameRef}
          src={frame.src}
          title={item.title}
          sandbox={SCREEN_FRAME_SANDBOX}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 h-full w-full border-0 bg-white transition-opacity duration-200 motion-reduce:transition-none dark:bg-slate-900 ${
            frame.ready ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : null}
      {nested ? (
        <Centre>
          <ItemCard item={item} />
        </Centre>
      ) : frame.state === 'loading' || frame.state === 'idle' || (live && !frame.ready) ? (
        <Centre>
          <AppBrandMark app={item.live.app} spinning className="size-10" />
          <span role="status" className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {words.opening(item.title)}
          </span>
        </Centre>
      ) : frame.state === 'no-access' ? (
        <Centre>
          <span className="text-slate-500 dark:text-slate-400">
            <LockGlyph />
          </span>
          <p role="status" className="text-base font-semibold">
            {words.noAccessTitle(item.title)}
          </p>
          <p className="max-w-[26rem] text-sm text-slate-600 dark:text-slate-400">
            {words.noAccessLine}
          </p>
          {isSignedIn ? <RequestAccessButton itemId={item.live.itemId} /> : null}
        </Centre>
      ) : frame.state === 'gone' ? (
        <Centre>
          <p role="status" className="text-base font-semibold">
            {words.goneTitle}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{words.goneLine}</p>
        </Centre>
      ) : frame.state === 'failed' ? (
        <Centre>
          <p role="status" className="text-base font-semibold">
            {words.failedTitle(item.title)}
          </p>
          <Button variant="secondary" size="sm" onClick={frame.retry}>
            <RetryGlyph />
            {words.tryAgain}
          </Button>
        </Centre>
      ) : null}
    </div>
  );
});

function Centre({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <div className="flex max-w-[30rem] flex-col items-center gap-2 text-center">{children}</div>
    </div>
  );
}

// Which item: its logo, its name and its app (the still a frame never replaces).
function ItemCard({ item }: { item: MeetingItem }) {
  return (
    <>
      <AppBrandMark app={item.live.app} className="size-10 shrink-0" />
      <span className="line-clamp-2 max-w-full text-sm font-semibold break-words">
        <bdi>{item.title}</bdi>
      </span>
      <span className="text-xs text-slate-600 dark:text-slate-400">
        {screenWords.appOf(item.live.app)}
      </span>
    </>
  );
}

/** The item as a tile the size of a person's: unpinned, or while a screen holds the stage (no Pin then). */
export const MeetingItemTile = memo(function MeetingItemTile({
  item,
  onPin,
  className = '',
}: {
  item: MeetingItem;
  onPin?: () => void;
  className?: string;
}) {
  return (
    <li
      data-meeting-tile="item"
      aria-label={item.title}
      className={`relative flex aspect-video min-h-0 w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-slate-300/70 dark:bg-slate-900 dark:ring-slate-700/70 ${className}`}
    >
      <ItemCard item={item} />
      <span className="mt-1 flex items-center gap-1">
        {onPin ? (
          <Button
            variant="ghost"
            size="xs"
            data-meeting-item-pin=""
            onClick={onPin}
            className="pointer-coarse:min-h-11"
          >
            <PinGlyph />
            {PIN_ITEM}
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="xs"
          data-meeting-item-open=""
          onClick={() => openCallItem(item.call)}
          className="pointer-coarse:min-h-11"
        >
          <OpenGlyph />
          {OPEN_ITEM}
        </Button>
      </span>
    </li>
  );
});
