'use client';
// The site editor's small shared parts (docs/specs/004-interface-design/site-editor.md "The chrome"): a toolbar button
// and the panel shell, built from the toolbar surface, the docked sidebar and the phone drawer every editor uses. On a
// desktop a panel is the right panel, docked down the canvas's right and joined to the Share card above it
// ("Joined to the corners"); on a phone, a bottom sheet.
import { useState, type ReactNode } from 'react';
import { CountBadge, HoverCard, lucideGlyph } from '@livesites/ui';
import { HeaderCloseWell } from '@liveworkspace/ui';
import { PhoneDrawer } from '@liveworkspace/workbench/components/primitives/PhoneDrawer';
import { DockedSidebar } from '@liveworkspace/workbench/components/canvas/DockedSidebar';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { toolbarTopClearancePx } from '@/lib/canvas-chrome';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import type { HelpArticleKey } from '@/lib/help-articles';
import { SITE_RIGHT_PANEL_WIDTH, useSiteRightPanel } from './chrome/right-panel';
import { useSite } from './useSite';
import { setPanelFolded, usePanelFolded } from './panel-folds';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import {
  lucideArrowUpDown,
  lucideBrush,
  lucideChevronDown,
  lucideCrop,
  lucideEye,
  lucideGrid3x3,
  lucideImage,
  lucideLayers,
  lucideLayoutGrid,
  lucideLink,
  lucidePaintBucket,
  lucidePalette,
  lucidePanelsTopLeft,
  lucideScaling,
  lucideSend,
  lucideShapes,
  lucideBuilding2,
  lucideSmartphone,
  lucideTextCursorInput,
  lucideSmile,
  lucideSparkles,
  lucideStamp,
  lucideType,
} from '@liveworkspace/icons/lucide';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  TOOLBAR_CONTROL_PRESSED,
  TOOLBAR_CONTROL_REST,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';

export function ToolButton({
  label,
  description,
  icon,
  pressed = false,
  showLabel = false,
  onClick,
  disabled = false,
  testId,
  badge,
}: {
  label: string;
  description: string;
  icon: ReactNode;
  pressed?: boolean;
  showLabel?: boolean;
  onClick: () => void;
  disabled?: boolean;
  testId?: string;
  /** A count beside the label (counts.md): a Participant's open threads on Comment. */
  badge?: number | undefined;
}) {
  return (
    <HoverCard title={label} description={description}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        data-testid={testId}
        onClick={onClick}
        className={`touch-target-packed relative flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors duration-micro disabled:cursor-not-allowed disabled:opacity-40 ${
          showLabel ? 'px-2.5' : 'w-9'
        } ${pressed ? TOOLBAR_CONTROL_PRESSED : TOOLBAR_CONTROL_REST}`}
      >
        {icon}
        {showLabel ? <span className="text-optical-line whitespace-nowrap">{label}</span> : null}
        {showLabel && badge ? <CountBadge count={badge} tone="brand" /> : null}
      </button>
    </HoverCard>
  );
}

/** A panel: the right panel on a desktop (docked, joined to the Share card), a bottom sheet on a phone. */
export function SitePanel({
  name,
  title,
  help,
  onClose,
  actions,
  count,
  children,
  footer,
  opensDialogs = false,
}: {
  name: string;
  title: string;
  // The panel's help article: Help is the left half of the header's Help and close pill (the Modal rules' "Help and
  // close, one pill"; close-button.md "Help and the close, one well").
  help: HelpArticleKey;
  // Beside the title in a quieter tone: the Pages sheet's page count, as the Pages sidebar's head shows it.
  count?: number;
  onClose: () => void;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** It opens a dialog of its own, which on a phone must draw over its sheet: the sheet stands at the dialogs' layer,
   *  under whatever opens after it. */
  opensDialogs?: boolean;
}) {
  const phone = useIsMobileViewport();
  const { canEdit } = useSite();
  const right = useSiteRightPanel(canEdit);
  const toolbarScale = useUiScale('toolbar');
  const panelScale = useUiScale('panels');
  const header = (
    <div className="flex min-h-14 shrink-0 items-center gap-1 border-b border-slate-100 py-1.5 pl-4 pr-2.5 dark:border-slate-800">
      <h2 className="flex min-w-0 flex-1 items-baseline gap-1.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
        {title}
        {count !== undefined ? (
          <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {count}
          </span>
        ) : null}
      </h2>
      {actions}
      <HeaderCloseWell
        help={<HelpArticleLink article={help} variant="header" />}
        closeLabel={`Close ${title}`}
        onClose={onClose}
      />
    </div>
  );
  if (phone) {
    return (
      <PhoneDrawer name={name} onClose={onClose} layer={opensDialogs ? 'modal' : 'popover'}>
        <div className="flex max-h-[min(78dvh,640px)] min-h-0 flex-col">
          {header}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          {footer}
        </div>
      </PhoneDrawer>
    );
  }
  return (
    <DockedSidebar
      side="right"
      label={name}
      top={toolbarTopClearancePx(toolbarScale)}
      width={SITE_RIGHT_PANEL_WIDTH}
      scale={panelScale}
      joined
      data={{
        'data-site-right-panel': '',
        'data-floating-panel': '',
        ...(right.lane ? {} : { 'data-floating': '' }),
      }}
    >
      <section
        aria-label={title}
        className="flex min-h-0 flex-1 flex-col"
        onWheel={(e) => e.stopPropagation()}
      >
        {header}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer}
      </section>
    </DockedSidebar>
  );
}

/** A labelled group inside a panel. */
const FoldChevron = lucideGlyph(lucideChevronDown, 14);

// Each group's glyph by its title, beside it in the heading (Thomas, 2026-12-29: "Add Icons to the right sidebar
// categories"); a group of items (FAQ questions, buttons, ...) and any other takes Layers.
const GROUP_GLYPHS: Record<string, ReturnType<typeof lucideGlyph>> = {
  Layout: lucideGlyph(lucideLayoutGrid, 14),
  Background: lucideGlyph(lucidePaintBucket, 14),
  Colour: lucideGlyph(lucidePalette, 14),
  Content: lucideGlyph(lucideType, 14),
  Field: lucideGlyph(lucideTextCursorInput, 14),
  Frame: lucideGlyph(lucideCrop, 14),
  Icon: lucideGlyph(lucideSmile, 14),
  Image: lucideGlyph(lucideImage, 14),
  Link: lucideGlyph(lucideLink, 14),
  Links: lucideGlyph(lucideLink, 14),
  Logo: lucideGlyph(lucideShapes, 14),
  'Details Sit': lucideGlyph(lucideLayoutGrid, 14),
  Pictures: lucideGlyph(lucideImage, 14),
  'Item Parts': lucideGlyph(lucideType, 14),
  'When Scrolling': lucideGlyph(lucideArrowUpDown, 14),
  'Logo Style': lucideGlyph(lucideBuilding2, 14),
  Template: lucideGlyph(lucideBrush, 14),
  Motion: lucideGlyph(lucideSparkles, 14),
  Orientation: lucideGlyph(lucideSmartphone, 14),
  Pattern: lucideGlyph(lucideGrid3x3, 14),
  'Where Answers Go': lucideGlyph(lucideSend, 14),
  Size: lucideGlyph(lucideScaling, 14),
  Visibility: lucideGlyph(lucideEye, 14),
  'Around the Pages': lucideGlyph(lucidePanelsTopLeft, 14),
  'Built with livesites': lucideGlyph(lucideStamp, 14),
};
const GroupFallback = lucideGlyph(lucideLayers, 14);

/** A group of the Design panel: its name folds and unfolds it (panel-folds.ts). */
export function PanelSection({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const folded = usePanelFolded(title);
  const Glyph = GROUP_GLYPHS[title] ?? GroupFallback;
  // Clipped while it moves: from a fold until it has finished opening. Worked out as the fold changes, in render
  // (React's state from a changed value), not in an effect.
  const [moving, setMoving] = useState(folded);
  const [was, setWas] = useState(folded);
  if (was !== folded) {
    setWas(folded);
    // No transition runs under reduced motion, so nothing would say an opening has finished.
    setMoving(folded || !prefersReducedMotion());
  }
  return (
    // Each group of related settings in a container of its own, so the categories read apart at a glance
    // (site-editor.md "Design panel"; Thomas, 2026-12-29: "related settings should be grouped together"), every other
    // one on the second tint (panel-even, globals.css) so neighbours never run into one.
    <section
      data-panel-section={title}
      className="mx-3 mt-3 rounded-xl border border-slate-200/80 bg-slate-100/60 last:mb-3 panel-even:border-slate-200 panel-even:bg-white panel-even:shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:panel-even:shadow-none dark:border-slate-700/50 dark:bg-slate-950/25 dark:panel-even:border-slate-700/80 dark:panel-even:bg-slate-800/90"
    >
      {/* The whole heading row folds it, edge to edge of the card, so a folded group opens from anywhere on it and an
          open one closes from anywhere along its top (Thomas, 2026-12-29); its chevron always ends the row, past any
          aside (a count, Play), so every group's sits on one line. A press on a control in the aside is its own. */}
      <div
        className="group/fold flex cursor-pointer items-center gap-2 pr-3.5"
        onClick={(e) => {
          if ((e.target as Element).closest('[data-panel-aside] button, [data-panel-aside] a'))
            return;
          setPanelFolded(title, !folded);
        }}
      >
        <h3 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={!folded}
            className="flex w-full cursor-pointer items-center gap-1.5 rounded-tl-xl py-3 pl-3.5 text-left text-xs font-semibold text-slate-500 outline-none transition-colors duration-micro group-hover/fold:text-slate-800 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 motion-reduce:transition-none dark:text-slate-400 dark:group-hover/fold:text-slate-100"
          >
            <Glyph className="shrink-0 opacity-80" />
            <span className="min-w-0 flex-1 truncate">{title}</span>
          </button>
        </h3>
        {folded || !aside ? null : (
          <div data-panel-aside="" className="shrink-0">
            {aside}
          </div>
        )}
        <FoldChevron
          aria-hidden
          className={`shrink-0 text-slate-500 transition-[transform,color] duration-200 ease-out group-hover/fold:text-slate-800 motion-reduce:transition-none dark:text-slate-400 dark:group-hover/fold:text-slate-100 ${folded ? '-rotate-90' : ''}`}
        />
      </div>
      {/* Its settings ease open and shut (the KB's UI Motion rule): the row's height runs from 0fr to 1fr, still under
          reduced motion. Kept mounted and inert while folded; clipped only while folded or moving, so focus rings and
          slider thumbs are never cut off once it is open. */}
      <div
        data-panel-body=""
        inert={folded || undefined}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && !folded) setMoving(false);
        }}
        // One column no wider than the card: an auto column would grow to its widest line's own width (a long
        // paragraph's row in Paragraphs), pushing the rows' More past the panel's edge.
        className={`grid grid-cols-[minmax(0,1fr)] px-3.5 transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${folded ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}
      >
        <div className={`min-h-0 ${folded || moving ? 'overflow-hidden' : ''}`}>
          <div className="pb-3">{children}</div>
        </div>
      </div>
    </section>
  );
}
