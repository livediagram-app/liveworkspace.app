'use client';

// The parts every Configure panel is built from (docs/specs/026-plan/configure.md "The panel"): a group's small
// heading, a preset's card (its drawing, name, line and reason), a Fine-Tune tile saying how a part stands, and a
// section of settings drawn as a tile whose controls open in a popover pointing at it. Configure Board, Sheet, Form,
// Dashboard, Chart and Slot all wear them, so they look and behave as one.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { ChevronDownIcon } from '@liveplanner/ui';
import { BottomSheet } from '@liveworkspace/workbench/components/primitives/BottomSheet';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { AnchoredPopover } from '@liveworkspace/workbench/components/primitives/AnchoredPopover';

/** Three tiles a row, two at medium widths, one on a phone. */
export const CONFIGURE_GRID = 'grid grid-cols-3 gap-2 max-md:grid-cols-2 max-sm:grid-cols-1';

export const TILE_REST =
  'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-slate-600 dark:hover:bg-slate-800/80';
export const TILE_ON =
  'border-brand-400 bg-brand-50/60 dark:border-brand-500/70 dark:bg-brand-500/10';
export const TILE =
  'group relative flex cursor-pointer rounded-lg border text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';

/** A group of the panel's home under its small heading ("Suggested for This Sheet", "Fine-Tune"). */
export function ConfigureGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** One preset: a small drawing of what it does, its name, what it does and why it suits this surface. */
export function ConfigurePresetCard({
  title,
  detail,
  reason,
  active,
  art,
  onPick,
}: {
  title: string;
  detail: string;
  reason?: string | undefined;
  // Whether the surface is set up this way now: marked by the brand's ring round its drawing.
  active: boolean;
  // Its drawing, 80 by 56, given the classes that frame it.
  art: (className: string) => ReactNode;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPick}
      className={`${TILE} gap-3 p-2.5 ${active ? TILE_ON : TILE_REST}`}
    >
      {art(
        `h-14 w-20 shrink-0 overflow-hidden rounded-md transition ${
          active
            ? 'ring-2 ring-brand-400 dark:ring-brand-500/70'
            : 'ring-1 ring-slate-200 group-hover:ring-slate-300 dark:ring-slate-700 dark:group-hover:ring-slate-600'
        }`,
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100">{title}</span>
        <span className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {detail}
        </span>
        {reason ? (
          <span className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {reason}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/** A Fine-Tune tile: a part's glyph, its name and how it stands now; pressed, it opens (or closes) its popover. */
export function ConfigureTile({
  title,
  summary,
  icon,
  open,
  onPress,
  tileRef,
}: {
  title: string;
  summary?: string | undefined;
  icon: ReactNode;
  open: boolean;
  onPress: (tile: HTMLElement) => void;
  // The tile itself, for a popover to point at.
  tileRef?: ((el: HTMLButtonElement | null) => void) | undefined;
}) {
  return (
    <button
      ref={tileRef}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={(e) => onPress(e.currentTarget)}
      className={`${TILE} items-center gap-3 px-3 py-2.5 ${open ? TILE_ON : TILE_REST}`}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100">{title}</span>
        {summary ? (
          <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">{summary}</span>
        ) : null}
      </span>
      <ChevronDownIcon
        className={`shrink-0 text-slate-400 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
      />
    </button>
  );
}

// Inside Configure's Fine-Tune, a section of settings (BoardSettingsSection) is a tile and a popover rather than a
// collapsible. `inline`: the one section a panel has (Configure Slot) shows its controls in place, open.
export type ConfigureSectionsMode = { inline?: boolean };
const ConfigureSections = createContext<ConfigureSectionsMode | null>(null);
export const ConfigureSectionsProvider = ConfigureSections.Provider;

/** How a section draws inside Configure, or null outside it (a collapsible, as ever). */
export function useConfigureSections(): ConfigureSectionsMode | null {
  return useContext(ConfigureSections);
}

/** A section of settings as a Fine-Tune tile, its controls in a popover pointing at it while open. */
export function ConfigureSectionTile({
  title,
  icon,
  summary,
  open,
  onToggle,
  width = 300,
  children,
}: {
  title: string;
  icon: ReactNode;
  summary?: string | undefined;
  open: boolean;
  onToggle: () => void;
  // The popover's width: 300 px, more for a part with rows of controls (a board's Columns, a form's Responses Go To).
  width?: number;
  children: ReactNode;
}) {
  // The tile, for its popover to point at: also when something else opened it (Tab Style asking for Sheet Options).
  const [tile, setTile] = useState<HTMLElement | null>(null);
  const phone = useIsMobileViewport();
  return (
    <>
      <ConfigureTile
        title={title}
        summary={summary}
        icon={icon}
        open={open}
        tileRef={setTile}
        onPress={onToggle}
      />
      {open && tile && phone ? (
        // A phone: a bottom sheet over Configure's own, as the app's menus are.
        <BottomSheet
          role="dialog"
          aria-label={title}
          onClose={onToggle}
          zClassName="z-[var(--z-popover)]"
          scrim
        >
          <div className="px-2 pb-3">
            <p className="px-2 pb-2 text-[13px] font-semibold text-slate-900 dark:text-slate-50">
              {title}
            </p>
            <div className="flex flex-col py-1">{children}</div>
          </div>
        </BottomSheet>
      ) : open && tile ? (
        <AnchoredPopover anchor={tile} name={title} width={width} pointer scrim onClose={onToggle}>
          <div className="flex flex-col py-1">{children}</div>
        </AnchoredPopover>
      ) : null}
    </>
  );
}
