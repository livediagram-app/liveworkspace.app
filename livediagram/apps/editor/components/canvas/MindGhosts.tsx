'use client';

// A selected mind node's ghost child and ghost sibling (docs/specs/009-elements/mind-node.md "Ghost child
// and sibling"; blueprint "Ghosts"). Drawn in the grips layer, in canvas coordinates, from the person's
// own selection: never an element, so never saved, sent, exported or presented. A press grows the node
// exactly as Tab or Enter would.

import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { HoverCard, PlusIcon } from '@livediagram/ui';
import { MIND_CHILD_OPTION, MIND_SIBLING_OPTION } from '@/components/canvas/quick-connect-options';
import {
  MIND_GHOST_CHIP_PX,
  MIND_GHOST_LABEL_MIN_PX,
  MIND_GHOST_LABEL_MIN_WIDTH_PX,
  MIND_GHOST_TOUCH_PX,
  type MindGhost,
  type MindGhostKind,
} from '@/lib/mind-ghosts';

const OPTION: Record<MindGhostKind, { label: string; description: string }> = {
  child: MIND_CHILD_OPTION,
  sibling: MIND_SIBLING_OPTION,
};

// One skin for both forms: a dashed outline over a faint wash with muted ink, brought up to the accent on
// hover and keyboard focus, dipped when pressed (blueprint "Presentation and UX").
const SKIN =
  'pointer-events-auto absolute flex items-center justify-center gap-1.5 border-2 border-dashed border-slate-300 bg-white/50 font-medium text-slate-500 transition motion-safe:animate-fade-in hover:border-brand-400 hover:bg-brand-50/70 hover:text-brand-700 focus-visible:border-brand-400 focus-visible:bg-brand-50/70 focus-visible:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 active:scale-[0.98] dark:border-slate-500 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-brand-400 dark:hover:bg-brand-500/10 dark:hover:text-brand-300 dark:focus-visible:border-brand-400 dark:focus-visible:bg-brand-500/10 dark:focus-visible:text-brand-300';

// On a coarse pointer a ghost smaller than a finger on screen takes taps over a pad round it.
const TOUCH_PAD =
  "pointer-coarse:before:absolute pointer-coarse:before:content-[''] pointer-coarse:before:[inset:calc(var(--ghost-pad-y)*-1)_calc(var(--ghost-pad-x)*-1)]";

// A chip sits on the selected node's edge, among its resize grips, which the grips layer paints after its
// own children: lifted over them so its whole 44px pad takes the tap, not the grip beside it.
export const CHIP_LAYER = 'z-[1]';
/**
 * The chip's touch pad each way, screen px, measured from its padding box: the chip's 2px dashed border sits
 * outside it, so the padding box is 24px and 24 + 2 * 10 gives the MIND_GHOST_TOUCH_PX (44px) target.
 */
export const MIND_GHOST_CHIP_PAD_PX = 10;

export function MindGhosts({
  nodeId,
  ghosts,
  zoom,
  onGrow,
}: {
  nodeId: string;
  ghosts: readonly MindGhost[];
  zoom: number;
  onGrow: (id: string, kind: MindGhostKind, opts: { edit: boolean }) => void;
}) {
  // The pointer that pressed, so the click knows a touch from a mouse.
  const pressType = useRef<string>('mouse');
  if (ghosts.length === 0) return null;

  const press = (e: ReactPointerEvent) => {
    // The canvas would start a marquee, a pan or a deselect from this press.
    e.stopPropagation();
    pressType.current = e.pointerType;
    // A label being typed on the node commits before the growth, as Tab commits it: a touch press
    // never moves focus, so the editor is blurred here.
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.isContentEditable) active.blur();
  };

  const z = zoom > 0 ? zoom : 1;
  const connectors = ghosts.filter((g) => g.form === 'node');
  return (
    <>
      {connectors.length > 0 ? (
        <svg
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-visible"
          data-mind-ghost-connectors=""
        >
          {connectors.map((g) => (
            <path
              key={g.kind}
              d={g.connector}
              fill="none"
              strokeWidth={2}
              strokeDasharray="6 5"
              strokeLinecap="round"
              className="stroke-slate-400/70 dark:stroke-slate-400/80"
            />
          ))}
        </svg>
      ) : null}
      {ghosts.map((g) => {
        const option = OPTION[g.kind];
        const grow = () => onGrow(nodeId, g.kind, { edit: pressType.current !== 'mouse' });
        const common = {
          type: 'button' as const,
          tabIndex: -1,
          'aria-label': option.label,
          'data-mind-ghost': g.kind,
          'data-mind-ghost-form': g.form,
          onPointerDown: press,
          onClick: grow,
          onDoubleClick: (e: { stopPropagation: () => void }) => e.stopPropagation(),
          onContextMenu: (e: { preventDefault: () => void; stopPropagation: () => void }) => {
            e.preventDefault();
            e.stopPropagation();
          },
        };
        if (g.form === 'chip') {
          // Counter-scaled, so a chip is the same size on screen at every zoom; its pad, 10px each way
          // from the 24px padding box inside the border, makes the 28px chip a 44px target (MIND_GHOST_TOUCH_PX).
          const c = { x: g.rect.x + g.rect.width / 2, y: g.rect.y + g.rect.height / 2 };
          return (
            <HoverCard key={g.kind} title={option.label} description={option.description}>
              <button
                {...common}
                className={`${SKIN} ${CHIP_LAYER} rounded-full pointer-coarse:before:absolute pointer-coarse:before:content-[''] pointer-coarse:before:-inset-[10px] pointer-coarse:before:rounded-full`}
                style={{
                  left: c.x,
                  top: c.y,
                  width: MIND_GHOST_CHIP_PX,
                  height: MIND_GHOST_CHIP_PX,
                  transform: `translate(-50%, -50%) scale(${1 / z})`,
                }}
              >
                <PlusIcon />
              </button>
            </HoverCard>
          );
        }
        const wide = g.rect.width * z >= MIND_GHOST_LABEL_MIN_WIDTH_PX;
        const tall = g.rect.height * z >= MIND_GHOST_LABEL_MIN_PX;
        const minHit = MIND_GHOST_TOUCH_PX / z;
        const style: CSSProperties = {
          left: g.rect.x,
          top: g.rect.y,
          width: g.rect.width,
          height: g.rect.height,
          fontSize: 14,
          ['--ghost-pad-x' as string]: `${Math.max(0, (minHit - g.rect.width) / 2)}px`,
          ['--ghost-pad-y' as string]: `${Math.max(0, (minHit - g.rect.height) / 2)}px`,
        };
        return (
          <HoverCard key={g.kind} title={option.label} description={option.description}>
            <button
              {...common}
              className={`${SKIN} ${TOUCH_PAD} ${g.round ? 'rounded-full' : 'rounded-xl'}`}
              style={style}
            >
              <PlusIcon />
              {wide && tall ? <span>{option.label}</span> : null}
            </button>
          </HoverCard>
        );
      })}
    </>
  );
}
