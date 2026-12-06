// New File (extension.md "Toolbar popup"): one button at the popup's foot that opens a menu of the six apps, each
// with its mark, what it makes and its name, so the foot stays calm until someone wants to make something.
import { useEffect, useRef, useState } from 'react';
import type { AppName } from '@liveworkspace/sites';
import { APPS, appNoun } from '../shared/apps';
import { AppIcon, Wordmark } from '../ui/AppIcon';
import { Button } from '../ui/Button';
import { ChevronDownIcon, PlusIcon } from '../ui/icons';

/** Grid columns, for the arrow keys. */
const COLUMNS = 2;

export function NewMenu({ where, onPick }: { where: string; onPick: (app: AppName) => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    grid.current?.focus();
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const onKey = (e: React.KeyboardEvent) => {
    const last = APPS.length - 1;
    if (e.key === 'Tab') return setOpen(false);
    if (e.key === 'ArrowRight') setActive((a) => Math.min(a + 1, last));
    else if (e.key === 'ArrowLeft') setActive((a) => Math.max(a - 1, 0));
    else if (e.key === 'ArrowDown') setActive((a) => Math.min(a + COLUMNS, last));
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - COLUMNS, 0));
    else if (e.key === 'Enter' || e.key === ' ') onPick(APPS[active] as AppName);
    else if (e.key === 'Escape') setOpen(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div ref={root} className="relative">
      <Button
        tone="primary"
        icon={<PlusIcon />}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setActive(0);
          setOpen((o) => !o);
        }}
      >
        New File
        <ChevronDownIcon
          size={12}
          className={`-mr-0.5 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </Button>
      {open && (
        <div
          role="menu"
          aria-label="New file in"
          className="absolute right-0 bottom-full z-30 mb-2 w-[372px] origin-bottom-right animate-rise rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_24px_56px_-16px_rgba(15,23,42,0.45)] dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-baseline justify-between px-2 pt-1 pb-2">
            <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
              Make something new
            </span>
            <span className="truncate pl-3 text-[11px] text-slate-500 dark:text-slate-400">
              In {where}
            </span>
          </div>
          <div
            ref={grid}
            tabIndex={-1}
            onKeyDown={onKey}
            aria-activedescendant={`new-${APPS[active]}`}
            className="grid grid-cols-2 gap-1 outline-none"
          >
            {APPS.map((app, i) => (
              <button
                key={app}
                id={`new-${app}`}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => onPick(app)}
                onMouseMove={() => setActive(i)}
                className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                  i === active ? 'bg-slate-100 dark:bg-slate-800' : ''
                }`}
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white transition-transform dark:border-slate-700 dark:bg-slate-950 ${
                    i === active ? '-translate-y-px shadow-sm' : ''
                  }`}
                >
                  <AppIcon app={app} size={24} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                    {appNoun(app)}
                  </span>
                  <Wordmark name={app} className="block truncate text-[11px] font-medium" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
