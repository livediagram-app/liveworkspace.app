'use client';
// The window a Site Pictures row opens (docs/specs/040-publishing/publishing.md "Site Pictures"): beside the panel on a
// desktop, level with the section, and a sheet over it on a phone. Its header names it and says when the change is
// seen, with Help and close; its content scrolls inside.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { HeaderCloseWell, ResponsivePopover } from '@liveworkspace/ui';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import type { HelpArticleKey } from '@/lib/help-articles';

const WIDTH = 428;

export function PictureWindow({
  title,
  line,
  help,
  anchor,
  onClose,
  children,
}: {
  title: string;
  line: string;
  help: HelpArticleKey;
  /** The Site Pictures section, as wide as the panel: the window stands beside it. */
  anchor: HTMLElement | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const body = useRef<HTMLDivElement>(null);
  // Back from the image picker, which hands the focus to the panel behind as it closes: it belongs here.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = body.current;
      if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <ResponsivePopover
      open
      onClose={onClose}
      anchor={anchor}
      titleId={titleId}
      width={WIDTH}
      placement="side"
      bare
    >
      <div
        ref={body}
        tabIndex={-1}
        data-picture-window=""
        className="text-sm text-slate-900 outline-none dark:text-slate-100"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-4 sm:pt-5">
          <div className="min-w-0">
            <h3 id={titleId} className="text-lg font-bold text-slate-900 dark:text-slate-50">
              {title}
            </h3>
            <p className="text-[13px] text-slate-600 dark:text-slate-300">{line}</p>
          </div>
          <HeaderCloseWell
            help={<HelpArticleLink article={help} variant="header" />}
            closeLabel={`Close ${title}`}
            onClose={onClose}
          />
        </div>
        <div className="flex flex-col gap-5 px-5 pb-5">{children}</div>
      </div>
    </ResponsivePopover>
  );
}
