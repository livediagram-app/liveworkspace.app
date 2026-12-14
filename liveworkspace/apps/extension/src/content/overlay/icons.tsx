// The overlay's icons: the apps' vendored Lucide glyphs drawn by a tiny local renderer, so the content script
// carries a few hundred bytes of path data rather than @liveworkspace/ui's index (ui/icons.tsx pulls that in).
import type { IconPrim } from '@liveworkspace/icons';
import {
  lucideArrowUpRight,
  lucideCheck,
  lucideChevronDown,
  lucideCopy,
  lucideExternalLink,
  lucideGrid3x3,
  lucideLink,
  lucidePanelRight,
  lucidePlus,
  lucideQuote,
  lucideScan,
  lucideSearch,
  lucideSparkles,
  lucideSquare,
  lucideType,
  lucideUndo2,
  lucideX,
} from '@liveworkspace/icons/lucide';

// The house weight (packages/icons weight.ts): 1.25px on screen, 1px at 12px and under.
const strokeFor = (size: number) => ((size <= 12 ? 1 : 1.25) * 24) / size;

function Prim({ p }: { p: IconPrim }) {
  switch (p.t) {
    case 'path':
      return <path d={p.d} />;
    case 'circle':
      return <circle cx={p.cx} cy={p.cy} r={p.r} />;
    case 'line':
      return <line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} />;
    case 'rect':
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={p.rx} />;
    case 'polyline':
      return <polyline points={p.points} />;
    case 'polygon':
      return <polygon points={p.points} />;
    case 'ellipse':
      return <ellipse cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} />;
    default:
      return null;
  }
}

export type IconProps = { size?: number; className?: string };

function glyph(prims: readonly IconPrim[], defaultSize: number) {
  return function Glyph({ size = defaultSize, className }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`shrink-0 ${className ?? ''}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeFor(size)}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {prims.map((p, i) => (
          <Prim key={i} p={p} />
        ))}
      </svg>
    );
  };
}

export const SearchIcon = glyph(lucideSearch, 20);
export const CloseIcon = glyph(lucideX, 16);
export const BoxIcon = glyph(lucideSquare, 18);
export const ArrowIcon = glyph(lucideArrowUpRight, 18);
export const TextIcon = glyph(lucideType, 18);
export const BlurIcon = glyph(lucideGrid3x3, 18);
export const UndoIcon = glyph(lucideUndo2, 18);
export const SparklesIcon = glyph(lucideSparkles, 16);
export const PlusIcon = glyph(lucidePlus, 16);
export const CaptureIcon = glyph(lucideScan, 16);
export const OpenIcon = glyph(lucideExternalLink, 14);
export const PanelIcon = glyph(lucidePanelRight, 14);
export const CopyIcon = glyph(lucideCopy, 14);
export const LinkIcon = glyph(lucideLink, 14);
export const CheckIcon = glyph(lucideCheck, 16);
export const ChevronDownIcon = glyph(lucideChevronDown, 14);
export const QuoteIcon = glyph(lucideQuote, 14);
