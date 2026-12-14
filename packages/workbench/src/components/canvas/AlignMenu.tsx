'use client';

// Align and Distribute (liveworkspace/docs/specs/011-workbench/align-and-distribute.md "Where it is"): the actions as
// menu rows, each with its key, and the multi-selection bar's Align button that opens them, in every editor. The
// selection menu's Align category and one element's Align to Page show the same rows.
import { useState, type ReactNode } from 'react';
import {
  lucideAlignCenterHorizontal,
  lucideAlignCenterVertical,
  lucideAlignEndHorizontal,
  lucideAlignEndVertical,
  lucideAlignStartHorizontal,
  lucideAlignStartVertical,
} from '@liveworkspace/icons/lucide';
import { Glyph, HoverCard, lucideGlyph } from '@liveworkspace/ui';
import { ContextMenuDivider } from '../palette/ContextMenu';
import { MenuActionRow, PortalMenu } from '../primitives/PortalMenu';
import { TOOLBAR_BTN, TOOLBAR_BTN_ON } from './toolbar-buttons';
import { ALIGN_ITEMS, alignKeys, type AlignAction } from '../../lib/align-actions';

const lucide = (g: Parameters<typeof lucideGlyph>[0]) => lucideGlyph(g, 16);
/** Align's own mark: the menus' Align category and the selection bar's button. */
export const AlignLeftGlyph = lucide(lucideAlignStartVertical);

// Each edge's glyph: a line on the edge with two bars against it (lucide's align set).
const EDGE_GLYPHS: Record<string, ReturnType<typeof lucideGlyph>> = {
  left: AlignLeftGlyph,
  centre: lucide(lucideAlignCenterVertical),
  right: lucide(lucideAlignEndVertical),
  top: lucide(lucideAlignStartHorizontal),
  middle: lucide(lucideAlignCenterHorizontal),
  bottom: lucide(lucideAlignEndHorizontal),
};

/** Three bars an even gap apart, across (horizontal) or down (vertical). */
export function DistributeGlyph({
  axis,
  size = 16,
}: {
  axis: 'horizontal' | 'vertical';
  size?: number;
}) {
  const bars = [
    { at: 1.5, long: 10 },
    { at: 6.5, long: 6 },
    { at: 11.5, long: 8 },
  ];
  return (
    <Glyph size={size} units={16}>
      {bars.map(({ at, long }) => {
        const start = 8 - long / 2;
        return axis === 'horizontal' ? (
          <rect key={at} x={at} y={start} width={3} height={long} rx={1} />
        ) : (
          <rect key={at} x={start} y={at} width={long} height={3} rx={1} />
        );
      })}
    </Glyph>
  );
}

function actionGlyph(action: AlignAction): ReactNode {
  if (action.kind === 'distribute') return <DistributeGlyph axis={action.axis} />;
  const EdgeGlyph = EDGE_GLYPHS[action.edge]!;
  return <EdgeGlyph />;
}

// The key beside a row: Option and the letter, as the palette's rows show theirs.
function KeyChip({ keys }: { keys: string[] }) {
  return (
    <kbd className="inline-flex shrink-0 items-center rounded-[3px] border border-slate-300 bg-white px-1 text-[10px] font-semibold leading-4 text-slate-600 pointer-coarse:hidden dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300">
      {keys.join('')}
    </kbd>
  );
}

/**
 * The rows: the three across, the three down, then the two Distribute rows when `distribute` is on (three or more
 * selected). `toPage` names the rows for one element aligning to its page and leaves Distribute out.
 */
export function AlignRows({
  onAlign,
  distribute,
  toPage = false,
}: {
  onAlign: (action: AlignAction) => void;
  distribute: boolean;
  toPage?: boolean;
}) {
  const row = (item: (typeof ALIGN_ITEMS)[number]) => (
    <MenuActionRow
      key={item.label}
      plain
      icon={actionGlyph(item.action)}
      label={toPage ? item.label.replace('Align ', '') : item.label}
      aside={<KeyChip keys={alignKeys(item)} />}
      onClick={() => onAlign(item.action)}
    />
  );
  return (
    <>
      {ALIGN_ITEMS.slice(0, 3).map(row)}
      <ContextMenuDivider />
      {ALIGN_ITEMS.slice(3, 6).map(row)}
      {distribute && !toPage ? (
        <>
          <ContextMenuDivider />
          {ALIGN_ITEMS.slice(6).map(row)}
        </>
      ) : null}
    </>
  );
}

/** The multi-selection bar's Align button: the rows in a menu under it. */
export function AlignMenuButton({
  onAlign,
  distribute,
}: {
  onAlign: (action: AlignAction) => void;
  distribute: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <HoverCard
        title="Align"
        description={
          distribute
            ? 'Line these up on an edge or centre, or space them evenly.'
            : 'Line these up on an edge or centre.'
        }
        disabled={open}
      >
        <button
          ref={setAnchor}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Align selected elements"
          aria-haspopup="menu"
          aria-expanded={open}
          className={open ? TOOLBAR_BTN_ON : TOOLBAR_BTN}
        >
          <AlignLeftGlyph size={14} />
        </button>
      </HoverCard>
      {open ? (
        // Wide, so "Distribute Horizontally" and its key chip sit on one line.
        <PortalMenu
          anchor={anchor}
          placement="below"
          label="Align"
          wide
          onClose={() => setOpen(false)}
        >
          <AlignRows
            distribute={distribute}
            onAlign={(action) => {
              setOpen(false);
              onAlign(action);
            }}
          />
        </PortalMenu>
      ) : null}
    </>
  );
}
