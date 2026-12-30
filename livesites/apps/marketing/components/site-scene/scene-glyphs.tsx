// The editor's glyphs, as the scenes draw them: the same vendored Lucide icons the site editor uses
// (livesites/docs/specs/004-interface-design/iconography.md), from @liveworkspace/icons, so a scene's toolbar, Pages
// sidebar and panels carry the editor's own icons rather than look-alikes. Drawn on the 24-unit Lucide grid, scaled
// to `size` stage units, in the colour of the class given (currentColor).

import { primsBounds, type IconPrim } from '@liveworkspace/icons';
import {
  lucideArrowDown,
  lucideArrowLeft,
  lucideArrowRight,
  lucideArrowUp,
  lucideBell,
  lucideBookOpenText,
  lucideBriefcase,
  lucideCheck,
  lucideChevronDown,
  lucideChevronRight,
  lucideCircleHelp,
  lucideCopy,
  lucideDatabase,
  lucideEllipsis,
  lucideExternalLink,
  lucideEyeOff,
  lucideFileText,
  lucideGlobe,
  lucideHouse,
  lucideImage,
  lucideLayers,
  lucideLayoutTemplate,
  lucideLink,
  lucideLogIn,
  lucideMessageCircle,
  lucideMic,
  lucideMinus,
  lucideMonitor,
  lucidePalette,
  lucidePanelLeftClose,
  lucidePenTool,
  lucidePlus,
  lucidePuzzle,
  lucideQuote,
  lucideSearch,
  lucideSend,
  lucideShare2,
  lucideShuffle,
  lucideSlidersHorizontal,
  lucideSmartphone,
  lucideSmile,
  lucideSparkles,
  lucideSunMoon,
  lucideTablet,
  lucideTextAlignCenter,
  lucideTextAlignEnd,
  lucideTextAlignStart,
  lucideTrash2,
  lucideUndo2,
  lucideUsers,
  lucideWandSparkles,
  lucideX,
} from '@liveworkspace/icons/lucide';
import { Prims } from '@livesites/ui';
import type { Breakpoint } from '../site-mock/sites';

export const GLYPHS = {
  arrowDown: lucideArrowDown,
  arrowLeft: lucideArrowLeft,
  arrowRight: lucideArrowRight,
  arrowUp: lucideArrowUp,
  bell: lucideBell,
  book: lucideBookOpenText,
  briefcase: lucideBriefcase,
  check: lucideCheck,
  chevronDown: lucideChevronDown,
  chevronRight: lucideChevronRight,
  help: lucideCircleHelp,
  copy: lucideCopy,
  database: lucideDatabase,
  ellipsis: lucideEllipsis,
  open: lucideExternalLink,
  eyeOff: lucideEyeOff,
  page: lucideFileText,
  globe: lucideGlobe,
  house: lucideHouse,
  image: lucideImage,
  layers: lucideLayers,
  layout: lucideLayoutTemplate,
  link: lucideLink,
  logIn: lucideLogIn,
  comment: lucideMessageCircle,
  mic: lucideMic,
  minus: lucideMinus,
  monitor: lucideMonitor,
  palette: lucidePalette,
  collapse: lucidePanelLeftClose,
  pen: lucidePenTool,
  plus: lucidePlus,
  puzzle: lucidePuzzle,
  quote: lucideQuote,
  search: lucideSearch,
  send: lucideSend,
  share: lucideShare2,
  shuffle: lucideShuffle,
  sliders: lucideSlidersHorizontal,
  phone: lucideSmartphone,
  smile: lucideSmile,
  sparkles: lucideSparkles,
  sunMoon: lucideSunMoon,
  tablet: lucideTablet,
  alignStart: lucideTextAlignStart,
  alignCentre: lucideTextAlignCenter,
  alignEnd: lucideTextAlignEnd,
  trash: lucideTrash2,
  undo: lucideUndo2,
  users: lucideUsers,
  wand: lucideWandSparkles,
  x: lucideX,
} as const satisfies Record<string, readonly IconPrim[]>;

export type GlyphName = keyof typeof GLYPHS;

/** A breakpoint's device glyph, as the device selector and the Editing line's chip show it. */
export const DEVICE_GLYPH: Readonly<Record<Breakpoint, GlyphName>> = {
  desktop: 'monitor',
  tablet: 'tablet',
  phone: 'phone',
};

/** The editor's icon size at the scenes' UI scale: a 16 px icon drawn at 1440 shown on the 1200-unit stage. */
export const ICON = 13.5;

/**
 * One Lucide glyph, its top left at (x, y), `size` units square. Its colour is its class's text colour; `flip`
 * mirrors it (Redo is Undo turned round, as the editor draws it).
 */
const SHIFTS = new Map<GlyphName, number>();

/** How far, in the glyph's 24 units, to move it down so its ink sits in the middle of its box (up when negative). */
export function inkShift(name: GlyphName): number {
  let shift = SHIFTS.get(name);
  if (shift === undefined) {
    const b = primsBounds(GLYPHS[name]);
    shift = b ? (24 - b.maxY - b.minY) / 2 : 0;
    SHIFTS.set(name, shift);
  }
  return shift;
}

export function Glyph({
  name,
  x,
  y,
  size = ICON,
  className = 'text-slate-600 dark:text-slate-300',
  flip,
}: {
  name: GlyphName;
  x: number;
  y: number;
  size?: number;
  className?: string;
  flip?: boolean;
}) {
  const s = size / 24;
  // Centred on its ink, not its box (iconography.md): half the difference of its blank margins above and below.
  const top = y + inkShift(name) * s;
  const transform = flip
    ? `translate(${x + size} ${top}) scale(${-s} ${s})`
    : `translate(${x} ${top}) scale(${s})`;
  return (
    <g
      transform={transform}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Prims prims={GLYPHS[name]} />
    </g>
  );
}
