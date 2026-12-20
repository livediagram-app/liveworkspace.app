'use client';
// The site map (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the site's pages as a tree by route,
// Home first, a page inside another under it, each row its title and address, a house on Home, its place in the
// header's navigation (or an eye struck through when it is left out) and, for an Editor, a More menu. A press shows
// the page in the frame. An Editor drags a row to reorder it among its siblings, or onto a row's middle to put it
// inside that page; the keys do the same (Alt+Up and Alt+Down, Alt+Right into the page above, Alt+Left out), F2
// renames. A page's chevron (or Right and Left on its row) lists its sections under it; pressing one selects it in the
// frame. A Participant and a Viewer read and move round it, and change nothing.
import { Fragment, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import { useRowReorderDrag } from '@liveworkspace/workbench/hooks/ui/useRowReorderDrag';
import { DropCaret } from '@liveworkspace/workbench/components/primitives/DropCaret';
import {
  MenuActionRow,
  MenuHeader,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { ContextMenuDivider } from '@liveworkspace/workbench/components/palette/ContextMenu';
import { MENU_ICON_PX } from '@liveworkspace/workbench/components/palette/menu-icon-base';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideChevronRight,
  lucideCopy,
  lucideDatabase,
  lucideEye,
  lucideEyeOff,
  lucideFilePlus,
  lucideFileText,
  lucideGripVertical,
  lucideHouse,
  lucideIndentDecrease,
  lucideIndentIncrease,
  lucidePencil,
  lucideSettings,
  lucideTrash2,
  lucideEllipsis,
} from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livesite/ui';
import {
  HOME_ROUTE,
  SITE_LIMITS,
  canMoveAmongSiblings,
  isCollectionRoute,
  pageParents,
  sectionsOf,
  siblingAbove,
  siteMap,
  type Site,
  type SiteMapRow,
  type SitePage,
  type SiteSection,
} from '@livesite/design/site';
import { kindLabel } from '@livesite/templates/site';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { PageSettingsForm, PAGE_FIELD } from './PageSettingsForm';
import { AddPageForm } from './AddPageForm';
import type { PageActions } from './usePageActions';

const House = lucideGlyph(lucideHouse, 15);
const PageIcon = lucideGlyph(lucideFileText, 15);
const Collection = lucideGlyph(lucideDatabase, 15);
const EyeOff = lucideGlyph(lucideEyeOff, 14);
const Grip = lucideGlyph(lucideGripVertical, 14);
const More = lucideGlyph(lucideEllipsis, 16);
const Chevron = lucideGlyph(lucideChevronRight, 14);
// The More menu's icons, made once.
const MENU_ICONS = {
  settings: lucideGlyph(lucideSettings, MENU_ICON_PX),
  rename: lucideGlyph(lucidePencil, MENU_ICON_PX),
  inside: lucideGlyph(lucideFilePlus, MENU_ICON_PX),
  home: lucideGlyph(lucideHouse, MENU_ICON_PX),
  copy: lucideGlyph(lucideCopy, MENU_ICON_PX),
  eye: lucideGlyph(lucideEye, MENU_ICON_PX),
  eyeOff: lucideGlyph(lucideEyeOff, MENU_ICON_PX),
  up: lucideGlyph(lucideArrowUp, MENU_ICON_PX),
  down: lucideGlyph(lucideArrowDown, MENU_ICON_PX),
  indent: lucideGlyph(lucideIndentIncrease, MENU_ICON_PX),
  outdent: lucideGlyph(lucideIndentDecrease, MENU_ICON_PX),
  bin: lucideGlyph(lucideTrash2, MENU_ICON_PX),
};
const M = (key: keyof typeof MENU_ICONS) => {
  const G = MENU_ICONS[key];
  return <G />;
};

// How far each level of the tree steps in.
const INDENT = 14;
// A row's lead before its icon: the grip (an Editor's) or a spacer, then the sections chevron's room.
const GRIP_PX = 16;
const SPACER_PX = 8;
const CHEVRON_PX = 24;

/** An ordinal for the navigation's place, read aloud: "1st in the navigation". */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

export function SiteMapList({
  site,
  canEdit,
  actions,
  commit,
  onShown,
}: {
  site: Site;
  canEdit: boolean;
  actions: PageActions;
  commit: (fn: (s: Site) => Site) => void;
  // After a press shows a page (a phone's sheet closes).
  onShown?: () => void;
}) {
  const current = useSiteEditor((s) => s.pageId) ?? site.pages[0]?.id;
  const adding = useSiteEditor((s) => s.addingPage);
  const rows = siteMap(site.pages);
  const selected = useSiteEditor((s) => s.selection?.sectionId ?? null);
  // The pages whose sections are listed: kept while the editor is open, never saved.
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());
  const setOpen = (id: string, open: boolean) =>
    setOpened((was) => {
      if (was.has(id) === open) return was;
      const next = new Set(was);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  const [settingsFor, setSettingsFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const reorder = useRowReorderDrag({
    slot: 'site-map-slot',
    count: rows.length,
    disabled: !canEdit,
    nest: true,
    onDrop: (id, drop) => {
      const target = rows[drop.index]?.page.id;
      if (target) actions.drop(id, target, drop.side);
    },
  });
  const focusRow = (id: string) =>
    requestAnimationFrame(() =>
      list.current?.querySelector<HTMLElement>(`[data-site-map-row="${id}"]`)?.focus(),
    );
  const show = (id: string) => {
    actions.go(id);
    onShown?.();
  };

  const onRowKey = (e: KeyboardEvent<HTMLButtonElement>, row: SiteMapRow, i: number) => {
    if (isComposingKey(e)) return;
    const id = row.page.id;
    // Moving round the map: every role.
    if (!e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const next = rows[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (next) focusRow(next.page.id);
      return;
    }
    if (!e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      if (sectionsOf(site, id).length === 0) return;
      e.preventDefault();
      setOpen(id, e.key === 'ArrowRight');
      return;
    }
    if (!e.altKey && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      const next = e.key === 'Home' ? rows[0] : rows[rows.length - 1];
      if (next) focusRow(next.page.id);
      return;
    }
    if (!canEdit) return;
    if (e.key === 'F2') {
      e.preventDefault();
      setRenaming(id);
      return;
    }
    if (!e.altKey) return;
    const moves: Record<string, () => void> = {
      ArrowUp: () => actions.move(id, -1),
      ArrowDown: () => actions.move(id, 1),
      ArrowRight: () => actions.indent(id),
      ArrowLeft: () => actions.outdent(id),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    move();
    focusRow(id);
  };

  const menuPage = menu ? site.pages.find((p) => p.id === menu.id) : undefined;
  return (
    <>
      <ol
        ref={list}
        aria-label="Site Map"
        data-site-map=""
        className="flex flex-col gap-px px-1.5 py-1.5"
        onPointerMove={reorder.moveDrag}
        onPointerUp={reorder.endDrag}
        onPointerCancel={reorder.endDrag}
      >
        {rows.map((row, i) => {
          const { page } = row;
          const open = page.id === current;
          const sections = sectionsOf(site, page.id);
          const listed = sections.length > 0 && opened.has(page.id);
          return (
            <li
              key={page.id}
              data-site-map-slot={i}
              data-depth={row.depth}
              className={reorder.moving && reorder.draggingId === page.id ? 'opacity-40' : ''}
            >
              {reorder.caretBefore(i) ? (
                <div style={{ marginLeft: row.depth * INDENT + 8 }}>
                  <DropCaret />
                </div>
              ) : null}
              {renaming === page.id ? (
                <RenameField
                  page={page}
                  depth={row.depth}
                  onDone={(title) => {
                    setRenaming(null);
                    if (title !== null) actions.rename(page.id, title);
                    focusRow(page.id);
                  }}
                />
              ) : (
                <PageRow
                  row={row}
                  open={open}
                  inside={reorder.insideOf(i)}
                  canEdit={canEdit}
                  menuOpen={menu?.id === page.id}
                  sections={sections.length}
                  listed={listed}
                  onList={() => setOpen(page.id, !listed)}
                  onShow={(at) => {
                    if (!reorder.consumeDragClick(at)) show(page.id);
                  }}
                  onKeyDown={(e) => onRowKey(e, row, i)}
                  onPointerDown={(e) => {
                    if (!canEdit || e.pointerType === 'touch') return;
                    if ((e.target as Element).closest('[data-row-more], [data-row-sections]'))
                      return;
                    reorder.beginDrag(e, page.id);
                  }}
                  onGripPointerDown={(e) => {
                    if (canEdit && e.pointerType === 'touch') reorder.beginDrag(e, page.id);
                  }}
                  onMore={(anchor) => setMenu({ id: page.id, anchor })}
                />
              )}
              {listed ? (
                <SectionList
                  page={page}
                  depth={row.depth}
                  lead={canEdit ? GRIP_PX : SPACER_PX}
                  sections={sections}
                  selected={open ? selected : null}
                  onShow={(sectionId) => {
                    actions.showSection(page.id, sectionId);
                    onShown?.();
                  }}
                />
              ) : null}
              {settingsFor === page.id && canEdit ? (
                <div style={{ marginLeft: row.depth * INDENT }}>
                  <PageSettingsForm site={site} page={page} commit={commit} key={page.id} />
                </div>
              ) : null}
              {adding?.parentId === page.id && canEdit ? (
                <div className="px-2.5 pb-2 pt-1" style={{ marginLeft: (row.depth + 1) * INDENT }}>
                  <AddPageForm
                    site={site}
                    parentId={page.id}
                    onDone={(title) => {
                      setSiteEditor({ addingPage: null });
                      if (title) actions.add(title, page.id);
                    }}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
        {reorder.caretAfterLast ? <DropCaret /> : null}
      </ol>
      {menu && menuPage ? (
        <PageMenu
          site={site}
          page={menuPage}
          anchor={menu.anchor}
          actions={actions}
          settingsOpen={settingsFor === menuPage.id}
          onClose={() => setMenu(null)}
          onSettings={() => setSettingsFor((v) => (v === menuPage.id ? null : menuPage.id))}
          onRename={() => setRenaming(menuPage.id)}
        />
      ) : null}
    </>
  );
}

function PageRow({
  row,
  open,
  inside,
  canEdit,
  menuOpen,
  sections,
  listed,
  onList,
  onShow,
  onKeyDown,
  onPointerDown,
  onGripPointerDown,
  onMore,
}: {
  row: SiteMapRow;
  open: boolean;
  inside: boolean;
  canEdit: boolean;
  menuOpen: boolean;
  /** How many sections the page has of its own; with none there is no chevron, only its room. */
  sections: number;
  listed: boolean;
  onList: () => void;
  onShow: (at: number) => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onGripPointerDown: (e: React.PointerEvent) => void;
  onMore: (anchor: HTMLElement) => void;
}) {
  const { page, depth, navIndex } = row;
  const home = page.route === HOME_ROUTE;
  const collection = isCollectionRoute(page.route);
  const hidden = page.nav === false && !collection;
  const Icon = home ? House : collection ? Collection : PageIcon;
  const state = hidden
    ? 'Hidden from the navigation'
    : navIndex
      ? `${ordinal(navIndex)} in the navigation`
      : null;
  return (
    <div
      data-site-map-item={page.id}
      data-open={open ? '' : undefined}
      onPointerDown={onPointerDown}
      className={`group/row relative flex min-h-10 items-center rounded-lg pr-1 transition-colors duration-micro motion-reduce:transition-none ${
        open
          ? 'bg-cyan-50 text-cyan-950 dark:bg-cyan-400/10 dark:text-cyan-50'
          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70'
      } ${inside ? 'ring-2 ring-brand-500 ring-inset' : ''} ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{ paddingLeft: depth * INDENT }}
    >
      {depth > 0 ? (
        // The line down from the parent, so the nesting reads at a glance.
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-px bg-slate-200 dark:bg-slate-700"
          style={{ left: depth * INDENT - 6 }}
        />
      ) : null}
      {canEdit ? (
        <span
          aria-hidden
          onPointerDown={onGripPointerDown}
          className="flex h-10 w-4 shrink-0 touch-none items-center justify-center text-slate-300 opacity-0 transition-opacity group-hover/row:opacity-100 pointer-coarse:opacity-100 dark:text-slate-600"
        >
          <Grip />
        </span>
      ) : (
        <span aria-hidden className="w-2 shrink-0" />
      )}
      {sections > 0 ? (
        <button
          type="button"
          data-row-sections=""
          aria-label={`${listed ? 'Hide' : 'Show'} Sections of ${page.title || 'Untitled Page'}`}
          aria-expanded={listed}
          onClick={onList}
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none hover:bg-slate-200/70 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <span
            aria-hidden
            className={`flex transition-transform duration-micro motion-reduce:transition-none ${listed ? 'rotate-90' : ''}`}
          >
            <Chevron />
          </span>
        </button>
      ) : (
        <span aria-hidden className="w-6 shrink-0" />
      )}
      <button
        type="button"
        data-site-map-row={page.id}
        aria-current={open ? 'page' : undefined}
        aria-label={`${page.title || 'Untitled Page'}, ${page.route}${home ? ', home page' : ''}${state ? `, ${state.toLowerCase()}` : ''}`}
        onClick={(e) => onShow(e.timeStamp)}
        onKeyDown={onKeyDown}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md py-1.5 pl-1 pr-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <span
          aria-hidden
          className={`flex shrink-0 ${open ? 'text-cyan-700 dark:text-cyan-300' : home ? 'text-cyan-700 dark:text-cyan-300' : 'text-slate-400 dark:text-slate-400'}`}
        >
          <Icon />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={`truncate text-[13px] leading-5 ${open ? 'font-semibold' : 'font-medium'}`}
          >
            {page.title || 'Untitled Page'}
          </span>
          <span className="truncate font-mono text-[11px] leading-4 text-slate-500 dark:text-slate-400">
            {page.route}
          </span>
        </span>
      </button>
      <RowState hidden={hidden} navIndex={navIndex} />
      {canEdit ? (
        <button
          type="button"
          data-row-more=""
          aria-label={`More for ${page.title || 'Untitled Page'}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={(e) => onMore(e.currentTarget)}
          className={`flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none transition-opacity hover:bg-slate-200/70 hover:text-slate-900 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200 pointer-coarse:opacity-100 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white ${
            menuOpen || open ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100'
          }`}
        >
          <More />
        </button>
      ) : null}
    </div>
  );
}

/** A page's own sections under its row, in order, each named by its kind; a press selects it in the frame. */
function SectionList({
  page,
  depth,
  lead,
  sections,
  selected,
  onShow,
}: {
  page: SitePage;
  depth: number;
  /** The grip's room (an Editor's) or the spacer's, before the chevron. */
  lead: number;
  sections: SiteSection[];
  selected: string | null;
  onShow: (sectionId: string) => void;
}) {
  return (
    <ul
      aria-label={`Sections of ${page.title || 'Untitled Page'}`}
      data-site-map-sections={page.id}
      className="relative flex flex-col gap-px pb-1 pt-px"
      // The words line up with the page's title's icon; the line drops from the chevron.
      style={{ paddingLeft: depth * INDENT + lead + CHEVRON_PX + 4 - 8 }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-1.5 top-0 w-px bg-slate-200 dark:bg-slate-700"
        style={{ left: depth * INDENT + lead + CHEVRON_PX / 2 }}
      />
      {sections.map((section) => {
        const on = section.id === selected;
        return (
          <li key={section.id}>
            <button
              type="button"
              data-site-map-section={section.id}
              aria-current={on ? 'true' : undefined}
              onClick={() => onShow(section.id)}
              className={`flex min-h-8 w-full cursor-pointer items-center truncate rounded-md px-2 text-left text-[12px] leading-4 outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none ${
                on
                  ? 'bg-cyan-50 font-semibold text-cyan-950 dark:bg-cyan-400/10 dark:text-cyan-50'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
              }`}
            >
              <span className="truncate">{kindLabel(section.kind)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Its place in the navigation, a small number; or the eye struck through when it is left out. */
function RowState({ hidden, navIndex }: { hidden: boolean; navIndex: number | null }) {
  if (hidden)
    return (
      <HoverCard
        title="Hidden from the Navigation"
        description="The page is live at its address; the header does not list it."
      >
        <span
          data-row-hidden=""
          className="flex size-6 shrink-0 items-center justify-center text-slate-400 dark:text-slate-400"
        >
          <EyeOff />
        </span>
      </HoverCard>
    );
  if (!navIndex) return null;
  return (
    <HoverCard
      title={`${ordinal(navIndex)} in the Navigation`}
      description="The header lists the site's pages in this order. Drag a page, or use Move Up and Move Down, to change it."
    >
      <span
        data-row-nav={navIndex}
        className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300"
      >
        <span className="text-optical-centre">{navIndex}</span>
      </span>
    </HoverCard>
  );
}

function RenameField({
  page,
  depth,
  onDone,
}: {
  page: SitePage;
  depth: number;
  onDone: (title: string | null) => void;
}) {
  return (
    <div className="px-1.5 py-1" style={{ paddingLeft: depth * INDENT + 6 }}>
      <input
        autoFocus
        aria-label={`Rename ${page.title}`}
        className={PAGE_FIELD}
        defaultValue={page.title}
        maxLength={SITE_LIMITS.titleLength}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => onDone(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (isComposingKey(e)) return;
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            e.preventDefault();
            onDone(null);
          }
        }}
      />
    </div>
  );
}

function PageMenu({
  site,
  page,
  anchor,
  actions,
  settingsOpen,
  onClose,
  onSettings,
  onRename,
}: {
  site: Site;
  page: SitePage;
  anchor: HTMLElement;
  actions: PageActions;
  settingsOpen: boolean;
  onClose: () => void;
  onSettings: () => void;
  onRename: () => void;
}) {
  const home = page.route === HOME_ROUTE;
  const parent = pageParents(site.pages).get(page.id) ?? null;
  const above = siblingAbove(site.pages, page.id);
  const full = site.pages.length >= SITE_LIMITS.pages;
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const groups: {
    label: string;
    icon: ReactNode;
    onClick: () => void;
    disabled?: boolean;
    why?: string;
  }[][] = [
    [
      {
        label: settingsOpen ? 'Close Page Settings' : 'Page Settings',
        icon: M('settings'),
        onClick: run(onSettings),
      },
      { label: 'Rename', icon: M('rename'), onClick: run(onRename) },
      {
        label: 'Add Page Inside',
        icon: M('inside'),
        disabled: full || home || isCollectionRoute(page.route),
        onClick: run(() => setSiteEditor({ addingPage: { parentId: page.id } })),
      },
    ],
    [
      {
        label: 'Set as Home Page',
        icon: M('home'),
        disabled: home,
        onClick: run(() => actions.setHome(page.id)),
      },
      {
        label: 'Duplicate',
        icon: M('copy'),
        disabled: full,
        onClick: run(() => actions.duplicate(page.id)),
      },
      {
        label: page.nav === false ? 'Show in Navigation' : 'Hide from Navigation',
        icon: M(page.nav === false ? 'eye' : 'eyeOff'),
        disabled: isCollectionRoute(page.route),
        onClick: run(() => actions.toggleNav(page.id)),
      },
    ],
    [
      {
        label: 'Move Up',
        icon: M('up'),
        disabled: !canMoveAmongSiblings(site.pages, page.id, -1),
        onClick: run(() => actions.move(page.id, -1)),
      },
      {
        label: 'Move Down',
        icon: M('down'),
        disabled: !canMoveAmongSiblings(site.pages, page.id, 1),
        onClick: run(() => actions.move(page.id, 1)),
      },
      {
        label: above ? `Move Into ${above.title}` : 'Move Into Page Above',
        icon: M('indent'),
        disabled: !above,
        onClick: run(() => actions.indent(page.id)),
      },
      {
        label: 'Move Out',
        icon: M('outdent'),
        disabled: !parent,
        onClick: run(() => actions.outdent(page.id)),
      },
    ],
    [
      {
        label: 'Delete',
        icon: M('bin'),
        disabled: site.pages.length <= 1,
        why: site.pages.length <= 1 ? 'A site keeps one page at least' : undefined,
        onClick: run(() => actions.remove(page.id)),
      },
    ],
  ];
  return (
    <PortalMenu anchor={anchor} onClose={onClose} landmark="Page menu">
      <MenuHeader title={page.title || 'Untitled Page'} />
      {groups.map((group, g) => (
        <Fragment key={g}>
          {g > 0 ? <ContextMenuDivider /> : null}
          {group.map((item) => (
            <MenuActionRow
              key={item.label}
              plain
              label={item.label}
              icon={item.icon}
              disabled={item.disabled}
              why={item.why}
              onClick={item.onClick}
            />
          ))}
        </Fragment>
      ))}
    </PortalMenu>
  );
}
