'use client';

// The ⋯ menu of the file shown (liveworkspace/docs/specs/006-media/file-viewer.md "What it shows"): a command menu in the
// page's own appearance, drawn inside the viewer so its focus stays with it.
import { useRef } from 'react';
import { MenuTreeContext, useClickOutside, useMenu } from '@liveworkspace/ui';
import { useLayer } from '../frame';
import type { Icon } from './glyphs';

export type MenuEntry = { label: string; icon: Icon; run: () => void; apart?: boolean };

export function MoreMenu({
  name,
  entries,
  trigger,
  onClose,
}: {
  name: string;
  entries: readonly MenuEntry[];
  trigger: HTMLElement | null;
  onClose: () => void;
}) {
  const { attach, surfaceProps, tree } = useMenu({
    onClose,
    trigger,
    label: `Actions for ${name}`,
  });
  const box = useRef<HTMLDivElement | null>(null);
  useLayer(true, onClose);
  useClickOutside(box, (e) => {
    // The trigger's own press closes it.
    if (!trigger?.contains(e.target as Node)) onClose();
  });
  return (
    <MenuTreeContext.Provider value={tree}>
      <div
        ref={(el) => {
          box.current = el;
          attach(el);
        }}
        {...surfaceProps}
        className="absolute right-2.5 top-[calc(62px+env(safe-area-inset-top,0px))] z-40 flex w-56 animate-fade-in flex-col rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg outline-none motion-reduce:animate-none sm:right-3 sm:top-[54px] dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
      >
        {entries.map(({ label, icon: Glyph, run, apart }) => (
          <div key={label} role="none" className={apart ? 'mt-1.5' : ''}>
            {apart ? (
              <div
                role="separator"
                className="mx-2 mb-1.5 border-t border-slate-200 dark:border-slate-700"
              />
            ) : null}
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                // Focus goes back to the ⋯ first: a dialog this opens then returns it there.
                trigger?.focus({ preventScroll: true });
                onClose();
                run();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-[13px] text-slate-700 outline-none transition-colors hover:bg-slate-100 focus-visible:bg-slate-100 motion-reduce:transition-none pointer-coarse:min-h-11 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800"
            >
              <span className="flex w-5 shrink-0 items-center justify-center text-slate-400">
                <Glyph size={16} aria-hidden />
              </span>
              {label}
            </button>
          </div>
        ))}
      </div>
    </MenuTreeContext.Provider>
  );
}
