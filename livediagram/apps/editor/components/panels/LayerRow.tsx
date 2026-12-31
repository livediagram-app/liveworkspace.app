import { sanitizedHtml } from '@liveworkspace/trusted-types/sanitize';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { isLayerLocked, isLayerVisible, layerOpacityOf, type Layer } from '@livediagram/document';
import { InlineRenameInput } from '@liveworkspace/workbench/components/primitives/InlineRenameInput';
import { onMouseHover } from '@liveworkspace/workbench/components/primitives/hover-preview';
import {
  EllipsisIcon,
  GripIcon,
  LockIcon,
  RowEyeIcon,
  RowEyeOffIcon,
  UnlockIcon,
} from '@liveworkspace/workbench/components/panels/layers-panel-icons';
import { HoverCard, Tooltip, htmlProps } from '@livediagram/ui';

// ONE ROW OF THE LAYERS PANEL (docs/specs/006-document/layers.md "The Layers panel"): grip ·
// preview · name over a meta line · lock · eye · options.
//
// Split out of LayersPanel because it is the part that grows: the panel around it is a header, a
// list and a footer; the row is where every per-layer affordance lands.
//
// The flags are derived here rather than passed: they are all pure functions of the layer and the
// panel's active id, so deriving them at the top of the row keeps the caller's map body short.

// Controls that only matter on the row you are looking at: shown on hover, on keyboard focus, on
// the active row, and always where there is no hover (touch).
const REVEAL =
  'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';

// The unlocked padlock, shown only on hover or focus, takes no width while it is out of sight, so the name and meta
// line run to the eye (Work Tracker 1796: "36 elements · Hidd..." with an unseen padlock's 40px to spare). It opens
// to its 32px leftward on hover, on keyboard focus anywhere in the row (not a click's focus, which would hold it open
// after the eye is clicked and the pointer leaves), and always where there is no hover (touch),
// so the eye after it never moves under a pointer; still in the Tab order while closed, so focus reaches it and opens
// it.
const COLLAPSED =
  'w-0 opacity-0 group-hover:w-8 group-hover:opacity-100 group-has-[:focus-visible]:w-8 group-has-[:focus-visible]:opacity-100 [@media(hover:none)]:w-8 [@media(hover:none)]:opacity-100';

// The meta line under a layer's name: how much is on it, then any state that changes how it
// renders or behaves. Exported for its test.
export function layerMetaLine(layer: Layer, count: number, showCount: boolean): string {
  const parts: string[] = [];
  if (count === 0) parts.push('Empty');
  else if (showCount) parts.push(`${count} ${count === 1 ? 'element' : 'elements'}`);
  const opacity = layerOpacityOf(layer);
  if (opacity < 1) parts.push(`${Math.round(opacity * 100)}% opacity`);
  if (isLayerLocked(layer)) parts.push('Locked');
  if (!isLayerVisible(layer)) parts.push('Hidden');
  return parts.join(' · ');
}

export function LayerRow({
  layer,
  activeLayerId,
  counts,
  showPreview,
  showCount,
  thumbViewBox,
  thumbMarkup,
  renamingId,
  setRenamingId,
  commitRename,
  dragId,
  dropTargetId,
  dropEdge,
  enterRowPreview,
  leaveRowPreview,
  rowPointerDown,
  rowPointerMove,
  rowPointerUp,
  rowPointerCancel,
  openRowMenu,
  onSelectLayer,
  onToggleVisibility,
  onToggleLock,
}: {
  layer: Layer;
  activeLayerId: string | null;
  counts: Map<string, number>;
  showPreview: boolean;
  showCount: boolean;
  thumbViewBox: string | null;
  thumbMarkup: Map<string, string>;
  renamingId: string | null;
  setRenamingId: (id: string | null) => void;
  commitRename: (name: string) => void;
  dragId: string | null;
  dropTargetId: string | null;
  dropEdge: 'top' | 'bottom' | null;
  enterRowPreview: (id: string) => void;
  leaveRowPreview: () => void;
  rowPointerDown: (id: string) => (e: ReactPointerEvent<HTMLElement>) => void;
  rowPointerMove: (e: ReactPointerEvent<HTMLElement>) => void;
  rowPointerUp: (e: ReactPointerEvent<HTMLElement>) => void;
  rowPointerCancel: () => void;
  openRowMenu: (id: string, anchor: HTMLElement) => void;
  onSelectLayer: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
}) {
  const active = layer.id === activeLayerId;
  const visible = isLayerVisible(layer);
  const locked = isLayerLocked(layer);
  const count = counts.get(layer.id) ?? 0;
  const renaming = renamingId === layer.id;
  const dropHere = dropTargetId === layer.id ? dropEdge : null;
  const markup = thumbMarkup.get(layer.id);
  const meta = layerMetaLine(layer, count, showCount);
  return (
    <li
      data-layer-id={layer.id}
      aria-current={active || undefined}
      onPointerEnter={onMouseHover(() => enterRowPreview(layer.id))}
      onPointerLeave={onMouseHover(leaveRowPreview)}
      onPointerDown={rowPointerDown(layer.id)}
      onPointerMove={rowPointerMove}
      onPointerUp={rowPointerUp}
      onPointerCancel={rowPointerCancel}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openRowMenu(layer.id, e.currentTarget);
      }}
      className={
        'group relative flex min-h-[60px] cursor-pointer select-none items-center gap-2 rounded-xl py-1.5 pl-4 pr-1.5 transition ' +
        (active
          ? 'bg-brand-50 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-500/30 '
          : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 ') +
        (dragId === layer.id ? 'opacity-40 ' : '')
      }
      onClick={() => onSelectLayer(layer.id)}
      onDoubleClick={() => setRenamingId(layer.id)}
    >
      {dropHere ? (
        <span
          aria-hidden
          data-testid="layer-drop-line"
          className={
            'pointer-events-none absolute inset-x-2 h-0.5 rounded-full bg-brand-500 dark:bg-brand-400 ' +
            (dropHere === 'top' ? '-top-[3px]' : '-bottom-[3px]')
          }
        />
      ) : null}
      {/* In the row's leading padding, so it costs the name no width. `touch-none`: a finger on it drags the row, where
          one on the rest of the row scrolls the list. */}
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 flex w-4 cursor-grab touch-none items-center justify-center text-slate-400 dark:text-slate-400 ${active ? '' : REVEAL}`}
      >
        <GripIcon />
      </span>
      {showPreview ? (
        <span
          className={
            'flex h-12 w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white transition dark:bg-slate-950 ' +
            (count === 0
              ? 'border border-dashed border-slate-300 dark:border-slate-600 '
              : 'border border-slate-200 shadow-sm dark:border-slate-700 ') +
            (visible ? '' : 'opacity-40')
          }
        >
          {thumbViewBox && markup ? (
            <svg
              viewBox={thumbViewBox}
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full p-0.5"
              aria-hidden
              {...htmlProps(sanitizedHtml(markup, 'svg-content'))}
            />
          ) : null}
        </span>
      ) : null}
      {/* Takes all the row's free width; a name or meta line still too long ends in an ellipsis, its full words in a
          tooltip (only while cut) and in the row's text for a screen reader. */}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 pl-0.5">
        {renaming ? (
          <InlineRenameInput
            initial={layer.name}
            onCommit={commitRename}
            onCancel={() => setRenamingId(null)}
            ariaLabel="Layer name"
            className="w-full min-w-0 rounded-md border border-brand-300 bg-white px-1.5 py-0.5 text-[13px] text-slate-800 dark:border-brand-500/50 dark:bg-slate-900 dark:text-slate-100"
          />
        ) : (
          <Tooltip label={layer.name}>
            <span
              className={
                'truncate text-[13px] ' +
                (active
                  ? 'font-semibold text-brand-700 dark:text-brand-200'
                  : 'font-medium text-slate-800 dark:text-slate-100') +
                (visible ? '' : ' opacity-50')
              }
            >
              {layer.name}
            </span>
          </Tooltip>
        )}
        <Tooltip label={meta}>
          <span className="truncate text-[11px] text-slate-600 dark:text-slate-400">{meta}</span>
        </Tooltip>
      </span>
      {/* The row's buttons sit flush, one cluster: the gap between them was width the meta line needed. */}
      <span className="flex shrink-0 items-center">
        <RowToggle
          label={locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
          title={locked ? 'Unlock Layer' : 'Lock Layer'}
          description={
            locked
              ? 'Let this layer’s elements be selected and edited again.'
              : 'Freeze this layer: its elements stay visible but can’t be selected.'
          }
          pressed={locked}
          className={
            locked
              ? 'w-8 text-brand-700 dark:text-brand-300'
              : `text-slate-400 dark:text-slate-400 ${active ? 'w-8' : COLLAPSED}`
          }
          onClick={() => onToggleLock(layer.id)}
        >
          {locked ? <LockIcon /> : <UnlockIcon />}
        </RowToggle>
        <RowToggle
          label={visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
          title={visible ? 'Hide Layer' : 'Show Layer'}
          description={
            visible ? 'Hide every element on this layer.' : 'Show this layer’s elements again.'
          }
          pressed={!visible}
          className={
            visible
              ? 'w-8 text-slate-500 dark:text-slate-400'
              : 'w-8 text-slate-400 dark:text-slate-400'
          }
          onClick={() => onToggleVisibility(layer.id)}
        >
          {visible ? <RowEyeIcon /> : <RowEyeOffIcon />}
        </RowToggle>
        <HoverCard title="Layer Options" description="Opacity, restack, merge, rename and more.">
          <button
            type="button"
            aria-label={`${layer.name} options`}
            aria-haspopup="menu"
            onClick={(e) => {
              e.stopPropagation();
              openRowMenu(layer.id, e.currentTarget);
            }}
            // Keeps its width while out of sight, so the eye before it never moves as the pointer enters the row.
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200 ${active ? '' : REVEAL}`}
          >
            <EllipsisIcon />
          </button>
        </HoverCard>
      </span>
    </li>
  );
}

// A 32px icon toggle on the row (its width from `className`: `w-8`, or COLLAPSED while out of sight): stops the click
// from also activating the row.
function RowToggle({
  label,
  title,
  description,
  pressed,
  className,
  onClick,
  children,
}: {
  label: string;
  title: string;
  description: string;
  pressed: boolean;
  className: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <HoverCard title={title} description={description}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className={`flex h-8 shrink-0 items-center justify-center overflow-hidden rounded-lg transition-[width,opacity,background-color,color] motion-reduce:transition-none hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 ${className}`}
      >
        {children}
      </button>
    </HoverCard>
  );
}
