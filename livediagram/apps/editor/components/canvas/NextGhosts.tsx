'use client';

// The next-item ghosts of the selected element (docs/specs/008-canvas/next-item-ghosts.md): the one look, fade and tap
// for every diagram type. Drawn in the grips layer, in canvas coordinates, from the person's own selection: never an
// element, so never saved, sent, exported or presented. A press adds the item its diagram's own way.

import {
  Fragment,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { HoverCard, PlusIcon } from '@livediagram/ui';
import { MIND_CHILD_OPTION, MIND_SIBLING_OPTION } from '@/components/canvas/quick-connect-options';
import { circlePath, stepOutline } from '@/lib/ghost-outline';
import {
  GHOST_CHIP_PX,
  GHOST_LABEL_MIN_PX,
  GHOST_LABEL_MIN_WIDTH_PX,
  GHOST_TOUCH_PX,
  type NextGhost,
} from '@/lib/next-ghosts';

// The fade every part of a ghost takes, its connector in step (app/canvas-motion.css). On each part rather than on a
// wrapper: a wrapper's opacity would sink the chips under the resize grips while it ran.
const FADE = 'motion-safe:animate-ghost-in';

// The button: muted ink, brought up to the accent on hover and keyboard focus, dipped when pressed. Its opacity is the
// fade's alone, so only its ink and its dip take a transition.
const BUTTON = `group pointer-events-auto absolute flex items-center justify-center gap-1.5 font-medium text-slate-500 transition-[color,transform] hover:text-brand-700 focus-visible:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 active:scale-[0.98] dark:text-slate-300 dark:hover:text-brand-300 dark:focus-visible:text-brand-300 ${FADE}`;

// The outline: dashed, over a faint wash. Faint by its colours and not by an opacity, so the name keeps its contrast.
const OUTLINE =
  'fill-white/50 stroke-slate-300 transition-colors group-hover:fill-brand-50/70 group-hover:stroke-brand-400 group-focus-visible:fill-brand-50/70 group-focus-visible:stroke-brand-400 dark:fill-slate-800/60 dark:stroke-slate-500 dark:group-hover:fill-brand-500/10 dark:group-hover:stroke-brand-400 dark:group-focus-visible:fill-brand-500/10 dark:group-focus-visible:stroke-brand-400';

const DASH = '6 5';

// The canvas's own colour (canvas-main-style.ts), for a ghost that hides a line of its graphic.
const PAPER = 'var(--lvd-canvas-paper)';

// On a coarse pointer a ghost smaller than a finger on screen takes taps over a pad round it.
const TOUCH_PAD =
  "pointer-coarse:before:absolute pointer-coarse:before:content-[''] pointer-coarse:before:[inset:calc(var(--ghost-pad-y)*-1)_calc(var(--ghost-pad-x)*-1)]";

// A chip sits on the selected item's edge, among its resize grips, which the grips layer paints after its
// own children: lifted over them so its whole 44px pad takes the tap, not the grip beside it.
export const CHIP_LAYER = 'z-[1]';
/** The chip's touch pad each way, screen px: 28 + 2 * 8 gives the GHOST_TOUCH_PX (44px) target. */
export const GHOST_CHIP_PAD_PX = 8;

const FONT_PX = 14;
// A glyph's average width at this font, and the "+" with its gap: whether a label fits, without measuring it.
const GLYPH_PX = 7.6;
const PLUS_PX = 24;

const CHIP_CENTRE = { x: GHOST_CHIP_PX / 2, y: GHOST_CHIP_PX / 2 };
const CHIP_OUTLINE = circlePath(CHIP_CENTRE, GHOST_CHIP_PX / 2);

function describe(ghost: NextGhost): string {
  const { action } = ghost;
  if (action.type === 'mind')
    return (action.kind === 'child' ? MIND_CHILD_OPTION : MIND_SIBLING_OPTION).description;
  if (action.type === 'row') return 'Add one more here, ready to name.';
  return action.exit
    ? `Follow this decision’s ${action.exit} exit with a new step here.`
    : 'Add this step next, connected from the one selected.';
}

/** What a ghost says on itself at this zoom: its label, its short one, or nothing beside the "+". */
function labelOn(ghost: NextGhost, zoom: number): string | null {
  const box = ghost.hit ?? ghost.rect;
  const room = ghost.room === undefined ? box.width - 12 : box.width * ghost.room;
  if (box.height * zoom < GHOST_LABEL_MIN_PX * (ghost.hit ? 0.5 : 1) || box.height < FONT_PX * 1.3)
    return null;
  const fits = (text: string) => text.length * GLYPH_PX + PLUS_PX <= room;
  if (box.width * zoom >= GHOST_LABEL_MIN_WIDTH_PX && fits(ghost.label)) return ghost.label;
  return ghost.short && fits(ghost.short) ? ghost.short : null;
}

function ChipFace({ ghost }: { ghost: NextGhost }) {
  const face = ghost.chipFace;
  if (!face) return <PlusIcon />;
  if ('text' in face) return <span className="text-[11px] font-semibold">{face.text}</span>;
  const box = {
    x: 5,
    y: face.shape === 'decision' ? 7 : 9,
    width: 18,
    height: face.shape === 'decision' ? 14 : 10,
  };
  return (
    <svg aria-hidden className="absolute inset-0" width={GHOST_CHIP_PX} height={GHOST_CHIP_PX}>
      <path
        d={stepOutline(face.shape, box)}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NextGhosts({
  nodeId,
  ghosts,
  zoom,
  onAdd,
}: {
  nodeId: string;
  ghosts: readonly NextGhost[];
  zoom: number;
  onAdd: (id: string, ghost: NextGhost, opts: { edit: boolean }) => void;
}) {
  // The pointer that pressed, so the click knows a touch from a mouse.
  const pressType = useRef<string>('mouse');
  if (ghosts.length === 0) return null;

  const press = (e: ReactPointerEvent) => {
    // The canvas would start a marquee, a pan or a deselect from this press.
    e.stopPropagation();
    pressType.current = e.pointerType;
    // A label being typed on the item commits before the add, as Tab commits it: a touch press
    // never moves focus, so the editor is blurred here.
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.isContentEditable) active.blur();
  };

  const z = zoom > 0 ? zoom : 1;
  const joined = ghosts.filter((g) => g.form === 'node' && g.connector !== '');
  return (
    // Keyed by the selected item: another one's ghosts are new, so they fade in, and nothing else restarts the fade.
    <Fragment key={nodeId}>
      {joined.length > 0 ? (
        <svg
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-visible"
          data-next-ghost-connectors=""
        >
          {joined.map((g) => (
            <path
              key={g.key}
              d={g.connector}
              fill="none"
              strokeWidth={2}
              strokeDasharray={DASH}
              strokeLinecap="round"
              className={`stroke-slate-400/70 dark:stroke-slate-400/80 ${FADE}`}
            />
          ))}
        </svg>
      ) : null}
      {ghosts.map((g) => {
        const common = {
          type: 'button' as const,
          tabIndex: -1,
          'aria-label': g.name,
          'data-next-ghost': g.key,
          'data-next-ghost-form': g.form,
          onPointerDown: press,
          onClick: () => onAdd(nodeId, g, { edit: pressType.current !== 'mouse' }),
          onDoubleClick: (e: { stopPropagation: () => void }) => e.stopPropagation(),
          onContextMenu: (e: { preventDefault: () => void; stopPropagation: () => void }) => {
            e.preventDefault();
            e.stopPropagation();
          },
        };
        if (g.form === 'chip') {
          // Counter-scaled, so a chip is the same size on screen at every zoom.
          return (
            <HoverCard key={g.key} title={g.name} description={describe(g)}>
              <button
                {...common}
                className={`${BUTTON} ${CHIP_LAYER} rounded-full pointer-coarse:before:absolute pointer-coarse:before:content-[''] pointer-coarse:before:-inset-[8px] pointer-coarse:before:rounded-full`}
                style={{
                  left: g.rect.x + g.rect.width / 2,
                  top: g.rect.y + g.rect.height / 2,
                  width: GHOST_CHIP_PX,
                  height: GHOST_CHIP_PX,
                  transform: `translate(-50%, -50%) scale(${1 / z})`,
                }}
              >
                <svg
                  aria-hidden
                  className="absolute inset-0"
                  width={GHOST_CHIP_PX}
                  height={GHOST_CHIP_PX}
                >
                  <path
                    d={CHIP_OUTLINE}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    className={OUTLINE}
                  />
                </svg>
                <span className="relative flex h-full w-full items-center justify-center">
                  <ChipFace ghost={g} />
                </span>
              </button>
            </HoverCard>
          );
        }
        const box = g.hit ?? g.rect;
        const minHit = GHOST_TOUCH_PX / z;
        const text = labelOn(g, z);
        const style: CSSProperties = {
          left: box.x,
          top: box.y,
          width: box.width,
          height: box.height,
          fontSize: FONT_PX,
          ['--ghost-pad-x' as string]: `${Math.max(0, (minHit - box.width) / 2)}px`,
          ['--ghost-pad-y' as string]: `${Math.max(0, (minHit - box.height) / 2)}px`,
        };
        return (
          <HoverCard key={g.key} title={g.name} description={describe(g)}>
            <button {...common} className={`${BUTTON} ${TOUCH_PAD} rounded-xl`} style={style}>
              {/* Drawn in the canvas's own coordinates: the outline may reach past the part that takes the tap. */}
              <svg
                aria-hidden
                className="pointer-events-none absolute h-px w-px overflow-visible"
                style={{ left: -box.x, top: -box.y }}
              >
                {/* Under the wash and the dashes, and inside the button, so it takes the same fade. */}
                {g.hides ? (
                  <g data-next-ghost-cover="">
                    <path d={g.hides.d} fill="none" stroke={PAPER} strokeWidth={g.hides.width} />
                    <path d={g.outline} fill={PAPER} />
                  </g>
                ) : null}
                <path
                  d={g.outline}
                  fillRule="evenodd"
                  strokeWidth={2}
                  strokeDasharray={DASH}
                  strokeLinejoin="round"
                  className={OUTLINE}
                />
              </svg>
              <span className="relative flex items-center gap-1.5 whitespace-nowrap">
                <PlusIcon />
                {text ? <span>{text}</span> : null}
              </span>
            </button>
          </HoverCard>
        );
      })}
    </Fragment>
  );
}
