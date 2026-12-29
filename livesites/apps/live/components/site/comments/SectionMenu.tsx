'use client';
// The section menu (docs/specs/030-site/section-comments.md "On the canvas"): a right-click on a section, or a long
// press on a touch screen, opens it beside the pointer (a bottom sheet on a phone), headed by the section's kind.
// Add Comment, or View Comments on a section with a thread, for anyone who may comment; then an Editor's section
// verbs, the toolbar's own (a move past either end left out, Delete last under its own rule). A Viewer's holds View Comments on a section with a thread, and nothing opens without.
import { Fragment, type ReactNode } from 'react';
import {
  ContextMenu,
  ContextMenuDivider,
} from '@liveworkspace/workbench/components/palette/ContextMenu';
import { CommentMenuIcon } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import { MENU_ICON_PX } from '@liveworkspace/workbench/components/palette/menu-icon-base';
import {
  MenuActionRow,
  MenuHeader,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideCopy,
  lucideLayoutTemplate,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import { isChromeSlot, sectionsOf, type Site, type SiteSection } from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';
import { useSectionActions } from '../useSectionActions';
import { useSectionThreads } from './useSectionThreads';

const Up = lucideGlyph(lucideArrowUp, MENU_ICON_PX);
const Down = lucideGlyph(lucideArrowDown, MENU_ICON_PX);
const Dup = lucideGlyph(lucideCopy, MENU_ICON_PX);
const Swap = lucideGlyph(lucideLayoutTemplate, MENU_ICON_PX);
const Bin = lucideGlyph(lucideTrash2, MENU_ICON_PX);

export type SectionMenuKey = 'comment' | 'up' | 'down' | 'duplicate' | 'swap' | 'delete';

/** The rows a section's menu holds, in order, for this session (pure: section-comments.md "On the canvas"). */
export function sectionMenuRows(
  site: Site,
  section: SiteSection,
  facts: { canEdit: boolean; canComment: boolean; canRead: boolean; hasThread: boolean },
): { key: SectionMenuKey; label: string; disabled?: boolean }[] {
  const rows: { key: SectionMenuKey; label: string; disabled?: boolean }[] = [];
  if (facts.canComment)
    rows.push({ key: 'comment', label: facts.hasThread ? 'View Comments' : 'Add Comment' });
  else if (facts.canRead && facts.hasThread) rows.push({ key: 'comment', label: 'View Comments' });
  if (!facts.canEdit) return rows;
  if (!isChromeSlot(section.pageId)) {
    const siblings = sectionsOf(site, section.pageId);
    const at = siblings.indexOf(section);
    // A move past either end is left out, as an Items row's menu leaves it (never a greyed verb that cannot run).
    if (at > 0) rows.push({ key: 'up', label: 'Move Up' });
    if (at >= 0 && at < siblings.length - 1) rows.push({ key: 'down', label: 'Move Down' });
    rows.push({ key: 'duplicate', label: 'Duplicate' });
  }
  rows.push({ key: 'swap', label: 'Swap Layout' });
  if (!isChromeSlot(section.pageId)) rows.push({ key: 'delete', label: 'Delete' });
  return rows;
}

const ICONS: Record<SectionMenuKey, ReactNode> = {
  comment: <CommentMenuIcon />,
  up: <Up />,
  down: <Down />,
  duplicate: <Dup />,
  swap: <Swap />,
  delete: <Bin />,
};

export function SectionMenu() {
  const menu = useSiteEditor((s) => s.menu);
  const { site, canEdit } = useSite();
  const threads = useSectionThreads();
  const actions = useSectionActions();
  if (!menu || !site) return null;
  const section = site.sections.find((s) => s.id === menu.sectionId);
  if (!section) return null;
  const host = threads.hosts.get(section.id);
  const rows = sectionMenuRows(site, section, {
    canEdit,
    canComment: threads.canComment,
    canRead: threads.canRead,
    hasThread: (host?.commentThread?.comments.length ?? 0) > 0,
  });
  const close = () => setSiteEditor({ menu: null });
  // Nothing this role may do here: the press only selected it.
  if (rows.length === 0) return null;
  const run = (key: SectionMenuKey) => {
    switch (key) {
      case 'comment':
        return void threads.open(section.id, { pageId: menu.pageId, frame: menu.frame });
      case 'up':
        return actions.move(section.id, -1);
      case 'down':
        return actions.move(section.id, 1);
      case 'duplicate':
        return actions.duplicate(section.id);
      case 'swap':
        return actions.swap(section.id);
      case 'delete':
        return actions.remove(section.id);
    }
  };
  return (
    <ContextMenu
      key={`${menu.sectionId}:${menu.x}:${menu.y}`}
      position={{ x: menu.x, y: menu.y }}
      label="Section menu"
      onClose={close}
    >
      <MenuHeader title={kindLabel(section.kind)} />
      {rows.map((row, i) => (
        <Fragment key={row.key}>
          {/* The conversation first, then the section's own verbs, Delete last under its own rule. */}
          {i > 0 && (rows[i - 1]!.key === 'comment' || row.key === 'delete') ? (
            <ContextMenuDivider />
          ) : null}
          <MenuActionRow
            plain
            label={row.label}
            icon={ICONS[row.key]}
            disabled={row.disabled}
            onClick={() => {
              // Close first: Comment's popover anchors to the section's pin, not the menu.
              close();
              run(row.key);
            }}
          />
        </Fragment>
      ))}
    </ContextMenu>
  );
}
