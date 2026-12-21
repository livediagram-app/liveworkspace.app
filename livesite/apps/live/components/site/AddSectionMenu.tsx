'use client';
// The Add Section line's menu (docs/specs/004-interface-design/site-editor.md "Sections"): the bar's galleries, not
// every kind. Each row names a gallery with its kinds in a quiet line under it (Heroes: Hero, Header), then Connected,
// then Saved when the site has components. Choosing one opens that gallery's flyout on the category bar, still aimed
// at the line's place, where its kinds are the rail down the side; closing the menu otherwise drops the aim.
import type { MouseEvent, ReactNode } from 'react';
import { ContextMenu } from '@liveworkspace/workbench/components/palette/ContextMenu';
import { MenuHeader } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { useMenuItemProps } from '@liveworkspace/workbench/components/primitives/menu-item-props';
import { kindLabel } from '@livesite/templates/site';
import { requestBarFlyout, setSiteEditor, useSiteEditor } from './site-editor-store';
import { useSite } from './useSite';
import { kindGlyph } from './bar/kind-icons';
import { SAVED_CATEGORY } from './bar/site-bar-categories';
import { CONNECTED_GALLERY, SITE_GALLERIES } from './bar/site-galleries';

type Row = { id: string; label: string; icon: string; kinds: string };

/** The menu's rows: the bar's galleries in its order, then Connected, then Saved when the site has components. */
export function addMenuRows(savedCount: number): Row[] {
  const rows: Row[] = [...SITE_GALLERIES, CONNECTED_GALLERY].map((g) => ({
    id: g.id,
    label: g.label,
    icon: g.icon,
    kinds: g.kinds.map(kindLabel).join(', '),
  }));
  if (savedCount > 0)
    rows.push({
      id: SAVED_CATEGORY,
      label: 'Saved',
      icon: 'bookmark',
      kinds: savedCount === 1 ? '1 component' : `${savedCount} components`,
    });
  return rows;
}

function GalleryRow({
  label,
  kinds,
  icon,
  onClick,
}: {
  label: string;
  kinds: string;
  icon: ReactNode;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const { itemProps } = useMenuItemProps({});
  return (
    <button
      type="button"
      {...itemProps}
      onClick={onClick}
      className="flex w-full min-w-0 cursor-pointer items-start gap-2.5 px-3 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300 [&_svg]:h-4 [&_svg]:w-4">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-slate-800 dark:text-slate-100">
          {label}
        </span>
        <span className="block text-xs leading-snug text-slate-500 dark:text-slate-400">
          {kinds}
        </span>
      </span>
    </button>
  );
}

export function AddSectionMenu() {
  const { site, canEdit } = useSite();
  const at = useSiteEditor((s) => s.addMenu);
  if (!at || !site || !canEdit) return null;
  const rows = addMenuRows(site.components?.length ?? 0);
  return (
    <ContextMenu
      position={at}
      label="Add Section"
      onClose={() => setSiteEditor({ addMenu: null, insertAt: null })}
    >
      <MenuHeader title="Add Section" />
      <div className="min-w-0">
        {rows.map((row) => (
          <GalleryRow
            key={row.id}
            label={row.label}
            kinds={row.kinds}
            icon={kindGlyph(row.icon)}
            onClick={() => {
              // The aim stays: the gallery inserts there.
              setSiteEditor({ addMenu: null });
              requestBarFlyout(row.id, false);
            }}
          />
        ))}
      </div>
    </ContextMenu>
  );
}
