'use client';

import {
  EMPTY_CARD_VIEWER_LINE,
  EmptyCanvasArtFrame,
  EmptyCanvasCard,
} from '@liveworkspace/workbench/components/canvas/EmptyCanvasCard';
import { isTouchFirstSync } from '@liveworkspace/workbench/lib/responsive';

// A Participant's line. liveplanner shows no palette (plan-mode.md "No palette"), so a double-click is the one way
// they add to an empty tab, and it adds text. A finger's double-tap zooms instead (canvas-and-palette.md "Double-tap
// to zoom"), so a touch-first screen says where text can be added from.
export const EMPTY_CARD_ADD_TEXT_LINE = 'Nothing here yet. Double-click an empty spot to add text.';
export const EMPTY_CARD_TOUCH_LINE =
  'Nothing here yet. You can add text to it from a computer, and your view updates live.';

// liveplanner's empty-canvas card (docs/specs/026-plan/plan-mode.md "Starting a board"): the card every editor shares
// (@liveworkspace/workbench EmptyCanvasCard), shown to a Participant or Viewer on an empty tab. An Editor gets Start
// Planning instead. A Viewer reads the passive line, and so does a Participant on a tab that takes nothing from them;
// otherwise a Participant reads how they add text here.
export function EmptyCanvasBanner({
  tabId,
  tabName,
  canAddText,
}: {
  tabId: string;
  tabName: string;
  // A Participant whose double-click adds text to this tab now.
  canAddText: boolean;
}) {
  return (
    <EmptyCanvasCard
      tabId={tabId}
      tabName={tabName}
      art={<BoardArt />}
      line={
        !canAddText
          ? EMPTY_CARD_VIEWER_LINE
          : isTouchFirstSync()
            ? EMPTY_CARD_TOUCH_LINE
            : EMPTY_CARD_ADD_TEXT_LINE
      }
    />
  );
}

const BRAND = 'var(--color-brand-500)';
const LINE = 'color-mix(in srgb, var(--color-brand-500) 45%, transparent)';

// A board: three lanes of cards, one card on its way across. Decorative.
function BoardArt() {
  const card = (x: number, y: number, accent = false) => (
    <g>
      <rect
        x={x}
        y={y}
        width="24"
        height="11"
        rx="2.5"
        className="fill-white dark:fill-slate-900"
        stroke={accent ? BRAND : LINE}
        strokeWidth="1.3"
      />
      <path d={`M${x + 5} ${y + 5.5}h12`} stroke={LINE} strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
  return (
    <EmptyCanvasArtFrame>
      <path
        d="M16 14h24M48 14h24M80 14h24"
        stroke={BRAND}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {card(16, 22)}
      {card(16, 37)}
      {card(16, 52)}
      {card(48, 22, true)}
      {card(48, 37)}
      {card(80, 22)}
    </EmptyCanvasArtFrame>
  );
}
