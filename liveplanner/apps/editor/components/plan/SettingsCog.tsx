'use client';

// A Plan element's settings cog (a Sheet's, a chart's, a board's maximised from a Dashboard slot, a slot's own): its
// one way in, in its header (never a ⋯ beside it), opening its **Configure** (docs/specs/026-plan/configure.md): the
// panel every plan surface's settings share, centred, with presets and Fine-Tune tiles. Pressed again, it closes it.
// Presses on it are its own, never the canvas's or the element's.
import { useState, type ReactNode } from 'react';
import { Tooltip, lucideGlyph } from '@liveplanner/ui';
import { lucideSettings } from '@liveworkspace/icons/lucide';
import type { PlanPalette } from './plan-palette';

const CogIcon = lucideGlyph(lucideSettings, 16);

// Both reach a 44px tap area on a touch screen (touch-targets.md).
const HEADER_CLASS =
  'touch-target relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md transition hover:bg-black/5 dark:hover:bg-white/10';
const FLOATING_CLASS =
  'touch-target relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800';

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

export function SettingsCog({
  label,
  palette,
  onOpen,
  floating = false,
  children,
}: {
  // The cog's name: "Sheet Settings", "Chart Settings".
  label: string;
  palette: PlanPalette;
  onOpen?: () => void;
  // Over a card with no header of its own (a Dashboard slot's metric, utility or empty slot): a small bordered button.
  floating?: boolean;
  // Its Configure (a ConfigureDialog), given a way to close it.
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Tooltip label={label}>
        <button
          type="button"
          aria-label={label}
          aria-haspopup="dialog"
          aria-expanded={open}
          // What a Dashboard slot's menu Customise… presses (plan-tabs.md "The slot's menu").
          data-settings-cog=""
          className={floating ? FLOATING_CLASS : HEADER_CLASS}
          style={floating ? undefined : { color: palette.muted }}
          onPointerDown={stop}
          onClick={(e) => {
            e.stopPropagation();
            if (open) return close();
            setOpen(true);
            onOpen?.();
          }}
        >
          <CogIcon />
        </button>
      </Tooltip>
      {open ? children(close) : null}
    </>
  );
}
