'use client';

// The Explorer's search box (liveworkspace/docs/specs/010-site/site.md "The Explorer", Search; Work Tracker 1574): a
// launcher of the host's Search panel, drawn as the search field always was ("Search your work"). It searches nothing
// itself. A click or a tap opens the panel, and so do Enter and typing once Tab has reached it (Tab alone only focuses
// it). The box is a real field, so a tap focuses it inside the tap and iOS raises its keyboard; the panel then takes
// the focus, and any words typed meanwhile, from it (search/handoff.ts). Two sizes, as livediagram draws its field:
// the header's bar, and Home's hero, drawn large with New inside its end. Without the host's `onOpenSearch` it is not
// drawn.

import { useMemo, useRef, type ChangeEvent, type KeyboardEvent, type ReactNode } from 'react';
import type { LensContext } from '../lens';
import { APP_KINDS } from '@liveworkspace/index-client';
import { isComposingKey } from '@liveworkspace/ui';
import { SearchIcon } from '../ui/icons';
import { lensViewOf } from '../views';
import { holdSearchFocus } from '../search/handoff';
import { isSearchChord } from '../search/useSearchShortcut';
import { useExplorer } from './context';
import { useHostExtras } from './host';

const SIZES = {
  // Below `sm` (640px), beside the scope chip and the account menu, the bar is its glyph alone in a square: what room is
  // left showed only a clipped "Searc" on a phone, "Sea" in a 450px window (Work Tracker 1607), or at 320px squeezed the
  // box narrower than its glyph. The field still covers the
  // square, unseen, so a tap lands on it and iOS raises its keyboard as before. The bar is never wider than its slot
  // (`max-w-full`), and the host's slot is a `search` container: narrower than the square, the bar leaves the header
  // and the bottom bar's Search opens the panel. So it never lies over its neighbours, whatever they measure (Work
  // Tracker 1786: fixed widths of 360px and 375px let it sit over Product once the Which apps switch joined the row).
  // A host header with more on its right (liveworkspace.app's Explorer in no app, with the site's Product and Support
  // menus) marks itself `data-compact-search`: there the square holds up to `lg` (1024px), as a 256px box at 640 to
  // 1023px ran under the menus.
  bar: {
    wrap: 'relative w-full max-w-full max-sm:ml-auto max-sm:w-9 @max-[2.25rem]/search:hidden sm:w-64 lg:w-[22rem] [[data-compact-search]_&]:max-lg:ml-auto [[data-compact-search]_&]:max-lg:w-9',
    box: 'h-9 gap-1.5 rounded-lg border border-slate-300 bg-white pl-2.5 pr-1 text-sm max-sm:justify-center max-sm:gap-0 max-sm:px-0 [[data-compact-search]_&]:max-lg:justify-center [[data-compact-search]_&]:max-lg:gap-0 [[data-compact-search]_&]:max-lg:px-0 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/40 dark:border-slate-600 dark:bg-slate-900',
    glyph: 14,
    input:
      'text-sm max-sm:absolute max-sm:inset-0 max-sm:opacity-0 [[data-compact-search]_&]:max-lg:absolute [[data-compact-search]_&]:max-lg:inset-0 [[data-compact-search]_&]:max-lg:opacity-0',
  },
  hero: {
    wrap: 'relative w-full',
    box: 'h-[60px] gap-3 rounded-[18px] border-2 border-brand-200 bg-white pl-[18px] pr-2 text-base shadow-[0_0_0_6px_color-mix(in_oklab,var(--color-brand-300)_22%,transparent),0_18px_40px_-20px_color-mix(in_oklab,var(--color-brand-600)_45%,transparent)] focus-within:border-brand-400 dark:border-brand-400/40 dark:bg-slate-800 dark:shadow-[0_0_0_6px_color-mix(in_oklab,var(--color-brand-400)_12%,transparent)] dark:focus-within:border-brand-400',
    glyph: 18,
    input: 'text-base',
  },
} as const;

type SearchFieldSize = keyof typeof SIZES;

/** The lens's parsing context for the view on screen. */
export function useLensContext(): LensContext {
  const { view, teams, lensTemplates, lensModes, only } = useExplorer();
  const kind = lensViewOf(view.kind) ?? 'aggregate';
  // Held to the host's own app (the header's Which apps), a list offers no Opens in chip.
  const oneApp = only ? APP_KINDS[only] : null;
  // Offline's list keeps no template, maker or mode, so it offers no chip for them.
  const local = view.kind === 'offline';
  return useMemo(
    () => ({
      view: kind,
      teams: teams.map((t) => ({ id: t.id, name: t.name })),
      templates: lensTemplates,
      modes: lensModes,
      oneApp,
      local,
    }),
    [kind, teams, lensTemplates, lensModes, oneApp, local],
  );
}

// The chord beside the bar's words, on a screen with a keyboard and room for it.
const shortcutLabel = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';

export function SearchField({
  size = 'bar',
  trailing,
  className,
}: {
  size?: SearchFieldSize;
  /** A control inside the field's end (the hero's New). */
  trailing?: ReactNode;
  className?: string;
}) {
  const { openSearch, prepareSearch } = useHostExtras();
  const field = useRef<HTMLInputElement>(null);
  // No panel to open: no box, though what stands in its end (the hero's New) still does.
  if (!openSearch) return trailing ? <div className="flex">{trailing}</div> : null;
  const look = SIZES[size];
  // The tap (or key) that opens the panel holds the focus here until the panel's field takes it (handoff.ts).
  const open = () => {
    holdSearchFocus(field.current);
    openSearch();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Cmd/Ctrl+K here too: the page's chord stands aside in a field, and this one is a launcher (focus comes back to
    // it when the panel closes).
    if (isSearchChord(e.nativeEvent)) {
      e.preventDefault();
      open();
      return;
    }
    // An input method's Enter confirms its word first (design-principles.md).
    if (isComposingKey(e) || e.key !== 'Enter') return;
    e.preventDefault();
    open();
  };
  // Typing (or a paste) opens the panel with the words so far; an input method's word opens it once confirmed.
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    if ((e.nativeEvent as InputEvent).isComposing) return;
    if (e.target.value !== '') open();
  };
  return (
    // A search landmark: the bar and the hero sit outside the Explorer's main, and a host may give it no header, so
    // without one the box was content no landmark held (axe "region") and a landmark list had no way to it.
    <div
      role="search"
      aria-label="Search your work"
      className={`${look.wrap}${className ? ` ${className}` : ''}`}
    >
      <div
        className={`flex cursor-text items-center ${look.box}`}
        onMouseDown={(e) => {
          // A press on the box's padding or glyph opens it as a press on the words does; a control inside (New) is
          // its own.
          if (e.target === field.current || (e.target as HTMLElement).closest('button, a')) return;
          e.preventDefault();
          open();
        }}
      >
        <span aria-hidden className="shrink-0 text-slate-500 dark:text-slate-400">
          <SearchIcon size={look.glyph} />
        </span>
        <input
          ref={field}
          type="text"
          aria-label="Search your work"
          aria-haspopup="dialog"
          autoComplete="off"
          spellCheck={false}
          placeholder="Search your work"
          onClick={open}
          onKeyDown={onKeyDown}
          onChange={onChange}
          onCompositionEnd={(e) => {
            if (e.currentTarget.value !== '') open();
          }}
          onPointerEnter={prepareSearch}
          onFocus={prepareSearch}
          data-search-field={size}
          data-search-launcher=""
          className={`h-full min-w-0 flex-1 cursor-text bg-transparent ${look.input} text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400`}
        />
        {size === 'bar' ? (
          // The key cap centres its words' cap band, not their line box, so "Ctrl K" sits mid-cap (optical-alignment.md).
          <kbd
            aria-hidden
            className="mr-1 hidden h-[18px] shrink-0 items-center rounded border border-slate-200 px-1.5 font-sans text-[11px] font-medium text-slate-500 lg:inline-flex pointer-coarse:hidden dark:border-slate-600 dark:text-slate-400"
          >
            <span className="text-optical-centre">{shortcutLabel()}</span>
          </kbd>
        ) : null}
        {trailing}
      </div>
    </div>
  );
}
