'use client';

// The kits to choose from (liveworkspace/docs/specs/010-site/site.md "Start a Project"): one poster card per kit, in
// the catalogue's order, as one radio group the arrows walk. A card opens with its files' picture (KitFileArt), then
// its title and tick, its line, and a foot of its parts' app logos and how many files; the parts' names are read out.
// Four across from lg, two by two from sm, and on a phone a row that swipes, with dots marking the chosen kit.
import type { KeyboardEvent } from 'react';
import { KITS as ALL_KITS, type KitId } from '@liveworkspace/index-client';
import { isListedApp } from '@liveworkspace/sites';

// The kits the page offers: each whose every part's app is listed in this build's environment, so a kit that makes
// something in an app held there (Website Build's livesites Site, in production) is not offered.
export const KITS = ALL_KITS.filter((kit) => kit.parts.every((part) => isListedApp(part.app)));
import { BrandMark } from '@liveworkspace/brand';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideCheck } from '@liveworkspace/icons/lucide';
import { KitFileArt } from './KitFileArt';
import { appName, filesLine } from './kit-words';

const CheckGlyph = lucideGlyph(lucideCheck, 14);

export function KitCards({
  value,
  onChange,
  disabled = false,
}: {
  value: KitId;
  onChange: (kit: KitId) => void;
  disabled?: boolean;
}) {
  const index = KITS.findIndex((k) => k.id === value);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    let to: number | null = null;
    if (e.key in step) to = (index + step[e.key]! + KITS.length) % KITS.length;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = KITS.length - 1;
    if (to === null) return;
    e.preventDefault();
    const next = KITS[to]!.id;
    onChange(next);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-kit="${next}"]`)?.focus();
  };
  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Kit"
        onKeyDown={disabled ? undefined : onKeyDown}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:p-0 lg:grid-cols-4"
      >
        {KITS.map((kit) => {
          const on = kit.id === value;
          return (
            <button
              key={kit.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-disabled={disabled || undefined}
              tabIndex={on ? 0 : -1}
              data-kit={kit.id}
              onClick={() => {
                if (!disabled) onChange(kit.id);
              }}
              className={`group relative flex w-[78%] shrink-0 cursor-pointer snap-center flex-col overflow-hidden rounded-2xl border bg-white text-left transition-[border-color,box-shadow] duration-micro outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 aria-disabled:cursor-default sm:w-auto dark:bg-slate-900 dark:focus-visible:ring-brand-400 dark:focus-visible:ring-offset-slate-950 ${
                on
                  ? 'border-brand-700 shadow-md ring-1 ring-brand-700 dark:border-brand-400 dark:ring-brand-400'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <KitFileArt kit={kit} />
              <span className="flex flex-1 flex-col gap-1.5 p-4 sm:p-5">
                <span className="flex items-start justify-between gap-3">
                  <span className="text-base font-semibold text-slate-900 dark:text-white">
                    {kit.title}
                  </span>
                  <span
                    aria-hidden
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-micro ${
                      on
                        ? 'bg-brand-700 text-white dark:bg-brand-400 dark:text-slate-950'
                        : 'border border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {on ? <CheckGlyph /> : null}
                  </span>
                </span>
                <span className="text-sm text-slate-600 dark:text-slate-400">{kit.summary}</span>
                <span className="sr-only">
                  {kit.parts.map((part) => `${part.name} in ${appName(part.app)}`).join(', ')}
                </span>
                <span className="mt-auto flex items-center justify-between gap-3 pt-3">
                  <span aria-hidden className="flex gap-1.5">
                    {kit.parts.map((part) => (
                      <BrandMark key={part.slot} app={part.app} className="size-5" />
                    ))}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {filesLine(kit)}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div aria-hidden className="mt-1 flex justify-center gap-1.5 sm:hidden">
        {KITS.map((kit) => (
          <span
            key={kit.id}
            className={`h-1.5 rounded-full transition-[width,background-color] duration-micro ${
              kit.id === value
                ? 'w-4 bg-slate-900 dark:bg-white'
                : 'w-1.5 bg-slate-300 dark:bg-slate-700'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
