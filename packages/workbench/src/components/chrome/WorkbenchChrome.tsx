'use client';

// The chrome of an editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md "Presentation and
// UX", WB34, WB59 in every product): an **Open in <app>** link at the tab bar's right end, beside Search and
// Settings, where no docked panel can cover it, that opens the item (or, in a workspace frame's Explorer, the view)
// in a full tab; a workspace frame's **Back**, to where the item was opened from; and, once the session has ended
// unrenewed or revoked, the line at the top centre that says how to edit again. Every app draws this one; each binds
// its name, its item's noun and where its Back sits (its components/chrome/WorkbenchChrome.tsx).
import type { ComponentType, ReactNode } from 'react';
import { HoverCard, lucideGlyph } from '@liveworkspace/ui';
import { lucideArrowLeft } from '@liveworkspace/icons/lucide';
import { CHROME_BTN, CHROME_BTN_LABELLED, ChromeLabel } from './chrome-button';
import { OpenExternalIcon } from './EmbedChrome';
import { TOOLBAR_CONTROL_REST } from './toolbar-surface';
import { ToolbarMenuCard } from './ToolbarMenuCard';

// Why a workbench session ended (each product's api-schema `WorkbenchEndReason`, the same union in every app).
export type WorkbenchEndReason = 'expired' | 'revoked' | 'trashed' | 'refused';

function reconnectLine(workbenchName: string): string {
  return `Reconnect in ${workbenchName} to keep editing.`;
}

// The canvas card's glyph matches the toolbar's 18px icons; the tab bar's matches its 14px neighbours.
const CardBackGlyph = lucideGlyph(lucideArrowLeft, 18);
const TabBarBackGlyph = lucideGlyph(lucideArrowLeft, 14);

// `href`: the app's own address for what the frame shows (its item's route, or an Explorer view's). `itemNoun`
// names the item in the hover card ("Opens this canvas in a full tab."), unless `description` says otherwise.
export function WorkbenchOpenLink({
  appName,
  itemNoun,
  href,
  labelled,
  description = `Opens this ${itemNoun} in a full tab.`,
}: {
  appName: string;
  itemNoun: string;
  href: string;
  labelled: boolean;
  description?: string;
}) {
  const title = `Open in ${appName}`;
  return (
    <HoverCard title={title} description={description}>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${title} (opens in a new tab)`}
        className={labelled ? `${CHROME_BTN} ${CHROME_BTN_LABELLED}` : CHROME_BTN}
      >
        <OpenExternalIcon />
        <ChromeLabel show={labelled}>{title}</ChromeLabel>
      </a>
    </HoverCard>
  );
}

// The card a canvas's Back sits in: the shared ToolbarMenuCard, or an app's own where its card differs (livediagram
// packs its buttons' touch pads, PACKED_TOOLBAR_ITEMS).
export type WorkbenchBackCard = ComponentType<{
  inline: boolean;
  region?: 'header';
  joinedWidth?: number;
  children: ReactNode;
}>;

// A workspace frame's Back (WB59) on a canvas: the card at the canvas's top left, where the app's Explorer menu
// button sits, level with the palette strip, which keeps clear of it; the first of the canvas's controls and the
// editor's Header region for F6. Labelled from `sm` up; the glyph alone on a phone and `inline` in the strip's row.
// `joinedWidth`: Pages mode's docked Contents sidebar the card heads (ToolbarMenuCard), where an app has one.
export function WorkbenchBackButton({
  onBack,
  backTitle,
  inline = false,
  joinedWidth,
  Card = ToolbarMenuCard,
}: {
  onBack: () => void;
  backTitle: string;
  inline?: boolean;
  joinedWidth?: number;
  Card?: WorkbenchBackCard;
}) {
  return (
    <Card inline={inline} region="header" {...(joinedWidth === undefined ? {} : { joinedWidth })}>
      <HoverCard title="Back" description={`Back to ${backTitle}.`}>
        <button
          type="button"
          onClick={onBack}
          aria-label={`Back to ${backTitle}`}
          className={`flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-md transition sm:px-2 ${TOOLBAR_CONTROL_REST}`}
        >
          <CardBackGlyph />
          {inline ? null : (
            <span className="hidden text-[13px] font-medium leading-none sm:inline">Back</span>
          )}
        </button>
      </HoverCard>
    </Card>
  );
}

// A workspace frame's Back (WB59) in an app with no canvas corner (liveplanner): the tab bar's first control,
// labelled like its neighbours from `sm` up, an icon on a phone.
export function WorkbenchTabBarBackButton({
  onBack,
  backTitle,
  labelled,
}: {
  onBack: () => void;
  backTitle: string;
  labelled: boolean;
}) {
  return (
    <HoverCard title="Back" description={`Back to ${backTitle}.`}>
      <button
        type="button"
        onClick={onBack}
        aria-label={`Back to ${backTitle}`}
        className={labelled ? `${CHROME_BTN} ${CHROME_BTN_LABELLED}` : CHROME_BTN}
      >
        <TabBarBackGlyph />
        <ChromeLabel show={labelled}>Back</ChromeLabel>
      </button>
    </HoverCard>
  );
}

export function WorkbenchReconnectLine({
  workbenchName,
  ended,
}: {
  workbenchName: string;
  ended: Exclude<WorkbenchEndReason, 'refused'> | null;
}) {
  const reconnect = ended === 'expired' || ended === 'revoked';
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-3 left-1/2 z-[var(--z-chrome)] -translate-x-1/2"
    >
      {reconnect ? (
        <p className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 shadow-sm dark:bg-amber-950 dark:text-amber-100">
          {reconnectLine(workbenchName)}
        </p>
      ) : null}
    </div>
  );
}
