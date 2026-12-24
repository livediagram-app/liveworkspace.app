'use client';

// A row's tick circle (docs/specs/026-plan/board-layouts.md "The tick circle"): a checkbox named by the card's title,
// a 22 px ring centred in a 44 px target, filled with the board's focus colour and a tick once the card is done. A
// press is the row's own: it never picks the row up, opens the card or reaches the row's keys. Disabled for someone
// who may only view, who still sees it.
import type { PlanPalette } from '../plan-palette';

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

export function TickCircle({
  checked,
  title,
  palette,
  disabled,
  onToggle,
}: {
  checked: boolean;
  title: string;
  palette: PlanPalette;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={title}
      disabled={disabled}
      data-row-tick=""
      className="group/tick -ml-1.5 flex size-11 shrink-0 items-center justify-center rounded-full outline-none enabled:cursor-pointer focus-visible:ring-2 disabled:cursor-default"
      style={{ ['--tw-ring-color' as string]: palette.focus }}
      onPointerDown={stop}
      onDoubleClick={stop}
      onKeyDown={stop}
      onContextMenu={stop}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      <span
        aria-hidden
        className={`flex size-[22px] items-center justify-center rounded-full border-2 border-[var(--tick-ring)] transition-[background-color,border-color,transform] duration-micro ease-out motion-reduce:transition-none ${
          disabled
            ? ''
            : `group-hover/tick:scale-105 group-active/tick:scale-95 motion-reduce:group-hover/tick:scale-100 motion-reduce:group-active/tick:scale-100 ${
                checked ? '' : 'group-hover/tick:border-[var(--tick-hover)]'
              }`
        }`}
        style={
          {
            '--tick-ring': checked ? palette.focus : palette.muted,
            backgroundColor: checked ? palette.focus : 'transparent',
            color: palette.surface,
            '--tick-hover': palette.text,
          } as React.CSSProperties
        }
      >
        <svg
          viewBox="0 0 24 24"
          className={`size-[13px] transition-opacity duration-short motion-reduce:transition-none ${checked ? 'opacity-100' : 'opacity-0'}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 12 5 5 9-10" />
        </svg>
      </span>
    </button>
  );
}
