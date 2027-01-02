'use client';

// What the editors' panel shows (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: Home's
// dashboard", Work Tracker 2057): what is about the open item on top (This <Kind>, then Comments Here and Here Now), and
// under it Home's own dashboard, the very component Home draws (home/HomeDashboard.tsx) from the one saved layout, so a
// change in either place is in both. The header's slot (header-slot.tsx) holds New <Kind> (PanelNew.tsx), Open Explorer
// (PanelOpenExplorer.tsx) and the dashboard's Edit Widgets, in that order. Each dashboard widget opens the one widget
// menu every app's widgets share (PanelWidgetMenu.tsx). The two cards and the dashboard load as chunks of their own.

import { PaneDropCover, useFileDrop } from '../files/FileDrop';
import { HOME_PLACE, PanelUpload } from './PanelUpload';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { HomeWidgetId, Item } from '@liveworkspace/index-client';
import { canManage } from '../explorer/menus';
import { useExplorer } from '../explorer/context';
import type { HomeDashHost } from '../explorer/home/dash-host';
import { DashCard } from '../explorer/space-dash/DashCard';
import { CardAction } from '../explorer/space-dash/DashLink';
import { MUTED, SKELETON } from '../ui/classes';
import { PencilIcon } from '../ui/icons';
import { removeStored } from '../ui/storage';
import { usePanelHeaderSlot } from './header-slot';
import { PanelNew } from './PanelNew';
import { PanelOpenExplorer } from './PanelOpenExplorer';
import { PanelWidgetMenu, type OpenWidgetMenu } from './PanelWidgetMenu';
import type { PanelWidgetMenuKit, PanelWidgetMenuOpener } from './widget-menu-kit';

const loadCards = () => import('../explorer/space-dash/ItemCards');
const loadDashboard = () => import('../explorer/home/HomeDashboard');
const CommentsHereCard = lazy(() => loadCards().then((m) => ({ default: m.CommentsHereCard })));
const HereNowCard = lazy(() => loadCards().then((m) => ({ default: m.HereNowCard })));
const HomeDashboard = lazy(() => loadDashboard().then((m) => ({ default: m.HomeDashboard })));

/** Home's two columns from 50rem of dashboard, so the popover draws them on a small laptop's window too. */
const PANEL_SINGLE_BELOW = 800;
const START = { label: 'Edit Widgets', icon: <PencilIcon size={14} /> };
const HINT = 'Drag by the grip. Escape leaves without saving.';

// Where no host handed the widget menu in (a test, an older host): nothing opens, and the right-click is the page's.
const NO_OPENER: PanelWidgetMenuOpener<HomeWidgetId> = {
  onPointerDown: () => {},
  onContextMenu: () => {},
  onKeyDown: () => false,
};
const useNoOpener = <K,>(): PanelWidgetMenuOpener<K> => NO_OPENER as PanelWidgetMenuOpener<K>;
// While arranging, a press on a widget's edit bar is its grip's (a touch press and hold drags it), so the menu opens
// from the card under the bar.
const onEditBar = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[data-widget-edit-bar]') !== null;

export function PanelDashboard({
  thisItem,
  shareItem,
  currentId,
  aboutId,
  notice,
  sheet,
  canCreate = true,
  widgetMenu = null,
}: {
  /** The open item's card (CurrentItem or LocalCurrentItem); null with none. */
  thisItem: ReactNode;
  /** The index's item open in the editor, for This <Kind>'s Share; null for an Offline one. */
  shareItem: Item | null;
  currentId: string | null;
  /** The open item where the index has it, for Comments Here and Here Now; null for one kept only in this browser. */
  aboutId: string | null;
  /** The host's notice under the card (the sign-in bar). */
  notice?: ReactNode;
  /** A phone's sheet: one column, every control at least 44 px, no arranging. */
  sheet: boolean;
  /** The editor offers a New: New <Kind> stands first in the header (PanelNew.tsx). */
  canCreate?: boolean;
  /** The workbench's widget menu and its opener (widget-menu-kit.ts); none opens nothing. */
  widgetMenu?: PanelWidgetMenuKit | null;
}) {
  const { app, viewerId, hasInbox, kind, openDialog } = useExplorer();
  const slot = usePanelHeaderSlot();
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState<OpenWidgetMenu | null>(null);

  // The dashboard's code as the panel mounts, beside its reads.
  useEffect(() => {
    void loadCards();
    void loadDashboard();
  }, []);
  // The layout the panel kept of its own before it drew Home's: Home's wins (Work Tracker 2057).
  useEffect(
    () => removeStored(`liveworkspace:explorer-panel-layout:${viewerId ?? 'guest'}`),
    [viewerId],
  );

  const useOpener = widgetMenu?.useOpener ?? useNoOpener;
  const opener = useOpener<HomeWidgetId>(
    true,
    useCallback((id, at, _el, source) => setMenu({ id, at, source }), []),
  );
  const widgetProps = useCallback(
    (id: HomeWidgetId, name: string): HTMLAttributes<HTMLElement> =>
      widgetMenu
        ? {
            tabIndex: 0,
            role: 'group',
            'aria-label': name,
            'aria-haspopup': 'dialog',
            'aria-keyshortcuts': 'Shift+F10',
            onContextMenu: (e: MouseEvent<HTMLElement>) => {
              if (!onEditBar(e.target)) opener.onContextMenu(id, e);
            },
            onPointerDown: (e: PointerEvent<HTMLElement>) => {
              if (!onEditBar(e.target)) opener.onPointerDown(id, e);
            },
            onKeyDown: (e: KeyboardEvent<HTMLElement>) =>
              void opener.onKeyDown(id, e, { enter: true }),
          }
        : {},
    [widgetMenu, opener],
  );
  const host = useMemo<HomeDashHost>(
    () => ({
      openId: currentId,
      singleBelow: PANEL_SINGLE_BELOW,
      slot,
      start: START,
      hint: HINT,
      arrange: !sheet,
      onEditing: setEditing,
      menuOpen: menu !== null,
      widgetProps,
      menu: (api) =>
        widgetMenu ? (
          <PanelWidgetMenu
            Menu={widgetMenu.Menu}
            api={api}
            open={menu}
            onClose={() => setMenu(null)}
          />
        ) : null,
    }),
    [currentId, slot, sheet, menu, widgetProps, widgetMenu],
  );

  // New <Kind> and Open Explorer, before Edit Widgets (owner, 2026-12-29: "New Plan, Open Explorer, Edit Widgets"), at
  // once, while the dashboard's code lands. Their place stays while arranging, which holds the header alone, so they
  // come back before Edit Widgets and not after it.
  const doors = (
    <div data-panel-doors="" className={`items-center gap-1 ${editing ? 'hidden' : 'flex'}`}>
      {editing ? null : (
        <>
          {canCreate ? <PanelNew touch={sheet} /> : null}
          <PanelUpload touch={sheet} />
          <PanelOpenExplorer itemId={currentId} touch={sheet} />
        </>
      )}
    </div>
  );
  // Dropped on the panel, files go where its New and Upload Files put things.
  const fileDrop = useFileDrop(editing ? null : HOME_PLACE);
  const share = shareItem && canManage(shareItem) ? shareItem : null;
  return (
    <div
      data-panel-dashboard=""
      data-editing={editing ? '' : undefined}
      {...fileDrop.handlers}
      className="@container/dash relative flex flex-1 flex-col gap-4 p-4"
    >
      <PaneDropCover over={fileDrop.over} place={HOME_PLACE} inset />
      {slot ? createPortal(doors, slot) : doors}
      {thisItem ? (
        <DashCard
          id={`this-${app}`}
          title={`This ${kind.one}`}
          link={
            share ? (
              <CardAction
                label="Share"
                onClick={() => openDialog({ kind: 'share', item: share })}
              />
            ) : null
          }
        >
          <div className="flex flex-col gap-3">
            {thisItem}
            {notice}
          </div>
        </DashCard>
      ) : (
        notice
      )}
      {aboutId ? (
        <div
          data-panel-about=""
          // A card here fits its rows: the dashboards' unseen six-row room would push Home's dashboard out of sight. It
          // still stands while the read loads.
          className={`grid grid-cols-1 items-start gap-4 [&_[data-space-dash-room]>ul.invisible]:hidden ${hasInbox ? '@[34rem]/dash:grid-cols-2' : ''}`}
        >
          {hasInbox ? (
            <Suspense fallback={<CardLoading id="comments-here" title="Comments Here" />}>
              <CommentsHereCard itemId={aboutId} />
            </Suspense>
          ) : null}
          <Suspense fallback={<CardLoading id="here-now" title="Here Now" />}>
            <HereNowCard itemId={aboutId} />
          </Suspense>
        </div>
      ) : null}
      <div className="flex items-center gap-3 text-xs">
        <h2 className="m-0 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Your Dashboard
        </h2>
        <span aria-hidden className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        <span className={MUTED}>Same as Explorer Home</span>
      </div>
      <Suspense fallback={<div aria-hidden className={`h-72 rounded-[20px] ${SKELETON}`} />}>
        <HomeDashboard host={host} />
      </Suspense>
    </div>
  );
}

/** A card's place while its code lands. */
function CardLoading({ id, title }: { id: string; title: string }) {
  return (
    <DashCard id={id} title={title} busy>
      <div aria-hidden className={`h-5 ${SKELETON}`} />
    </DashCard>
  );
}
