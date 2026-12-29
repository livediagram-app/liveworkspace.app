'use client';
// Add Page in a popover (docs/specs/004-interface-design/site-editor.md "Pages sidebar"), as Page Settings is, never
// inline in the sidebar: anchored to the foot's Add Page for a top-level page, or to the row's More for Add Page
// Inside. Its Title and Address (AddPageForm); Escape or a press outside cancels and hands the focus back.
import { PortalMenu, MenuHeader } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { useLayoutEffect, useState } from 'react';
import type { Site } from '@livesites/design/site';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { AddPageForm } from './AddPageForm';
import type { PageActions } from './usePageActions';

/** What the popover hangs from: the row's More for Add Page Inside, else the sidebar foot's Add Page. */
function anchorFor(parentId: string | null): HTMLElement | null {
  if (!parentId)
    return document.querySelector<HTMLElement>('[data-site-pages-sidebar] [data-site-add-page]');
  const row = `[data-site-map-item="${CSS.escape(parentId)}"]`;
  return (
    document.querySelector<HTMLElement>(`${row} [data-row-more]`) ??
    document.querySelector<HTMLElement>(row)
  );
}

export function AddPagePopover({ site, actions }: { site: Site; actions: PageActions }) {
  const adding = useSiteEditor((s) => s.addingPage);
  // Found once the sidebar has drawn (Add Page from the rail expands it in the same step).
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the anchor is in the DOM only once the sidebar has drawn
    setAnchor(adding ? anchorFor(adding.parentId) : null);
  }, [adding]);
  if (!adding || !anchor) return null;
  const { parentId } = adding;
  const parent = parentId ? site.pages.find((p) => p.id === parentId) : null;
  const close = () => setSiteEditor({ addingPage: null });
  return (
    <PortalMenu
      surface="control"
      label={parent ? `Add Page Inside ${parent.title}` : 'Add Page'}
      anchor={anchor}
      placement={parentId ? 'below-start' : 'above-start'}
      wide
      onClose={close}
    >
      <MenuHeader title={parent ? 'Add Page Inside' : 'Add Page'} />
      <AddPageForm
        site={site}
        parentId={parentId}
        className="space-y-3 px-3 pb-3 pt-1"
        onDone={(page) => {
          close();
          if (page) actions.add(page.title, parentId, page.route);
        }}
      />
    </PortalMenu>
  );
}
