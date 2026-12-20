'use client';
// The Add Section line's menu (docs/specs/004-interface-design/site-editor.md "Sections"): every kind, the bar's More
// rows in the bar's order, then Connected and Saved, opened at the line's pill. Choosing one opens that kind's flyout
// on the category bar, still aimed at the line's place; closing the menu otherwise drops the aim.
import { Fragment } from 'react';
import {
  ContextMenu,
  ContextMenuDivider,
} from '@liveworkspace/workbench/components/palette/ContextMenu';
import {
  MenuActionRow,
  MenuHeader,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { CONNECTED_LIBRARY_KINDS } from '@livesite/templates/site';
import { requestBarFlyout, setSiteEditor, useSiteEditor } from './site-editor-store';
import { useSite } from './useSite';
import { appGlyph, kindGlyph } from './bar/kind-icons';
import { barKinds } from './bar/site-bar-model';
import { SAVED_CATEGORY } from './bar/site-bar-categories';

type Row = { id: string; label: string; icon: React.ReactNode; group: number };

/** The menu's rows: the kinds, then Connected, then Saved when the site has components. */
export function addMenuRows(savedCount: number): Row[] {
  const rows: Row[] = barKinds().map((k) => ({
    id: k.kind,
    label: k.label,
    icon: kindGlyph(k.icon),
    group: 0,
  }));
  for (const k of CONNECTED_LIBRARY_KINDS)
    rows.push({ id: k.kind, label: k.label, icon: appGlyph(k.app), group: 1 });
  if (savedCount > 0)
    rows.push({ id: SAVED_CATEGORY, label: 'Saved', icon: kindGlyph('bookmark'), group: 2 });
  return rows;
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
      {rows.map((row, i) => (
        <Fragment key={row.id}>
          {i > 0 && rows[i - 1]!.group !== row.group ? <ContextMenuDivider /> : null}
          <MenuActionRow
            plain
            label={row.label}
            icon={
              <span className="flex h-4 w-4 items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full">
                {row.icon}
              </span>
            }
            onClick={() => {
              // The aim stays: the flyout inserts there.
              setSiteEditor({ addMenu: null });
              requestBarFlyout(row.id, false);
            }}
          />
        </Fragment>
      ))}
    </ContextMenu>
  );
}
