'use client';

// The viewer's top bar (liveworkspace/docs/specs/006-media/file-viewer.md "What it shows"): the file's sign, name and place,
// the shown view's own tools (a slot it fills), Share and the download, and the Help, ⋯ and close pill. A phone keeps the
// name over the place, and the pill: the rest is its bottom bar's.
import type { ReactNode, Ref } from 'react';
import { fileGlyph } from '@liveworkspace/files';
import { HeaderCloseWell, HeaderMenuButton } from '@liveworkspace/ui';
import type { ViewerLayout } from '../layout';
import type { ViewerFile } from '../types';
import { downloadWord } from '../words';
import { Rule, Tool } from './controls';
import { DownloadIcon, EyeIcon, FILE_ICONS, ShareIcon } from './glyphs';

export function TopBar({
  file,
  place,
  layout,
  toolsRef,
  hasTools,
  onShare,
  onDownload,
  help,
  menuOpen,
  menuRef,
  onMenu,
  onClose,
}: {
  file: ViewerFile;
  /** "2 of 7"; null for one file. */
  place: string | null;
  layout: ViewerLayout;
  toolsRef: Ref<HTMLDivElement>;
  /** A hairline follows the shown view's tools. */
  hasTools: boolean;
  onShare: (() => void) | undefined;
  onDownload: (() => void) | undefined;
  help: ReactNode;
  menuOpen: boolean;
  /** Absent entries: no ⋯. */
  menuRef: Ref<HTMLButtonElement>;
  onMenu: (() => void) | undefined;
  onClose: () => void;
}) {
  const Sign = FILE_ICONS[fileGlyph(file.name, file.file.group)];
  const viewOnly = file.access === 'view';
  const pill = (
    <HeaderCloseWell
      tone="dark"
      help={help}
      onClose={onClose}
      menu={
        onMenu ? (
          <HeaderMenuButton
            ref={menuRef}
            label="More for This File"
            onClick={onMenu}
            expanded={menuOpen}
          />
        ) : undefined
      }
    />
  );
  if (layout.phone)
    return (
      <header className="flex shrink-0 items-center gap-2 border-b border-white/10 pl-4 pr-2.5 pt-[env(safe-area-inset-top,0px)]">
        <div className="flex h-16 min-w-0 flex-1 flex-col justify-center">
          <h2 className="m-0 truncate text-[15px] font-semibold leading-5">{file.name}</h2>
          {viewOnly || place ? (
            <p className="m-0 flex items-center gap-1.5 text-xs leading-4 text-white/65">
              {viewOnly ? (
                <>
                  <EyeIcon aria-hidden />
                  {place ? 'View only ·' : 'View only'}
                </>
              ) : null}
              {place ? <span className="tabular-nums">{place}</span> : null}
            </p>
          ) : null}
        </div>
        {pill}
      </header>
    );
  const named = !layout.tablet;
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-white/10 pl-5 pr-3">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Sign aria-hidden className="shrink-0 text-white/65" />
        <h2 className="m-0 truncate text-[14px] font-semibold">{file.name}</h2>
        {place ? (
          <span aria-hidden className="shrink-0 text-[12px] tabular-nums text-white/65">
            {place}
          </span>
        ) : null}
        {viewOnly ? (
          <span className="ml-1 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-medium">
            <EyeIcon aria-hidden />
            <span className="text-optical-line">View Only</span>
          </span>
        ) : null}
      </div>
      <div ref={toolsRef} className="contents" />
      {hasTools ? <Rule /> : null}
      {onShare ? <Tool icon={ShareIcon} label="Share" named={named} onClick={onShare} /> : null}
      {onDownload ? (
        <Tool icon={DownloadIcon} label={downloadWord(file)} named={named} onClick={onDownload} />
      ) : null}
      <span className="ml-2">{pill}</span>
    </header>
  );
}
