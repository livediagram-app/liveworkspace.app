'use client';
// Add Page in a popover (docs/specs/004-interface-design/site-editor.md "Pages sidebar"), as Page Settings is, never
// inline in the sidebar: anchored to the foot's Add Page for a top-level page, or to the row's More for Add Page
// Inside. Its Title, Address and Build with AI (AddPageForm); Escape or a press outside cancels and hands the focus
// back. On a phone it is a bottom drawer (PhoneDrawer, as Page Settings is): the grab handle, the title, the same
// fields and Add Page full width at its foot. With Build with AI on, the page is added and opened at once and its
// sections are built after it (page-build.ts).
import { PortalMenu, MenuHeader } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { PhoneDrawer } from '@liveworkspace/workbench/components/primitives/PhoneDrawer';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { Site } from '@livesites/design/site';
import { useDescribeSender } from '../library/describe-client';
import { useDescribeSignIn } from '../library/DescribeSignInGate';
import {
  setSiteEditor,
  siteEditorState,
  useSiteEditor,
  type SitePanel,
} from '../site-editor-store';
import { useSite } from '../useSite';
import { AddPageForm, type NewPage } from './AddPageForm';
import { startPageBuild } from './page-build';
import type { PageActions } from './usePageActions';

/** Add Page's popover runs from the button to the far edge of the foot row it stands in, so it never overhangs the
 *  sidebar at whatever width it is dragged to (site-editor.md "Pages sidebar"); undefined outside a foot row. */
export function footRowWidth(add: HTMLElement): number | undefined {
  const foot = add.closest<HTMLElement>('[data-site-pages-foot]');
  if (!foot) return undefined;
  const right =
    foot.getBoundingClientRect().right - parseFloat(getComputedStyle(foot).paddingRight || '0');
  const width = right - add.getBoundingClientRect().left;
  return width > 0 ? width : undefined;
}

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

export function AddPagePopover({
  site,
  actions,
  onAdded,
}: {
  site: Site;
  actions: PageActions;
  /** After a page is added (the phone's Pages sheet closes, to show it). */
  onAdded?: () => void;
}) {
  const adding = useSiteEditor((s) => s.addingPage);
  const phone = useIsMobileViewport();
  const { commit } = useSite();
  const send = useDescribeSender('page');
  // A guest's Build with AI: the Sign In screen takes Add Page's place, and a phone's Pages sheet steps aside with it
  // (a menu or a sheet sits above a dialog); Not Now puts them back (site-ai.md "A guest").
  const askedFrom = useRef<{
    adding: { parentId: string | null; title: string };
    panel: SitePanel;
  } | null>(null);
  const buildGate = useDescribeSignIn('Build with AI', () => {
    const from = askedFrom.current;
    if (!from) return;
    // A phone's sheet first, then Add Page over it in the next frame: drawn in one step, Add Page's drawer would
    // land under the sheet.
    if (siteEditorState().panel === from.panel) return setSiteEditor({ addingPage: from.adding });
    setSiteEditor({ panel: from.panel });
    requestAnimationFrame(() => setSiteEditor({ addingPage: from.adding }));
  });
  const titleId = useId();
  // Found once the sidebar has drawn (Add Page from the rail expands it in the same step). A phone's drawer hangs from
  // nothing.
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the anchor is in the DOM only once the sidebar has drawn
    setAnchor(adding && !phone ? anchorFor(adding.parentId) : null);
  }, [adding, phone]);
  if (!adding || (!phone && !anchor)) return null;
  const { parentId } = adding;
  const parent = parentId ? site.pages.find((p) => p.id === parentId) : null;
  const close = () => setSiteEditor({ addingPage: null });
  const gate = {
    guest: buildGate.guest,
    ask: (title: string) => {
      const panel = siteEditorState().panel;
      if (!buildGate.ask()) return false;
      askedFrom.current = { adding: { parentId, title }, panel };
      setSiteEditor({ addingPage: null, panel: phone ? null : panel });
      return true;
    },
  };
  const label = parent ? `Add Page Inside ${parent.title}` : 'Add Page';
  const done = (page: NewPage | null) => {
    close();
    if (!page) return;
    const id = actions.add(page.title, parentId, page.route);
    if (id && page.build && send) startPageBuild(id, page.title, { send, site, commit });
    if (id) onAdded?.();
  };
  if (phone)
    return (
      <PhoneDrawer
        name={label}
        labelledBy={titleId}
        onClose={close}
        attrs={{ 'data-add-page-drawer': '' }}
      >
        <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain">
          <h2
            id={titleId}
            className="px-4 pb-1 pt-1 text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {parent ? 'Add Page Inside' : 'Add Page'}
          </h2>
          <AddPageForm
            site={site}
            parentId={parentId}
            buildable
            buildGate={gate}
            initialTitle={adding.title}
            phone
            className="space-y-3 px-4 pb-4 pt-2"
            onDone={done}
          />
        </div>
      </PhoneDrawer>
    );
  return (
    <PortalMenu
      surface="control"
      label={label}
      anchor={anchor}
      placement={parentId ? 'below-start' : 'above-start'}
      wide
      width={!parentId && anchor ? footRowWidth(anchor) : undefined}
      onClose={close}
    >
      <MenuHeader title={parent ? 'Add Page Inside' : 'Add Page'} />
      <AddPageForm
        site={site}
        parentId={parentId}
        buildable
        buildGate={gate}
        initialTitle={adding.title}
        className="space-y-3 px-3 pb-3 pt-1"
        onDone={done}
      />
    </PortalMenu>
  );
}
