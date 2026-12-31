'use client';
// A page's settings (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): a popover anchored to the row's
// More button, never inline in the sidebar (Thomas, 2026-12-20: "page settings should be a popover never inline").
// The workbench's control menu (PortalMenu, a dialog): Tab moves through its fields, Escape or a press outside closes
// it and hands the focus back to More. On a phone, a sheet over the Pages sheet.
import { useRef } from 'react';
import { PortalMenu, MenuHeader } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { PhoneDrawer } from '@liveworkspace/workbench/components/primitives/PhoneDrawer';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import type { Site, SitePage } from '@livesites/design/site';
import { PageSettingsForm } from './PageSettingsForm';

export function PageSettingsPopover({
  site,
  page,
  anchor,
  commit,
  onClose,
}: {
  site: Site;
  page: SitePage;
  anchor: HTMLElement;
  commit: (fn: (s: Site) => Site) => void;
  onClose: () => void;
}) {
  const phone = useIsMobileViewport();
  const title = `${page.title || 'Untitled Page'} Settings`;
  // The image picker opened from the settings has its own Escape and outside press: the settings wait under it.
  const picking = useRef(false);
  const close = () => {
    if (!picking.current) onClose();
  };
  const form = (
    <PageSettingsForm
      site={site}
      page={page}
      commit={commit}
      onPicking={(open) => {
        picking.current = open;
      }}
      key={page.id}
    />
  );
  if (phone)
    return (
      <PhoneDrawer name={title} onClose={close}>
        <div className="flex max-h-[min(78dvh,640px)] min-h-0 flex-col">
          <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
            {title}
          </h2>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-2">{form}</div>
        </div>
      </PhoneDrawer>
    );
  return (
    <PortalMenu
      surface="control"
      label={title}
      anchor={anchor}
      placement="below-start"
      wide
      onClose={close}
    >
      <MenuHeader title={title} />
      <div className="pt-1">{form}</div>
    </PortalMenu>
  );
}
