'use client';

// Bulk Create in the footer's Tools (docs/specs/007-editor/bulk-create.md "In Tools"; Work Tracker 1936): under
// Automate, for an Editor on a tab of logo, wireframe or blank pages that is neither locked nor connected. It opens
// inside Tools and stays open while the canvas is used, since pressing an element on the template is how a field is
// connected. This module is the row alone: the view loads when it is first opened.
import { lazy, Suspense, useMemo } from 'react';
import { BulkCreateIcon } from '@liveworkspace/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { tabPageKind, type Page } from '@livedesign/design';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useBulkCreatePeek } from './bulk-create-open';

export const BULK_CREATE_TOOL_ID = 'bulk-create';

const BulkCreateToolView = lazy(() =>
  import('./BulkCreateToolView').then((m) => ({ default: m.BulkCreateToolView })),
);

/** Whether Bulk Create is offered: an Editor (may change the structure) on an unlocked, unconnected tab of pages that
 *  can be copied (not a photo or model tab). */
export function bulkCreateOffered({
  canEdit,
  structureReadOnly,
  tabLocked,
  tabConnected,
  pages,
  editable,
}: {
  canEdit: boolean;
  structureReadOnly: boolean;
  tabLocked: boolean;
  tabConnected: boolean;
  pages: readonly Page[] | undefined;
  editable: boolean;
}): boolean {
  if (!canEdit || structureReadOnly || tabLocked || tabConnected || !editable) return false;
  if (!pages || pages.length === 0) return false;
  const kind = tabPageKind(pages);
  return kind !== 'photo' && kind !== 'model';
}

/** The row, or null where Bulk Create is not offered. */
export function useBulkCreateToolsItem(offered: boolean): ChromeToolsItem | null {
  const peeking = useBulkCreatePeek();
  return useMemo<ChromeToolsItem | null>(() => {
    if (!offered) return null;
    return {
      id: BULK_CREATE_TOOL_ID,
      group: 'automate',
      label: 'Bulk Create',
      description: 'A page per row, from one template page.',
      icon: <BulkCreateIcon size={16} />,
      onSelect: () => {},
      // Used alongside the canvas: pressing an element on the template connects it, so a press outside never closes.
      keepOpen: true,
      help: <HelpArticleLink article="bulkCreate" variant="header" />,
      // On a phone the view steps aside while it peeks at the template (bulk-create.md "On a phone").
      stepAside: peeking,
      view: ({ sheet }) => (
        <Suspense fallback={<ToolSkeleton label="Loading Bulk Create" />}>
          <BulkCreateToolView sheet={sheet} />
        </Suspense>
      ),
    };
  }, [offered, peeking]);
}

/** Puts Bulk Create in Tools while the canvas chrome is mounted on a pages tab. Renders nothing. */
export function BulkCreateToolsPublisher() {
  const ctx = useEditorContext();
  const offered = bulkCreateOffered({
    canEdit: ctx.can.level === 'edit' && !ctx.isReadOnly,
    structureReadOnly: !!ctx.isStructureReadOnly,
    tabLocked: !!ctx.activeTabLocked,
    tabConnected: !!ctx.activeTabConnected,
    pages: ctx.pagesMode?.pages,
    editable: !!ctx.pagesMode?.edit,
  });
  const item = useBulkCreateToolsItem(offered);
  usePublishToolsItems(
    'bulk-create',
    useMemo(() => (item ? [item] : NO_ITEMS), [item]),
  );
  return null;
}

const NO_ITEMS: ChromeToolsItem[] = [];
