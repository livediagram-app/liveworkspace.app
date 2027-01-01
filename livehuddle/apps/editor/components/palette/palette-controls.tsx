import { type TextAlignX, type TextAlignY } from '@livehuddle/document';
import { AlignIcon } from '@/components/palette/palette-icons';
import { onMouseHover } from '@liveworkspace/workbench/components/primitives/hover-preview';
import { HoverCard } from '@livehuddle/ui';

// The theme-tinted palette tile + its tint context moved to
// PaletteIconButton.tsx; re-exported so existing imports keep working.
export { IconButton, PaletteTintProvider, type PaletteTint } from './PaletteIconButton';

// The floor catalogue (docs/specs/011-theme/floors.md) lives in its own data module;
// re-exported here so existing import sites stay unchanged.
export { type PatternEntry } from './palette-patterns';

const ALIGN_GRID: { x: TextAlignX; y: TextAlignY }[] = [
  { y: 'top', x: 'left' },
  { y: 'top', x: 'center' },
  { y: 'top', x: 'right' },
  { y: 'middle', x: 'left' },
  { y: 'middle', x: 'center' },
  { y: 'middle', x: 'right' },
  { y: 'bottom', x: 'left' },
  { y: 'bottom', x: 'center' },
  { y: 'bottom', x: 'right' },
];

function alignLabel(x: TextAlignX, y: TextAlignY): string {
  const yLabel = y === 'top' ? 'Top' : y === 'bottom' ? 'Bottom' : 'Middle';
  const xLabel = x === 'left' ? 'left' : x === 'right' ? 'right' : 'centre';
  return `${yLabel} ${xLabel}`;
}

export function AlignmentGrid({
  alignX,
  alignY,
  onChange,
  onPreview,
  onPreviewEnd,
}: {
  alignX: TextAlignX;
  alignY: TextAlignY;
  onChange: (x: TextAlignX, y: TextAlignY) => void;
  // Optional hover-preview pair (livediagram/docs/specs/010-palette/style-presets.md flow), used by the context menus:
  // hovering a cell aligns the text live, leaving reverts. The text toolbar
  // omits them (its grid sits over the element being edited).
  onPreview?: (x: TextAlignX, y: TextAlignY) => void;
  onPreviewEnd?: () => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1">
      {ALIGN_GRID.map(({ x, y }) => {
        const active = alignX === x && alignY === y;
        return (
          <HoverCard
            key={`${y}-${x}`}
            title={alignLabel(x, y)}
            line={`Align text ${alignLabel(x, y).toLowerCase()}`}
            description="Align text to this corner of the element."
          >
            <button
              type="button"
              onClick={() => onChange(x, y)}
              onPointerEnter={onPreview ? onMouseHover(() => onPreview(x, y)) : undefined}
              onPointerLeave={onPreviewEnd ? onMouseHover(onPreviewEnd) : undefined}
              aria-label={alignLabel(x, y)}
              aria-pressed={active}
              className={
                active
                  ? 'flex h-7 w-full items-center justify-center rounded-md bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200'
                  : 'flex h-7 w-full items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
              }
            >
              <AlignIcon x={x} y={y} />
            </button>
          </HoverCard>
        );
      })}
    </div>
  );
}
