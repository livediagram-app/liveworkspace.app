'use client';

// What rises over the phone's viewer (liveworkspace/docs/specs/006-media/file-viewer.md "What it shows"): Details, and a
// PDF's Pages. The viewer's own dark, over a dimmed stage; Escape, a press above it and its X close it, and Tab stays in
// it while it is open.
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { HeaderCloseWell, trapTab } from '@liveworkspace/ui';
import { useFrame, useLayer } from '../frame';

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const heading = useId();
  const sheet = useRef<HTMLDivElement>(null);
  const { sheets, cover } = useFrame();
  useLayer(true, onClose);
  useEffect(() => {
    if (!sheets) return;
    const from = document.activeElement;
    sheet.current?.focus({ preventScroll: true });
    const uncover = cover();
    return () => {
      uncover();
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    };
  }, [sheets, cover]);
  if (!sheets) return null;
  return createPortal(
    <div className="absolute inset-0 z-30 flex flex-col justify-end">
      <div
        aria-hidden
        data-sheet-scrim=""
        onClick={onClose}
        className="absolute inset-0 animate-fade-in bg-slate-950/70 motion-reduce:animate-none"
      />
      <div
        ref={sheet}
        role="dialog"
        aria-labelledby={heading}
        tabIndex={-1}
        onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => trapTab(e.nativeEvent, e.currentTarget)}
        className="relative flex max-h-[80%] animate-sheet-up flex-col rounded-t-3xl border-t border-white/15 bg-slate-900 pb-[env(safe-area-inset-bottom,0px)] text-white outline-none motion-reduce:animate-fade-in"
      >
        <div className="flex h-14 shrink-0 items-center pl-5 pr-2">
          <h3 id={heading} className="m-0 flex-1 text-[15px] font-semibold">
            {title}
          </h3>
          <HeaderCloseWell closeLabel={`Close ${title}`} onClose={onClose} tone="dark" />
        </div>
        {children}
      </div>
    </div>,
    sheets,
  );
}
