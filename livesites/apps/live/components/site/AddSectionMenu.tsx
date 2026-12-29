'use client';
// The Add Section line's menu (docs/specs/004-interface-design/site-editor.md "Sections"): the bar's galleries, not
// every kind, as a grid of two columns. Each tile names a gallery with its kinds in a quiet line under it (Intro: Header, Hero), then Connected,
// then Saved when the site has components. Choosing one opens that gallery's flyout on the category bar, still aimed
// at the line's place, where its kinds are the rail down the side; closing the menu otherwise drops the aim.
import type { MouseEvent, ReactNode } from 'react';
import { ContextMenu } from '@liveworkspace/workbench/components/palette/ContextMenu';
import { MenuHeader } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { useMenuItemProps } from '@liveworkspace/workbench/components/primitives/menu-item-props';
import { kindLabel } from '@livesites/templates/site';
import { requestBarFlyout, setSiteEditor, useSiteEditor } from './site-editor-store';
import { useSite } from './useSite';
import { kindGlyph } from './bar/kind-icons';
import { SAVED_CATEGORY } from './bar/site-bar-categories';
import {
  CONCEPT_GROUPS,
  CONCEPTS_GALLERY,
  CONNECTED_GALLERY,
  SITE_GALLERIES,
} from './bar/site-galleries';

// Wide enough that two tiles across keep each gallery's kinds to a line or two.
const ADD_MENU_WIDTH = 368;

type Row = { id: string; label: string; icon: string; kinds: string };

/** The menu's rows: the bar's galleries in its order, then Connected and Concepts, then Saved when the site has
 *  components. */
export function addMenuRows(savedCount: number): Row[] {
  const rows: Row[] = [...SITE_GALLERIES, CONNECTED_GALLERY, CONCEPTS_GALLERY].map((g) => ({
    id: g.id,
    label: g.label,
    icon: g.icon,
    // Concepts is one kind in three groups: its groups say more than its kind.
    kinds:
      g === CONCEPTS_GALLERY
        ? CONCEPT_GROUPS.map((c) => c.label).join(', ')
        : g.kinds.map(kindLabel).join(', '),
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
      className="flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-3 text-center outline-none transition hover:border-slate-300 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:border-slate-600 dark:hover:bg-slate-800"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700 [&_svg]:h-4 [&_svg]:w-4">
        {icon}
      </span>
      <span className="block w-full min-w-0">
        <span className="block text-[13px] font-medium text-slate-800 dark:text-slate-100">
          {label}
        </span>
        <span className="line-clamp-2 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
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
      width={ADD_MENU_WIDTH}
      onClose={() => setSiteEditor({ addMenu: null, insertAt: null })}
    >
      <MenuHeader title="Add Section" />
      <div className="grid min-w-0 grid-cols-2 gap-1.5 px-2 pb-2 pt-1">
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
