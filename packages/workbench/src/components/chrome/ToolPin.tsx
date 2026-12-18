'use client';

// The pin on a Tools icon and the line above the icons (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The pin
// in Tools"; blueprint FM13): a round chip on the icon's top-left corner, shown under a hovered or focused icon on a
// desktop (a pointer over it, or keyboard focus) and always under a finger, filled in the brand while the tool is pinned.

/** The pin glyph (Lucide's pin, ISC), outlined, or filled for a pinned tool. */
export function PinGlyph({ size = 13, filled = false }: { size?: number; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={filled ? 1.6 : 1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

/** The line above the icons, wherever pins are offered. */
// One line in Tools' ~400 px (a phone's drawer too): short words, 12 px.
/** The hint under the tools, naming the app's own item (canvas, plan, document…; footer-tools-menu.md). */
export const pinLine = (itemNoun: string) =>
  `Pin a tool to keep it one press away at the bottom of your ${itemNoun}.`;

export function ToolPinLine({ itemNoun }: { itemNoun: string }) {
  return (
    // A quiet footer line under the tools, above a hairline (footer-tools-menu.md "The grid, in four categories").
    <p
      data-tools-pin-line=""
      className="mx-4 flex items-center justify-center gap-1.5 border-t border-slate-200 py-3 text-center text-[11.5px] leading-4 text-slate-500 dark:border-white/10 dark:text-slate-400"
    >
      <span className="flex shrink-0 text-slate-400 dark:text-slate-500">
        <PinGlyph size={14} />
      </span>
      <span>{pinLine(itemNoun)}</span>
    </p>
  );
}

// Over the icon's top-left corner (the 52 px icon centred in its tile, 6 px down): 10 px out from each edge, as a
// phone's badge sits. Hidden under a fine pointer until the tile is hovered or holds keyboard focus (`:focus-visible`,
// not the focus Tools puts on its first icon as a mouse opens it, Work Tracker 1845); always under a finger.
const PLACE = 'absolute left-[calc(50%-36px)] -top-1 z-[1]';
export const PIN_REVEAL =
  'pointer-fine:opacity-0 pointer-fine:group-hover/tile:opacity-100 pointer-fine:group-has-[:focus-visible]/tile:opacity-100';
const CHIP =
  'flex size-6 cursor-pointer items-center justify-center rounded-full outline outline-2 outline-white transition duration-micro motion-reduce:transition-none group-hover/tile:-translate-y-0.5 motion-reduce:group-hover/tile:translate-y-0 focus-visible:ring-2 focus-visible:ring-brand-500 dark:outline-slate-900';
const UNPINNED =
  'bg-white text-slate-600 shadow-md shadow-slate-900/15 ring-1 ring-slate-300 hover:text-brand-700 hover:ring-brand-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600 dark:hover:text-brand-200 dark:hover:ring-brand-400';
const PINNED =
  'bg-brand-700 text-white shadow-md shadow-slate-900/15 hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500';

export function ToolPinButton({
  name,
  pinned,
  onToggle,
}: {
  /** The tool's name, less any closing ellipsis. */
  name: string;
  pinned: boolean;
  onToggle: () => void;
}) {
  return (
    <span className={PLACE}>
      <button
        type="button"
        data-tools-pin={pinned ? 'on' : 'off'}
        aria-label={`${pinned ? 'Unpin' : 'Pin'} ${name}`}
        aria-pressed={pinned}
        onClick={onToggle}
        className={`${CHIP} ${pinned ? PINNED : `${UNPINNED} ${PIN_REVEAL}`}`}
      >
        <PinGlyph filled={pinned} />
      </button>
    </span>
  );
}
