'use client';

// The element menu's quick bar (docs/specs/008-canvas/element-menu-quick-bar.md): a row of glyph buttons above the
// menu's first category, so what gets reached for on any element is one press away rather than inside a category.
// Assign Action, Add Comment, Add Link and Add Note at the left (an element that has one says so, tinted, and the
// button reads View / Edit); Clear Styles alone at the right, apart from them, as it changes the element's look rather
// than attaching to it. Each button closes the menu as it runs, as the tiles it replaces did.
import {
  elementResourceOptions,
  appLinkModes,
  type AppLinkMode,
  type ResourceOption,
} from '@liveworkspace/workbench/components/palette/element-resources';
import type { ReactNode } from 'react';
import { type BoxedElement, type Element } from '@livedesign/design';
import { MenuActionRow } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { ClearStylesGlyph } from '@/components/canvas/quick-style-rows';
import { useClearStyles } from '@liveworkspace/workbench/lib/clear-styles-store';
import type { EditorContextMenuProps } from './EditorContextMenu.types';

// The Resources options offered on `target`, in order: what attaches to it. A link card and a video take their link from
// their own Link category, so Link is not offered on them (elementResourceOptions).
// A link's places: a web address, a tab, then a file of each product, this app's first.
const LINK_MODES = appLinkModes('livedesign', 'design');
export function quickBarItems(
  target: BoxedElement,
  props: Pick<
    EditorContextMenuProps,
    'onAssignAction' | 'onOpenComments' | 'onLinkElement' | 'onOpenNote'
  > & {
    // The Resources dialog's own: what takes a link or a note off, and the tabs a link may name.
    onRemoveLink?: () => void;
    onRemoveNote?: (elementId: string) => void;
    tabs?: readonly { id: string; name: string }[];
    // A link place's own step inside the dialog (ResourceLinkPanel).
    linkPanel?: (mode: 'url' | 'tab' | 'design' | AppLinkMode, done: () => void) => ReactNode;
  },
): ResourceOption[] {
  const options = elementResourceOptions<(typeof LINK_MODES)[number]['mode']>(target, {
    onAssignAction: props.onAssignAction,
    onOpenComments: props.onOpenComments,
    // The link picker knows this app's own places; another product's files are picked in the dialog's own step.
    onLinkElement:
      props.onLinkElement &&
      ((id, mode) =>
        props.onLinkElement?.(id, mode?.startsWith('app:') ? undefined : (mode as never))),
    onOpenNote: props.onOpenNote,
    onRemoveLink: props.onRemoveLink,
    onRemoveNote: props.onRemoveNote,
    linkModes: LINK_MODES,
    linkPanel: props.linkPanel,
    tabs: props.tabs,
  });
  // Send to Plan is Send To's (liveworkspace/docs/specs/004-index/send-to.md), the menu's own row after Resources.
  return options;
}

/** The element menu's Clear Styles row (docs/specs/008-canvas/element-menu-quick-bar.md), under Appearance: the
 *  element's quick-style colours, width and line style back to the theme's. Drawn only while the element takes a
 *  quick style. It was once the lone glyph of a quick bar row above the categories, which read as an empty header. */
export function ClearStylesRow({ target, onClose }: { target: Element; onClose: () => void }) {
  const clearStyles = useClearStyles();
  if (!clearStyles || !clearStyles.targetIds.has(target.id)) return null;
  return (
    <MenuActionRow
      icon={<ClearStylesGlyph />}
      label="Clear Styles"
      onClick={() => {
        // Tracked as the panel's Clear Styles is (QuickClearStyles): one action, two ways in.
        clearStyles.clear();
        onClose();
      }}
    />
  );
}
