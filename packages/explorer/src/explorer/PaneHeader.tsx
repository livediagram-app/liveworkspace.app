'use client';

// The pane header (livediagram's PaneHeader): Back (the back bar's chevron, where there is a level above) and the title on the left; on the right the
// section's own actions, the List / Card / Details toggle, Help (where the host has an article for the view), and
// Create (the New menu's rows wherever it makes an item: New <kind>, New Folder where folders apply, New Project; a
// folder alone is one button). A phone's one-row
// toolbar (`phoneRow`, a team's Library; Work Tracker 1516): the section's actions at the left, New at the right, Help
// left to the page (the team's ⋯ menu), `leading` on its own row under it. A list's lens chips (`chips`) lead the
// controls' row, a title moving to its own line above it (Work Tracker 1607).

import type { App } from '@liveworkspace/index-client';
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useControlsSlot } from './space-tabs/controls-slot';
import { BackChevron, Button } from '@liveworkspace/ui';
import { CaretDownIcon, DetailsViewIcon, GridViewIcon, ListViewIcon, PlusIcon } from '../ui/icons';
import type { Placement } from '../types';
import { useExplorer } from './context';
import { HelpButton } from './HomeHero';
import { registerHomeLayoutSlot } from './home/home-layout-slot';
import { CreateMenu } from './NewChoices';
import { useExtras, type ViewModeTelemetry } from './extras';
import { useIsPhone } from './useViewMode';
import { HoverCard } from '@liveworkspace/ui';

export type ViewMode = 'list' | 'card' | 'details';
const VIEW_MODES: readonly ViewMode[] = ['list', 'card', 'details'];

export type Crumb = { name: string; onClick?: () => void };

export function PaneHeader({
  title,
  titleAfter,
  crumbs = [],
  onCreateItem,
  onCreateFolder,
  folderLabel = 'New Folder',
  uploadTo,
  actions,
  viewMode,
  onSetViewMode,
  viewModes,
  leading,
  createLabel = 'Create',
  phoneRow = false,
  chips,
  below,
}: {
  /** The pane's heading; left out where the page has its own (a team's Library tab), `leading` taking its place. */
  title?: string;
  /** What stands right after the heading (My Work's Pro badge, subscription.md "A team's page in the Explorer"). */
  titleAfter?: ReactNode;
  /** Where the pane sits, root first. With a level above, the header leads with Back, which opens that level, never
   *  the browser's history (one-explorer.md "The way back", Work Tracker 1634). */
  crumbs?: Crumb[];
  // New: the host app's kind, or `app`'s when New offers a choice (createChoices).
  onCreateItem?: (app?: App, variant?: string) => void;
  onCreateFolder?: () => void;
  folderLabel?: string;
  /** Where Create's Upload Files sends them (files/context.tsx). */
  uploadTo?: Placement | null;
  actions?: ReactNode;
  viewMode?: ViewMode;
  onSetViewMode?: (mode: ViewMode) => void;
  /** The layouts offered, where not all three. */
  viewModes?: readonly ViewMode[];
  /** What stands where the heading would (a team's Library tab: its kind chips). */
  leading?: ReactNode;
  /** The create menu's button ("Create"; "New" on a team's Library tab). */
  createLabel?: string;
  /** On a phone, one row that never wraps: `actions`, then New; `leading` under it, Help left out. */
  phoneRow?: boolean;
  /** The lens's chips: at the head of the controls' row, on the left (Work Tracker 1607). */
  chips?: ReactNode;
  /** What stands under the row (the lens's reported issues). */
  below?: ReactNode;
}) {
  const { helpHref, view } = useExplorer();
  const help = helpHref?.(view);
  const [createOpen, setCreateOpen] = useState(false);
  const [createButton, setCreateButton] = useState<HTMLButtonElement | null>(null);
  const slot = useControlsSlot();
  const phone = useIsPhone();
  const row = phoneRow && phone;
  // The level above the open one: Back's target, whatever lies behind in the browser.
  const up = crumbs.length >= 2 ? crumbs[crumbs.length - 2]! : null;
  // Create is a menu wherever it makes an item (one-explorer.md "The New menu's rows"): the host's New (every app's in no
  // app) and New Folder where the view holds folders, then New Project. Only a folder alone (Offline) is one button.
  const both = Boolean(onCreateItem);
  const single = both
    ? null
    : onCreateFolder
      ? { label: folderLabel, onClick: onCreateFolder }
      : null;
  // On a phone's one row New is as tall as the chip beside it (36px, 44px to a thumb).
  const createSize = row ? 'relative touch-target-y h-9 shadow-sm' : 'shadow-sm';
  const createButtonSize = row ? 'sm' : 'xs';
  const create = (
    <>
      {single ? (
        <Button
          size={createButtonSize}
          onClick={single.onClick}
          aria-label={single.label}
          className={createSize}
        >
          <PlusIcon />
          <span className="hidden sm:inline">{single.label}</span>
        </Button>
      ) : null}
      {both ? (
        <Button
          ref={setCreateButton}
          size={createButtonSize}
          onClick={() => setCreateOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={createOpen}
          className={createSize}
        >
          <PlusIcon />
          {createLabel}
          <CaretDownIcon />
        </Button>
      ) : null}
      {createOpen && onCreateItem ? (
        <CreateMenu
          anchor={createButton}
          label="Create"
          onClose={() => setCreateOpen(false)}
          onCreate={onCreateItem}
          folder={onCreateFolder ? { label: folderLabel, onCreate: onCreateFolder } : null}
          uploadTo={uploadTo}
        />
      ) : null}
    </>
  );
  if (row) {
    return (
      <div className="mb-4 flex flex-col gap-2">
        <div className="flex min-w-0 flex-nowrap items-center gap-2" data-phone-toolbar="">
          {actions}
          <div className="ml-auto flex shrink-0 items-center">{create}</div>
        </div>
        {leading}
      </div>
    );
  }
  const head =
    up || title !== undefined || leading ? (
      <>
        {up ? (
          <HoverCard
            title="Back"
            description={`Opens ${up.name}, the level above.`}
            className="mr-0.5 shrink-0"
          >
            <BackChevron label="Back" onClick={() => up.onClick?.()} />
          </HoverCard>
        ) : null}
        {title !== undefined ? (
          <>
            <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {title}
            </h1>
            {titleAfter}
          </>
        ) : (
          leading
        )}
      </>
    ) : null;
  const controlsInRow = (
    <>
      {actions}
      {viewMode && onSetViewMode ? (
        <ViewToggle mode={viewMode} onChange={onSetViewMode} modes={viewModes} />
      ) : null}
      {help ? <HelpButton href={help} /> : null}
      {create}
    </>
  );
  // On a wide screen under a space's tabs, the controls go up into the tab bar's right end (controls-slot.ts).
  const controls = slot ? createPortal(controlsInRow, slot) : controlsInRow;
  if (chips) {
    // One toolbar row (Work Tracker 1607): the lens's chips on the left, the controls on the right, a title on its
    // own line above. Below `sm` the chips take a line of their own under the controls (the title sharing the
    // controls' line). The width alone decides, never what is set, so setting a filter never moves the row; the
    // chips scroll sideways in their part and the controls never shrink, so a chip never runs under Create.
    return (
      <div className="mb-4" data-pane-toolbar="">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {head ? (
            <div
              className="flex min-w-0 basis-full items-center gap-2 max-sm:order-1 max-sm:flex-1 max-sm:basis-0"
              data-pane-title=""
            >
              {head}
            </div>
          ) : null}
          <div className="min-w-0 flex-1 max-sm:order-3 max-sm:basis-full" data-lens-slot="">
            {chips}
          </div>
          <div
            className="ml-auto flex shrink-0 items-center gap-2 max-sm:order-2"
            data-pane-controls=""
          >
            {controls}
          </div>
        </div>
        {below}
      </div>
    );
  }
  // The controls up in the tab bar: no row of its own, only what shows below it (a lens's issues), if anything.
  if (slot && !head)
    return (
      <>
        {controls}
        {below ? <div className="mb-4">{below}</div> : null}
      </>
    );
  // As tall as the chips' row above (40 px, no margin under it), so moving between Files and Assets or the Trash never
  // shifts Help or the list under it.
  return (
    <div className="mb-4">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        {/* A `leading` control in place of the heading takes the whole line on a phone, the actions
            wrapping under it: beside Help it was squeezed until its labels ran into each other. */}
        <div
          className={`flex min-w-[10rem] flex-1 items-center gap-2 ${title === undefined && leading ? 'max-sm:basis-full' : ''}`}
        >
          {head}
        </div>
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
          {/* Home's Edit Layout (home/home-layout-slot.ts); `contents`, so empty it takes no room. */}
          {view.kind === 'home' ? (
            <span ref={registerHomeLayoutSlot} data-home-layout-slot="" className="contents" />
          ) : null}
          {controls}
        </div>
      </div>
      {below}
    </div>
  );
}

const SEGMENTS =
  'flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800';
const segment = (active: boolean) =>
  `flex h-7 items-center justify-center rounded px-2 text-xs font-medium transition ${
    active
      ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-200'
      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
  }`;

// The telemetry name of a real switch to each layout (`UI / Toggled / <type>`).
const VIEW_TOGGLE_TELEMETRY = {
  list: 'ExplorerViewList',
  card: 'ExplorerViewCard',
  details: 'ExplorerViewDetails',
} as const satisfies Record<ViewMode, ViewModeTelemetry>;

function ViewToggle({
  mode,
  onChange,
  modes = VIEW_MODES,
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
  modes?: readonly ViewMode[];
}) {
  const { words } = useExplorer();
  const { onViewToggled } = useExtras();
  // Only a real switch is counted: pressing the side already on changes nothing.
  const choose = (next: ViewMode) => {
    if (next !== mode) onViewToggled?.(VIEW_TOGGLE_TELEMETRY[next]);
    onChange(next);
  };
  const button = (m: ViewMode, label: string, description: string, icon: ReactNode) =>
    modes.includes(m) ? (
      <HoverCard title={label} line={label} description={description}>
        <button
          type="button"
          onClick={() => choose(m)}
          aria-label={label}
          aria-pressed={mode === m}
          className={`${segment(mode === m)} w-7 px-0`}
        >
          {icon}
        </button>
      </HoverCard>
    ) : null;
  return (
    <div role="group" aria-label="View mode" className={`${SEGMENTS} max-sm:hidden`}>
      {button('list', 'List view', 'Compact rows.', <ListViewIcon />)}
      {button(
        'card',
        'Card view',
        `Cards with a large preview of each ${words.lowerOne}.`,
        <GridViewIcon />,
      )}
      {button(
        'details',
        'Details view',
        'A sortable table: type, comments, access, size and dates.',
        <DetailsViewIcon />,
      )}
    </div>
  );
}
