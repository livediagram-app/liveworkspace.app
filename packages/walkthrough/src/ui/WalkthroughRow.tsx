'use client';

// One walkthrough in the list (liveworkspace/docs/specs/006-media/walkthroughs.md "Each walkthrough's menu"; each canvas
// app's 012-collaboration/walkthroughs.md "In Tools"): the newest drawn large (`featured`), every older one a compact
// row, each led by its preview (WalkthroughPoster). Press it to play; its ⋯ menu renames it in place, shares a screen
// recording by a public link, and deletes it.

import type { WalkthroughSummary } from '@liveworkspace/media/walkthrough';
import { WALKTHROUGH_TITLE_MAX } from '@liveworkspace/media/walkthrough';
import {
  Chip,
  LinkIcon,
  PencilIcon,
  PublicLinkPopover,
  Spinner,
  TextInput,
  Tooltip,
  TrashIcon,
  formatRelativeTime,
  isComposingKey,
} from '@liveworkspace/ui';
import { EllipsisTriggerButton } from '@liveworkspace/workbench/components/primitives/EllipsisTriggerButton';
import {
  MenuActionRow,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { useRowMenu } from '@liveworkspace/workbench/components/primitives/useRowMenu';
import { useRef, useState, type ReactNode } from 'react';
import { CameraIcon, MicIcon, ScreenIcon } from './icons';
import { SHARE_DESCRIPTION, SHARE_TITLE, walkthroughShareUrl } from './share-link';
import { AuthorAvatar, WalkthroughPoster } from './WalkthroughPoster';

// What kind of recording it is, in words: the camera was on, a screen recording without it, or a replay from before.
function kindOf(w: WalkthroughSummary): { word: string; icon: ReactNode } {
  if (w.camera) return { word: 'Camera', icon: <CameraIcon size={12} /> };
  if (w.screen) return { word: 'Screen', icon: <ScreenIcon size={12} /> };
  return { word: 'Replay', icon: <MicIcon size={12} /> };
}

// An icon-only mark beside a compact row's title, named for screen readers and in a tooltip.
function Mark({
  label,
  brand = false,
  children,
}: {
  label: string;
  brand?: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <span
        role="img"
        aria-label={label}
        className={`shrink-0 ${brand ? 'text-brand-700 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400'}`}
      >
        {children}
      </span>
    </Tooltip>
  );
}

export function WalkthroughRow({
  walkthrough: w,
  now,
  loading,
  deleting,
  featured = false,
  poster,
  onPlay,
  onDelete,
  onRename,
  onShare,
}: {
  walkthrough: WalkthroughSummary;
  now: number;
  loading: boolean;
  deleting: boolean;
  // The list's newest, drawn large over its title (walkthroughs.md "In Tools").
  featured?: boolean;
  // Its poster frame as an object URL, or null (the menu's `poster`).
  poster: (id: string) => Promise<string | null>;
  onPlay: () => void;
  onDelete: (anchor: HTMLElement) => void;
  onRename: (title: string) => Promise<boolean>;
  onShare: (on: boolean) => Promise<WalkthroughSummary | null>;
}) {
  const by = w.mine ? 'You' : (w.author ?? 'Someone');
  const menu = useRowMenu({ disabled: !w.canDelete });
  const rowRef = useRef<HTMLLIElement>(null);
  const [renaming, setRenaming] = useState(false);
  // The public link popover's anchor while it is open: the row, taken from its ref as Share is pressed.
  const [shareAnchor, setShareAnchor] = useState<HTMLElement | null>(null);
  const run = (fn: () => void) => () => {
    menu.close();
    fn();
  };
  const when = loading ? 'Opening…' : formatRelativeTime(now - w.createdAt);
  const rename = (
    <RenameField title={w.title} onDone={() => setRenaming(false)} onRename={onRename} />
  );
  const ellipsis =
    w.canDelete && !renaming ? (
      <EllipsisTriggerButton
        {...menu.triggerProps}
        label={`Menu for ${w.title}`}
        size="lg"
        reveal={!featured}
        className={`!h-7 !w-7 shrink-0 rounded-md [@media(hover:none)]:opacity-100 ${
          featured
            ? // The newest's ⋯ is always there, boxed, as the design draws it.
              '!bg-slate-100 ring-1 ring-inset ring-slate-200 hover:!bg-slate-200 dark:!bg-slate-800 dark:ring-slate-700 dark:hover:!bg-slate-700'
            : 'mr-2 hover:!bg-slate-200/70 dark:hover:!bg-slate-700'
        }`}
      />
    ) : null;
  const kind = kindOf(w);

  return (
    <li
      ref={rowRef}
      onContextMenu={menu.onContextMenu}
      data-walkthrough-row={featured ? 'featured' : 'row'}
      className={`${featured ? 'px-3 pb-1 pt-3' : 'px-1.5'} transition-opacity duration-short motion-reduce:transition-none ${
        deleting ? 'opacity-50' : ''
      }`}
    >
      {featured ? (
        <>
          <button
            type="button"
            data-play=""
            onClick={onPlay}
            disabled={deleting}
            aria-label={`Play ${w.title}`}
            className="group block w-full cursor-pointer rounded-xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <WalkthroughPoster walkthrough={w} load={poster} featured loading={loading}>
              <Chip className="absolute left-2.5 top-2.5 bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                Newest
              </Chip>
              <Chip
                icon={<AuthorAvatar name={w.author} size={22} />}
                className="absolute bottom-2.5 left-2.5 max-w-[60%] gap-1.5 bg-slate-950/60 py-[3px] pl-[3px] pr-2.5 text-[12px] font-medium text-white"
              >
                <span className="truncate">{by}</span>
              </Chip>
            </WalkthroughPoster>
          </button>
          <div className="mt-2.5 flex items-start gap-2 pl-0.5">
            {/* The title and its line play it too, for a pointer; the keyboard's stop is the preview's button. */}
            <div
              className={`flex min-w-0 flex-1 flex-col gap-1.5 ${renaming || deleting ? '' : 'cursor-pointer'}`}
              onClick={renaming || deleting ? undefined : onPlay}
            >
              {renaming ? (
                rename
              ) : (
                <p className="line-clamp-2 text-[15px] font-semibold leading-5 text-slate-900 dark:text-slate-50">
                  {w.title}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500 dark:text-slate-400">
                <span className="mr-1">{when}</span>
                <Chip
                  radius="sm"
                  icon={kind.icon}
                  className="h-5 rounded-md bg-slate-100 px-[7px] text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {kind.word}
                </Chip>
                {w.shareCode ? (
                  <Chip
                    radius="sm"
                    icon={<LinkIcon size={12} />}
                    className="h-5 rounded-md bg-brand-50 px-[7px] text-[11px] font-medium text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"
                  >
                    Public Link
                  </Chip>
                ) : null}
              </div>
            </div>
            {ellipsis}
          </div>
        </>
      ) : (
        // One item: the ⋯ sits inside its hover box, at its end, never beside it (owner, 2026-11-17).
        <div
          className={`group flex items-center gap-1 rounded-[10px] transition-colors duration-short motion-reduce:transition-none ${
            renaming
              ? ''
              : 'hover:bg-slate-50 has-[[aria-expanded=true]]:bg-slate-50 dark:hover:bg-slate-800 dark:has-[[aria-expanded=true]]:bg-slate-800'
          }`}
        >
          {renaming ? (
            <div className="flex min-w-0 flex-1 items-center gap-3 px-2 py-[7px]">
              <WalkthroughPoster walkthrough={w} load={poster} />
              {rename}
            </div>
          ) : (
            <button
              type="button"
              data-play=""
              onClick={onPlay}
              disabled={deleting}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[10px] px-2 py-[7px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
            >
              <WalkthroughPoster walkthrough={w} load={poster} loading={loading} />
              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-[13px] font-semibold leading-[18px] text-slate-900 dark:text-slate-100">
                    {w.title}
                  </span>
                  {w.camera ? (
                    <Mark label="Camera on">
                      <CameraIcon size={13} />
                    </Mark>
                  ) : w.screen ? (
                    <Mark label="Screen recording">
                      <ScreenIcon size={13} />
                    </Mark>
                  ) : null}
                  {w.screen ? null : (
                    <Mark label="Replay">
                      <MicIcon size={13} />
                    </Mark>
                  )}
                  {w.shareCode ? (
                    <Mark label="Public link on" brand>
                      <LinkIcon size={13} />
                    </Mark>
                  ) : null}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-slate-500 dark:text-slate-400">
                  <AuthorAvatar name={w.author} size={16} />
                  <span className="truncate">
                    {by}
                    {' · '}
                    {when}
                  </span>
                </span>
              </span>
            </button>
          )}
          {ellipsis}
        </div>
      )}
      {menu.open ? (
        <PortalMenu
          anchor={menu.triggerRef.current}
          onClose={menu.close}
          label={`Actions for ${w.title}`}
        >
          <MenuActionRow
            plain
            label="Rename"
            icon={<PencilIcon size={14} />}
            onClick={run(() => setRenaming(true))}
          />
          {w.screen ? (
            <MenuActionRow
              plain
              label="Share"
              icon={<LinkIcon size={14} />}
              onClick={() => {
                menu.close();
                setShareAnchor(rowRef.current);
              }}
            />
          ) : null}
          <MenuActionRow
            plain
            label="Delete"
            icon={<TrashIcon size={14} />}
            onClick={() => {
              menu.close();
              if (rowRef.current) onDelete(rowRef.current);
            }}
          />
        </PortalMenu>
      ) : null}
      <PublicLinkPopover
        open={shareAnchor !== null}
        anchor={shareAnchor}
        url={w.shareCode ? walkthroughShareUrl(w.shareCode) : null}
        title={SHARE_TITLE}
        description={SHARE_DESCRIPTION}
        onShare={async (on) => (await onShare(on)) !== null}
        onClose={() => setShareAnchor(null)}
      />
    </li>
  );
}

function RenameField({
  title,
  onRename,
  onDone,
}: {
  title: string;
  onRename: (title: string) => Promise<boolean>;
  onDone: () => void;
}) {
  const [value, setValue] = useState(title);
  const [saving, setSaving] = useState(false);
  const done = useRef(false);
  const commit = () => {
    if (done.current) return;
    done.current = true;
    const next = value.trim();
    // Blank or unchanged keeps the old name.
    if (!next || next === title) return onDone();
    setSaving(true);
    void onRename(next).finally(onDone);
  };
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2" data-keeps-escape="">
      <TextInput
        aria-label="Walkthrough name"
        value={value}
        maxLength={WALKTHROUGH_TITLE_MAX}
        disabled={saving}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (isComposingKey(e)) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            // Escape cancels here, and goes no further (Tools would step back).
            e.preventDefault();
            e.nativeEvent.stopImmediatePropagation();
            done.current = true;
            onDone();
          }
        }}
        className="min-w-0 flex-1"
      />
      {saving ? <Spinner size={14} /> : null}
    </div>
  );
}
