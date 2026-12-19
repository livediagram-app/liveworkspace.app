// Renders a catalogue icon's stroke primitives. Shared by the canvas
// element (BoxedElementView, for shape==='icon') and the palette icon
// picker so the on-canvas glyph and the picker thumbnail can't drift.

import { ICON_WEIGHT_PX } from '@liveworkspace/model-core/icon-weight';
import { type AnimationSpeed, type IconAnimation } from '@liveworkspace/model-core/animation';
import { type TextAlignX, type TextAlignY } from '@liveworkspace/model-core/basics';
import { Glyph } from '@liveworkspace/ui';

import { iconShapeViewBox, primIsClosed } from '@liveworkspace/icons';

import { iconBandClass } from './icon-band';

import {
  PLACEHOLDER_ICON,
  getIcon,
  iconAnimationClass,
  iconAnimationStyle,
  type IconPrim,
} from '../../lib/icons';
import { useIconCatalogs } from '../../hooks/ui/useIconCatalogs';

// non-scaling-stroke keeps the line weight constant on screen at any
// element size / zoom (matching the device-frame shapes), so a big icon
// reads as clean line art rather than fat brush strokes. It must sit on
// each geometry element, it does not inherit through a <g>.
const ve = 'non-scaling-stroke' as const;

// In Shape mode an open primitive opts out of the wrapper's fill, so only closed outlines fill (shape-art.ts).
function Prim({ p, shape = false }: { p: IconPrim; shape?: boolean }) {
  if (shape && !primIsClosed(p)) return <g fill="none">{renderPrim(p)}</g>;
  return renderPrim(p);
}

function renderPrim(p: IconPrim) {
  switch (p.t) {
    case 'path':
      return <path d={p.d} vectorEffect={ve} />;
    case 'circle':
      return <circle cx={p.cx} cy={p.cy} r={p.r} vectorEffect={ve} />;
    case 'line':
      return <line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} vectorEffect={ve} />;
    case 'rect':
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={p.rx} vectorEffect={ve} />;
    case 'polyline':
      return <polyline points={p.points} vectorEffect={ve} />;
    case 'polygon':
      return <polygon points={p.points} vectorEffect={ve} />;
    case 'ellipse':
      return <ellipse cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} vectorEffect={ve} />;
    case 'text':
      // Colour-emoji glyph (docs/specs/010-palette/emoji-icons.md): the emoji font supplies the colours,
      // so the wrapper's stroke tint is a harmless no-op. The wrapper svg
      // sets fill="none" for the line-art prims, which would blank a
      // <text> glyph, override with an explicit fill (colour-emoji
      // glyphs ignore it; a non-emoji fallback character paints in the
      // tint colour), and stroke="none" so nothing renders hollow.
      return (
        <text
          x={p.x}
          y={p.y}
          fontSize={p.size}
          fontFamily="system-ui, 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif"
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          stroke="none"
        >
          {p.text}
        </text>
      );
  }
}

// Bare <g> of an icon's primitives in a 0..24 coordinate space. The
// caller owns the <svg> + stroke colour so the same prims render at
// catalogue thumbnail size and at element size.
export function IconPrims({
  iconId,
  animation,
  animationSpeed,
  animationRepeat,
  shape = false,
}: {
  iconId: string | undefined;
  // Shape mode (iconography.md "Acts as a shape"): open primitives draw unfilled, closed ones take the fill.
  shape?: boolean;
  // The chosen looping animation (docs/specs/008-canvas/canvas-and-palette.md), or undefined for a static glyph.
  // The palette picker passes nothing, so thumbnails stay still.
  animation?: IconAnimation;
  // Loop speed for the animation; undefined = the shared 'slow' default.
  animationSpeed?: AnimationSpeed;
  // false = play the animation once and hold; undefined / true loops.
  animationRepeat?: boolean;
}) {
  // The glyph catalogue loads as an async chunk (@liveworkspace/workbench/lib/icon-registry.ts). This
  // subscription (a) kicks the load if nothing else has, and (b) re-renders
  // this glyph when the data lands, until then `getIcon` serves the framed
  // question-mark placeholder, so an icon element is never a blank flash.
  // The read is gated on what the subscription returns: the React Compiler memoises `getIcon(iconId)` on its
  // argument alone, so a re-render on load would reuse the placeholder (docs/specs/003-system-architecture/react-state-and-effects.md
  // "The React Compiler").
  const loaded = useIconCatalogs();
  const prims = (loaded ? getIcon(iconId) : PLACEHOLDER_ICON).prims.map((p, i) => (
    <Prim key={i} p={p} shape={shape} />
  ));
  // An animated icon wraps the glyph in a <g> that carries the looping CSS
  // class; transform-box: fill-box in globals.css keeps the spin / scale
  // centred on the glyph. The speed factor rides a CSS var the class reads.
  const animClass = iconAnimationClass(animation);
  return animClass ? (
    <g className={animClass} style={iconAnimationStyle(animationSpeed, animationRepeat)}>
      {prims}
    </g>
  ) : (
    <>{prims}</>
  );
}

// A catalogue glyph as an 18px palette thumbnail (Icons tab, category tiles, favourites) at the
// chrome weight (docs/specs/004-interface-design/iconography.md).
export function CatalogIconThumb({ iconId }: { iconId: string }) {
  return (
    <Glyph size={18} units={24}>
      <IconPrims iconId={iconId} />
    </Glyph>
  );
}

// Full-box icon overlay for a shape==='icon' element. When the icon
// carries a label the glyph scales into the band OPPOSITE the caption
// (iconBandClass, the same inverse-alignment bands as Technology
// marks, docs/specs/010-palette/technology-icons.md), so moving the text never stacks it over the art;
// with no label the glyph fills the box. The stroke is non-scaling so
// the line weight stays crisp at any element size, and it picks up the
// element's stroke colour so icons tint + theme like line drawings.
export function IconGlyph({
  iconId,
  stroke,
  strokeWidth = ICON_WEIGHT_PX.regular,
  hasLabel = false,
  labelAlignX = 'center',
  labelAlignY = 'bottom',
  animation,
  animationSpeed,
  animationRepeat,
  shape,
}: {
  iconId: string | undefined;
  stroke: string;
  // Acting as a shape (livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape"): the glyph's ink
  // box fills the whole element box (keeping its proportions when `keepAspect`, else stretched), its closed outlines
  // filled with `fill`. No caption band: the label sits inside like a shape's.
  // `dash`: the Border pattern's stroke-dasharray in screen px (the stroke is non-scaling), null for solid.
  shape?: { fill: string; keepAspect: boolean; dash?: string | null };
  strokeWidth?: number;
  hasLabel?: boolean;
  // The label's alignment; the glyph takes the opposite band (see
  // iconBandBounds in @livediagram/document, whose numbers the CSS mirrors).
  labelAlignX?: TextAlignX;
  labelAlignY?: TextAlignY;
  animation?: IconAnimation;
  animationSpeed?: AnimationSpeed;
  animationRepeat?: boolean;
}) {
  if (shape)
    return (
      <IconShapeGlyph
        iconId={iconId}
        stroke={stroke}
        strokeWidth={strokeWidth}
        fill={shape.fill}
        keepAspect={shape.keepAspect}
        dash={shape.dash ?? null}
        animation={animation}
        animationSpeed={animationSpeed}
        animationRepeat={animationRepeat}
      />
    );
  return (
    <div
      className={`pointer-events-none absolute ${
        hasLabel ? iconBandClass(labelAlignX, labelAlignY) : 'inset-0'
      }`}
      aria-hidden
    >
      <svg
        className="h-full w-full overflow-visible"
        viewBox="0 0 24 24"
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <IconPrims
          iconId={iconId}
          animation={animation}
          animationSpeed={animationSpeed}
          animationRepeat={animationRepeat}
        />
      </svg>
    </div>
  );
}

// The glyph acting as a shape: its ink box (iconShapeViewBox, computed once per glyph) as the viewBox over the whole
// box, so there is no grid margin. The stroke stays non-scaling, so it may sit half a stroke past the edge
// (overflow visible), as a shape's border does. A glyph with no ink box (still loading) draws on the 0..24 grid.
function IconShapeGlyph({
  iconId,
  stroke,
  strokeWidth,
  fill,
  keepAspect,
  dash,
  animation,
  animationSpeed,
  animationRepeat,
}: {
  iconId: string | undefined;
  stroke: string;
  strokeWidth: number;
  fill: string;
  keepAspect: boolean;
  dash: string | null;
  animation?: IconAnimation;
  animationSpeed?: AnimationSpeed;
  animationRepeat?: boolean;
}) {
  const loaded = useIconCatalogs();
  const viewBox = (loaded ? iconShapeViewBox(getIcon(iconId).prims) : null) ?? '0 0 24 24';
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <svg
        className="h-full w-full overflow-visible"
        viewBox={viewBox}
        preserveAspectRatio={keepAspect ? 'xMidYMid meet' : 'none'}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={dash ?? undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
        data-icon-shape=""
      >
        <IconPrims
          iconId={iconId}
          shape
          animation={animation}
          animationSpeed={animationSpeed}
          animationRepeat={animationRepeat}
        />
      </svg>
    </div>
  );
}
