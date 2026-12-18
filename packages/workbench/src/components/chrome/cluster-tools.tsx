'use client';

// The corner's buttons as tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are
// tools"; blueprint FM14): every bottom-right cluster button but Undo / Redo, Style and the view controls is a tool in
// Tools, pinnable, and starts pinned exactly where and when its button showed. A cluster hands `usePublishClusterTools`
// the tools it offers now (null for one it does not), each with the segment it drew, so its pinned button keeps its
// name, hover card, pressed state and tour anchor. Built once here, so every editor's corner works the same way.
import { useState, type ComponentProps, type ReactNode } from 'react';
import { CountBadge } from '@liveworkspace/ui';
import { ClusterPopoverSegment } from '../canvas/ClusterPopoverButton';
import { useLatest } from '../../hooks/ui/useLatest';
import type { ChromeToolsGroup, ChromeToolsItem } from './ChromeToolsMenu';
import { usePublishToolsItems } from './tools-door';
import { toolViewSlot, useToolViewOpen } from './tool-view-portal';

/** The corner's old order, left to right, kept by the default pins (`cornerOrder`): a tool the person pinned follows. */
export const CORNER_ORDER = {
  session: 10,
  ai: 15,
  pages: 20,
  collaborate: 30,
  tidyUp: 40,
  layers: 41,
  board: 42,
  magnifier: 50,
} as const;

/** One corner button as a tool. */
export type ClusterTool = {
  id: string;
  /** Its name in Tools (and the bar's menu). */
  label: string;
  shortLabel?: string;
  /** Its one line in Tools. */
  description: string;
  icon: ReactNode;
  /** Its group in Tools: `canvas` unless it says (Collaborate's is `collaborate`). */
  group?: ChromeToolsGroup;
  /** Its place in the corner's old order (CORNER_ORDER), plus a step for a strip's later buttons. */
  cornerOrder: number;
  /** Its panel is open (a switch: it is on): Tools' icon and its pinned button show pressed. An `inTools` tool's
   *  button reads whether Tools is open at it instead. */
  open?: boolean;
  /** Opens or closes its panel above the button pressed (the Tools button, from Tools). None for an `inTools` tool. */
  onToggle?: (button: HTMLElement) => void;
  /** Opens inside Tools, as every tool there does (footer-tools-menu.md "A tool drawn by its editor"): its editor draws
   *  the body into its view through `ToolViewPortal` under its id (livediagram's Layers and Tidy Up). */
  inTools?: boolean;
  /** Inside Tools, a press outside leaves it open (`ChromeToolsItem.keepOpen`). */
  keepOpen?: boolean;
  /** Starts pinned (its button showed in the corner here, by default). True unless it says. */
  pinnedByDefault?: boolean;
  /** A count on its icon in Tools and on its pinned button (Collaborate's open threads). */
  count?: { value: number; one: string; many: string };
  /** Its own pinned button where the plain segment will not do (liveplanner's Trash, its count read live). It must draw
   *  from state it reads itself, as the item is rebuilt only when the fields above change. */
  pinnedButton?: ChromeToolsItem['pinnedButton'];
  /** Joined to the tool before it with no hairline when that tool shares its `seam` (livedesign's Contents, Photo,
   *  Inspect and Flow, one frame with no dividers before they were tools). */
  seam?: string;
  /** The segment it drew in the corner, which its pinned button keeps. */
  segment: {
    label: string;
    hoverTitle: string;
    hoverDescription: string;
    name?: string;
    dataTourId?: string;
    /** A switch rather than a popover (livedesign's Flow view). */
    toggle?: boolean;
  };
};

/** The tool's item for Tools and the bar; `press` opens it from a button (read at press time, so it is never stale). */
export function clusterToolItem(
  tool: ClusterTool,
  press: (id: string, button: HTMLElement) => void,
): ChromeToolsItem {
  const { segment, count } = tool;
  const badge =
    count && count.value > 0 ? <CountBadge count={count.value} tone="brand" /> : undefined;
  return {
    id: tool.id,
    group: tool.group ?? 'canvas',
    label: tool.label,
    ...(tool.shortLabel ? { shortLabel: tool.shortLabel } : {}),
    description: tool.description,
    icon: tool.icon,
    onSelect: (anchor) => {
      if (anchor) press(tool.id, anchor);
    },
    ...(tool.inTools ? { view: toolViewSlot(tool.id), fit: true } : {}),
    ...(tool.keepOpen ? { keepOpen: true } : {}),
    active: !!tool.open,
    pinnedByDefault: tool.pinnedByDefault ?? true,
    cornerOrder: tool.cornerOrder,
    ...(tool.seam ? { seam: tool.seam } : {}),
    ...(count ? { count } : {}),
    pinnedButton:
      tool.pinnedButton ??
      (({ divided, onPress }) => {
        const props = {
          label: segment.label,
          hoverTitle: segment.hoverTitle,
          hoverDescription: segment.hoverDescription,
          ...(segment.name ? { name: segment.name } : {}),
          ...(segment.dataTourId ? { dataTourId: segment.dataTourId } : {}),
          ...(segment.toggle ? { toggle: true } : {}),
          ...(badge ? { badge } : {}),
          icon: tool.icon,
          divided,
          onTogglePopover: onPress,
        };
        return tool.inTools ? (
          <InToolsSegment id={tool.id} {...props} />
        ) : (
          <ClusterPopoverSegment {...props} popoverOpen={!!tool.open} />
        );
      }),
  };
}

// An `inTools` tool's button: pressed while Tools is open at it, read live so the item never rebuilds for it.
function InToolsSegment({
  id,
  ...props
}: { id: string } & Omit<ComponentProps<typeof ClusterPopoverSegment>, 'popoverOpen'>) {
  return <ClusterPopoverSegment {...props} popoverOpen={useToolViewOpen(id)} />;
}

/** A corner tool's button as the pinned bar draws it, on its own (a test, or a corner that draws one fixed). */
export function ClusterToolButton({
  tool,
  divided = false,
}: {
  tool: ClusterTool;
  divided?: boolean;
}) {
  const onPress = (button: HTMLElement) => tool.onToggle?.(button);
  return (
    <>
      {clusterToolItem(tool, (_, button) => onPress(button)).pinnedButton?.({ divided, onPress })}
    </>
  );
}

type Offered = ClusterTool | null | false | undefined;

// What makes a new item: everything drawn but the icon and the toggle (an icon is the same glyph each render; the toggle
// is read when pressed).
function signature(tools: readonly ClusterTool[]): string {
  return JSON.stringify(
    tools.map((t) => [
      t.id,
      t.label,
      t.shortLabel,
      t.description,
      t.group,
      t.cornerOrder,
      t.open,
      t.pinnedByDefault,
      t.count?.value,
      t.count?.one,
      t.count?.many,
      t.segment,
      t.inTools,
      t.keepOpen,
    ]),
  );
}

/** Puts the corner's tools offered now in Tools (and so the pinned bar) under `key` while the caller is mounted. The
 *  items change only when what they draw does, so a cluster rendering again redraws neither Tools nor the bar. */
export function usePublishClusterTools(key: string, offered: readonly Offered[]): void {
  const tools = offered.filter((t): t is ClusterTool => !!t);
  const toggles = useLatest(tools);
  const sig = signature(tools);
  // Rebuilt as it renders when what they draw changes (React's "storing information from previous renders").
  const [built, setBuilt] = useState<{ sig: string; items: readonly ChromeToolsItem[] } | null>(
    null,
  );
  let items = built?.items ?? NONE;
  if (built?.sig !== sig) {
    const press = (id: string, button: HTMLElement) =>
      toggles.current.find((t) => t.id === id)?.onToggle?.(button);
    items = tools.length ? tools.map((t) => clusterToolItem(t, press)) : NONE;
    setBuilt({ sig, items });
  }
  usePublishToolsItems(key, items);
}

const NONE: readonly ChromeToolsItem[] = [];
