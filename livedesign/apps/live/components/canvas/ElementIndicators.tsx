// An element's indicators (docs/specs/008-canvas/element-indicators.md): its link, note, action and
// comments. Drawn INSIDE the element's
// outline in the person's style, Top (quiet glyphs near the top) or Footer (a labelled
// row along the bottom), or as the pip on the outline when the element has no room for either.
//
// Glyphs take the element's own text colour (inherited `currentColor`) at rest opacity, so they
// suit any fill, theme or preset; hover raises them. Selecting the element fades the whole cluster away (its own
// selection chrome takes those edges) until it is deselected. Like the other adornments they
// scale with the canvas and hide below ADORNMENT_MIN_ZOOM.
import {
  ActionIcon,
  CommentIcon,
  GlyphDisc,
  HoverCard,
  LinkIcon,
  NoteIcon,
  IDENTITY_FILL,
  identityVars,
} from '@livedesign/ui';
import type { BoxedElement } from '@livedesign/design';
import { badgeCornerInset, pipPosition } from '@liveworkspace/workbench/lib/badge-anchor';
import { useCanvasZoom } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import { useElementSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { ADORNMENT_MIN_ZOOM } from '@/components/canvas/element-badges';
import type { IndicatorLayout } from '@/components/canvas/useIndicatorLayout';
import {
  TOP_BACKING_PAD_PX,
  FOOTER_PAD_PX,
  FOOTER_ROW_PX,
  type IndicatorKind,
} from '@liveworkspace/workbench/components/canvas/indicator-items';
import type { ScreenIndicatorItem } from '@/components/canvas/useElementIndicators';
import {
  BackLinkGlyph,
  BrokenScreenLinkGlyph,
  ScreenLinkGlyph,
} from '@/components/canvas/screen-link-glyphs';
import { SENT_CARD_GLYPHS } from '@liveworkspace/workbench/components/send-to-plan/sent-card-indicator';

// A corner this round or rounder gets a fully round pip; sharper ones a softly squared pip.
const ROUND_PIP_FROM_PX = 10;

// Resting glyphs are a cue, not text; hovering the element raises them, the pointer's glyph to 1.
// Spelled out in full so Tailwind sees each class.
const TONE = 'opacity-50 group-hover/el:opacity-85';
// While the element is selected its handles, "+" buttons and toolbar crowd the same edges, so the
// whole cluster shrinks and fades out of the way (micro, docs/specs/004-interface-design/motion.md)
// and comes back on deselect. `inert` takes the hidden buttons out of the tab order too. Each
// state names its own pointer-events, so the two never sit on one element to fight over order.
const SHOWN = 'pointer-events-auto transition';
const SELECTED_HIDDEN = 'pointer-events-none scale-75 opacity-0 transition';

const GLYPHS: Record<IndicatorKind, typeof NoteIcon> = {
  link: LinkIcon,
  note: NoteIcon,
  action: ActionIcon,
  comment: CommentIcon,
  // A card Send to Plan made from the element (liveworkspace/docs/specs/004-index/send-to-plan.md "The chip").
  ...SENT_CARD_GLYPHS,
};

// A screen link's marker (docs/specs/007-editor/wireframe-pages.md "Setting a link") draws the screen glyphs in place
// of the link's chain; a broken one is warning red at full strength, so it reads at rest and never as a quiet cue.
const SCREEN_GLYPHS: Record<NonNullable<ScreenIndicatorItem['screen']>, typeof NoteIcon> = {
  linked: ScreenLinkGlyph,
  back: BackLinkGlyph,
  broken: BrokenScreenLinkGlyph,
};
const BROKEN_TONE = 'text-rose-600 opacity-100 dark:text-rose-400';

// The chip behind a pip beside bare words, and the glyph on it, chosen together from the paper the
// words sit on (a white wireframe screen stays white in dark mode), never from the app's theme: the
// glyph would otherwise keep the words' own ink and vanish on the chip. Both pairs read at 3:1+.
export const PIP_CHIP: Record<'light' | 'dark', string> = {
  light: 'bg-white text-slate-700',
  dark: 'bg-slate-800 text-slate-200',
};

export function ElementIndicators({
  element,
  items,
  placed,
  cornerPx,
  fill,
  selected,
}: {
  element: BoxedElement;
  items: ScreenIndicatorItem[];
  // Where the cluster goes, from useIndicatorLayout (the content reads it too).
  placed: IndicatorLayout;
  // The element's drawn corner radius, which the outline and the pip follow.
  cornerPx: number;
  // The element's fill, as the backing that masks a label running under the glyphs; undefined
  // when the element has no visible fill.
  fill?: string;
  selected: boolean;
}) {
  const zoom = useCanvasZoom();
  const surface = useElementSurface(element.id);
  if (items.length === 0 || zoom < ADORNMENT_MIN_ZOOM) return null;

  const shape = element.type === 'shape' ? element.shape : undefined;

  let position: React.CSSProperties;
  let shapeClass: string;
  let glyphPx: number;
  if (placed.form === 'pip' || !placed.box) {
    const inset = placed.pip ?? badgeCornerInset(shape, element.width, element.height, cornerPx);
    const round = shape === 'circle' || shape === 'stadium' || cornerPx >= ROUND_PIP_FROM_PX;
    // Bare words get theirs beside the last letter, not over it.
    position = pipPosition(inset, element.type === 'text' && !fill);
    shapeClass = `h-[22px] px-0.5 ring-1 ring-current/15 ${round ? 'rounded-full' : 'rounded-md'} ${
      fill ? '' : PIP_CHIP[surface === 'dark' ? 'dark' : 'light']
    }`;
    glyphPx = 11;
  } else if (placed.form === 'top') {
    const { box } = placed;
    position = { left: box.x, top: box.y, height: box.height, padding: TOP_BACKING_PAD_PX };
    shapeClass = 'rounded';
    glyphPx = 14;
  } else {
    const { box } = placed;
    position = { left: box.x, top: box.y, height: FOOTER_ROW_PX, paddingInline: FOOTER_PAD_PX };
    shapeClass = 'gap-2.5 rounded text-[11px] font-medium leading-none';
    glyphPx = 12;
  }
  const words =
    placed.form === 'footer'
      ? 'labelled'
      : placed.form === 'footer-compact'
        ? 'compact'
        : undefined;

  return (
    <div
      data-indicators={placed.form}
      onPointerDown={(e) => e.stopPropagation()}
      style={{ ...position, backgroundColor: fill }}
      inert={selected}
      className={`absolute flex items-center ${shapeClass} ${selected ? SELECTED_HIDDEN : SHOWN}`}
    >
      {/* Glyph buttons only: the comment count inside one is already optically centred. */}
      {items.map((item) => (
        <IndicatorButton key={item.kind} item={item} size={glyphPx} footer={words} />
      ))}
    </div>
  );
}

function IndicatorButton({
  item,
  size,
  footer,
}: {
  item: ScreenIndicatorItem;
  size: number;
  footer?: 'labelled' | 'compact';
}) {
  const Glyph = item.screen ? SCREEN_GLYPHS[item.screen] : GLYPHS[item.kind];
  const extra = item.dataAttr ? { [item.dataAttr]: '' } : {};
  const lead =
    footer && item.assignee ? (
      <GlyphDisc
        size={16}
        as="span"
        aria-hidden
        style={identityVars(item.assignee.color)}
        className={`text-[8px] font-semibold text-white ${IDENTITY_FILL}`}
      >
        {item.assignee.initials}
      </GlyphDisc>
    ) : (
      <Glyph size={size} />
    );
  const button = (
    <button
      type="button"
      aria-label={item.label}
      onClick={(e) => {
        e.stopPropagation();
        item.onClick();
      }}
      className={`flex items-center rounded transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-current ${
        footer ? 'h-5 gap-1' : 'h-5 min-w-5 justify-center gap-0.5 px-[3px]'
      } ${item.screen === 'broken' ? BROKEN_TONE : TONE}`}
      {...extra}
    >
      {lead}
      {item.count ? (
        <span className="text-[11px] font-semibold tabular-nums leading-none">
          <span className="text-optical-centre">{item.count}</span>
        </span>
      ) : footer === 'labelled' && item.word ? (
        <span>{item.word}</span>
      ) : null}
    </button>
  );
  return item.hoverCard ? (
    <HoverCard title={item.hoverCard.title} description={item.hoverCard.description}>
      {button}
    </HoverCard>
  ) : (
    button
  );
}
