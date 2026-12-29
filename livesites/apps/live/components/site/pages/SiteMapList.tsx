'use client';
// The site map (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the site's pages as a tree by route,
// Home first, a page inside another under it, each a quiet one-line row: a picture of its page's top, its title and
// its address's last part, or an eye struck through when the header leaves it out; for an Editor a More menu that
// takes the address's place while the row is pointed at, focused or current. A press shows
// the page in the frame. An Editor drags a row to reorder it among its siblings, or onto a row's middle to put it
// inside that page; the keys do the same (Alt+Up and Alt+Down, Alt+Right into the page above, Alt+Left out), F2
// renames. A page's chevron (or Right and Left on its row) lists its sections under it; pressing one selects it in the
// frame. A Participant and a Viewer read and move round it, and change nothing.
import { Fragment, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import { TopOfPage } from '../start/template-preview';
import { renderEditorPage } from '../site-render-cache';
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
import { HoverCard, lucideGlyph } from '@livesites/ui';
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
} from '@livesites/design/site';
import { LIBRARY_KINDS, kindLabel } from '@livesites/templates/site';
import { kindGlyph } from '../bar/kind-icons';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { PAGE_FIELD } from './PageSettingsForm';
import { PageSettingsPopover } from './PageSettingsPopover';
import { AddPageForm } from './AddPageForm';
import type { PageActions } from './usePageActions';

const House = lucideGlyph(lucideHouse, 16);
const PageIcon = lucideGlyph(lucideFileText, 16);
const Collection = lucideGlyph(lucideDatabase, 16);
const EyeOff = lucideGlyph(lucideEyeOff, 14);
const Grip = lucideGlyph(lucideGripVertical, 14);
const More = lucideGlyph(lucideEllipsis, 16);
const Chevron = lucideGlyph(lucideChevronRight, 12);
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
const INDENT = 16;
// A row's lead before its glyph: a spacer (the grip's room on a touch screen, an Editor's), then the sections
// chevron's room.
const LEAD_PX = 4;
const CHEVRON_PX = 18;
// The glyph's room: a section's row lines its words up after it.
const GLYPH_PX = 16;
const GLYPH_GAP_PX = 8;

/** A page's address as its row shows it and names it: "/" on Home, "/services/repairs" for a page nested under
 *  /services, "/journal/*" for a collection's /journal/[slug] (its page per entry reads as its folder and a star). */
export function routeLabel(route: string): string {
  const parts = route.split('/').filter(Boolean);
  if (!parts.length) return '/';
  return `/${parts.map((p) => (p.startsWith('[') ? '*' : p)).join('/')}`;
}

export function SiteMapList({
  site,
  canEdit,
  actions,
  commit,
  onShown,
  inlineAdd = false,
}: {
  site: Site;
  canEdit: boolean;
  actions: PageActions;
  commit: (fn: (s: Site) => Site) => void;
  // After a press shows a page (a phone's sheet closes).
  onShown?: () => void;
  /** Add Page Inside's fields under its row (the phone's Pages sheet); elsewhere they open in AddPagePopover. */
  inlineAdd?: boolean;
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
  // The page whose settings are open, in a popover at its More button (PageSettingsPopover).
  const [settingsFor, setSettingsFor] = useState<{ id: string; anchor: HTMLElement } | null>(null);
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
                <div style={{ marginLeft: row.depth * INDENT + LEAD_PX + CHEVRON_PX }}>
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
                  site={site}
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
                  sections={sections}
                  selected={open ? selected : null}
                  onShow={(sectionId) => {
                    actions.showSection(page.id, sectionId);
                    onShown?.();
                  }}
                />
              ) : null}
              {inlineAdd && adding?.parentId === page.id && canEdit ? (
                <div className="px-2.5 pb-2 pt-1" style={{ marginLeft: (row.depth + 1) * INDENT }}>
                  <AddPageForm
                    site={site}
                    parentId={page.id}
                    onDone={(added) => {
                      setSiteEditor({ addingPage: null });
                      if (added) actions.add(added.title, page.id, added.route);
                    }}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
        {reorder.caretAfterLast ? <DropCaret /> : null}
      </ol>
      {settingsFor && canEdit && site.pages.some((p) => p.id === settingsFor.id) ? (
        <PageSettingsPopover
          site={site}
          page={site.pages.find((p) => p.id === settingsFor.id)!}
          anchor={settingsFor.anchor}
          commit={commit}
          onClose={() => setSettingsFor(null)}
        />
      ) : null}
      {menu && menuPage ? (
        <PageMenu
          site={site}
          page={menuPage}
          anchor={menu.anchor}
          actions={actions}
          settingsOpen={settingsFor?.id === menuPage.id}
          onClose={() => setMenu(null)}
          onSettings={() =>
            setSettingsFor((v) =>
              v?.id === menuPage.id ? null : { id: menuPage.id, anchor: menu.anchor },
            )
          }
          onRename={() => setRenaming(menuPage.id)}
          onRenameCopy={setRenaming}
        />
      ) : null}
    </>
  );
}

function PageRow({
  site,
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
  site: Site;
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
  const { page, depth } = row;
  const home = page.route === HOME_ROUTE;
  const collection = isCollectionRoute(page.route);
  const hidden = page.nav === false && !collection;
  const Icon = home ? House : collection ? Collection : PageIcon;
  const title = page.title || 'Untitled Page';
  // The More button stands where the address is while the row is pointed at, focused, current or its menu open.
  const moreShown = menuOpen || open;
  return (
    <div
      data-site-map-item={page.id}
      data-open={open ? '' : undefined}
      onPointerDown={onPointerDown}
      className={`group/row relative flex min-h-12 items-center rounded-lg pr-1 transition-colors duration-micro pointer-coarse:min-h-13 motion-reduce:transition-none ${
        open
          ? 'bg-brand-50 text-brand-950 dark:bg-brand-400/10 dark:text-brand-50'
          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70'
      } ${inside ? 'ring-2 ring-brand-500 ring-inset' : ''} ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{ paddingLeft: depth * INDENT + LEAD_PX }}
    >
      {depth > 0 ? (
        // The line down from the parent, under its chevron, so the nesting reads at a glance.
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-px bg-slate-200 dark:bg-slate-700"
          style={{ left: (depth - 1) * INDENT + LEAD_PX + CHEVRON_PX / 2 }}
        />
      ) : null}
      {canEdit ? (
        // A finger drags a row by its grip (a mouse or pen by the row itself); only a touch screen shows it.
        <span
          aria-hidden
          onPointerDown={onGripPointerDown}
          className="absolute left-0 hidden h-full w-4 touch-none items-center justify-center text-slate-300 pointer-coarse:flex dark:text-slate-600"
        >
          <Grip />
        </span>
      ) : null}
      {sections > 0 ? (
        <button
          type="button"
          data-row-sections=""
          aria-label={`${listed ? 'Hide' : 'Show'} Sections of ${title}`}
          aria-expanded={listed}
          onClick={onList}
          className="touch-target relative flex h-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 outline-none hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400 dark:hover:text-white"
          style={{ width: CHEVRON_PX }}
        >
          <span
            aria-hidden
            className={`flex transition-transform duration-micro motion-reduce:transition-none ${listed ? 'rotate-90' : ''}`}
          >
            <Chevron />
          </span>
        </button>
      ) : (
        <span aria-hidden className="shrink-0" style={{ width: CHEVRON_PX }} />
      )}
      <button
        type="button"
        data-site-map-row={page.id}
        aria-current={open ? 'page' : undefined}
        aria-label={`${title}, ${routeLabel(page.route)}${home ? ', home page' : ''}${hidden ? ', hidden from the navigation' : ''}`}
        onClick={(e) => onShow(e.timeStamp)}
        onKeyDown={onKeyDown}
        className="flex min-w-0 flex-auto cursor-pointer items-center self-stretch rounded-md pr-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        style={{ gap: GLYPH_GAP_PX }}
      >
        <PageThumb
          site={site}
          pageId={page.id}
          open={open}
          Icon={home || collection ? Icon : null}
        />
        <span
          className={`min-w-0 flex-1 truncate text-[13px] leading-5 ${
            open
              ? 'font-semibold'
              : hidden
                ? 'font-medium text-slate-500 dark:text-slate-400'
                : 'font-medium'
          }`}
        >
          {title}
        </span>
      </button>
      {/* The address, or the struck eye, at the row's end; the More button takes its place in the same room. On the
          current row, where More stays, the address is not drawn at all, so its room goes to the title. Short of room,
          the address gives way first (down to 48 px of its last part), then the title. */}
      <span
        className={`relative flex h-6 items-center justify-end ${canEdit && open ? 'shrink-0' : 'min-w-12 shrink-[1000]'}`}
        style={canEdit && open ? { minWidth: 24 } : undefined}
      >
        {canEdit && open ? null : (
          <span
            className={`flex min-w-0 items-center transition-opacity duration-micro motion-reduce:transition-none ${
              canEdit
                ? moreShown
                  ? 'opacity-0'
                  : 'group-focus-within/row:opacity-0 group-hover/row:opacity-0 pointer-coarse:opacity-0'
                : ''
            }`}
          >
            {hidden ? (
              <RowHidden />
            ) : (
              // Right to left, so a long address loses its start to the ellipsis and keeps its last part; the address
              // itself stays left to right inside.
              <span
                data-row-route=""
                aria-hidden
                dir="rtl"
                className="min-w-0 max-w-28 truncate pr-1 text-[11.5px] tabular-nums text-slate-500 dark:text-slate-400"
              >
                <span dir="ltr">{routeLabel(page.route)}</span>
              </span>
            )}
          </span>
        )}
        {canEdit ? (
          <button
            type="button"
            data-row-more=""
            aria-label={`More for ${title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={(e) => onMore(e.currentTarget)}
            className={`touch-target absolute right-0 flex size-6 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none transition-opacity duration-micro hover:bg-slate-200/70 hover:text-slate-900 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-300/60 pointer-coarse:opacity-100 motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 ${
              moreShown
                ? 'opacity-100'
                : 'opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100'
            }`}
          >
            <More />
          </button>
        ) : null}
      </span>
    </div>
  );
}

/** The row's picture: the top of its page (the header and the first section) as the frame draws it at Desktop, in the
 *  frames' scheme (dark while Preview Dark is on), so pages tell apart at a glance. Home and a collection's page keep
 *  their glyph in its corner. */
const THUMB_SECTIONS = 2;
function PageThumb({
  site,
  pageId,
  open,
  Icon,
}: {
  site: Site;
  pageId: string;
  open: boolean;
  Icon: typeof House | null;
}) {
  const scheme = useSiteEditor((s) => s.scheme);
  // Sections render once and are cached, so an edit redraws only the section it changed.
  const render = useMemo(() => {
    const out = renderEditorPage(site, pageId, undefined, scheme);
    return { ...out, sections: out.sections.slice(0, THUMB_SECTIONS) };
  }, [site, pageId, scheme]);
  return (
    <span
      className={`relative block h-9 w-[58px] shrink-0 overflow-hidden rounded-[5px] bg-white dark:bg-slate-800 ${
        open
          ? 'ring-[1.5px] ring-brand-500 dark:ring-brand-400'
          : 'ring-1 ring-slate-900/12 dark:ring-white/14'
      }`}
    >
      <TopOfPage render={(near) => (near ? render : null)} className="size-full" />
      {Icon ? (
        <span
          aria-hidden
          className="absolute bottom-0.5 left-0.5 flex scale-75 rounded bg-white/90 p-px text-slate-600 dark:bg-slate-900/90 dark:text-slate-300"
        >
          <Icon />
        </span>
      ) : null}
    </span>
  );
}

/** A page's own sections under its row, in order, each named by its kind; a press selects it in the frame. */
function SectionList({
  page,
  depth,
  sections,
  selected,
  onShow,
}: {
  page: SitePage;
  depth: number;
  sections: SiteSection[];
  selected: string | null;
  onShow: (sectionId: string) => void;
}) {
  // The page's chevron's centre: the guide drops from it, and each section's glyph lines up with the page's.
  const guide = depth * INDENT + LEAD_PX + CHEVRON_PX / 2;
  return (
    <ul
      aria-label={`Sections of ${page.title || 'Untitled Page'}`}
      data-site-map-sections={page.id}
      className="relative flex flex-col gap-px pb-1 pt-px"
      style={{ paddingLeft: depth * INDENT + LEAD_PX + CHEVRON_PX }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-1.5 top-0 w-px bg-slate-200 dark:bg-slate-700"
        style={{ left: guide }}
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
              className={`flex min-h-7 w-full cursor-pointer items-center rounded-md pr-2 text-left text-[12px] leading-4 outline-none transition-colors duration-micro pointer-coarse:min-h-10 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none ${
                on
                  ? 'bg-slate-100 font-semibold text-slate-900 dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
              }`}
              style={{ gap: GLYPH_GAP_PX }}
            >
              <span
                aria-hidden
                className={`flex shrink-0 items-center justify-center [&>svg]:size-3.5 ${on ? 'text-brand-700 dark:text-brand-300' : 'text-slate-400'}`}
                style={{ width: GLYPH_PX }}
              >
                {kindGlyph(LIBRARY_KINDS.find((k) => k.kind === section.kind)?.icon ?? 'layers')}
              </span>
              <span className="truncate">{kindLabel(section.kind)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The eye struck through: the header leaves the page out of its navigation. */
function RowHidden() {
  return (
    <HoverCard
      title="Hidden from the Navigation"
      description="The page is live at its address; the header does not list it."
    >
      <span
        data-row-hidden=""
        className="flex size-6 shrink-0 items-center justify-center text-slate-400"
      >
        <EyeOff />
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
    <div className="py-1 pr-1.5" style={{ paddingLeft: depth * INDENT + LEAD_PX + CHEVRON_PX }}>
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
  onRenameCopy,
}: {
  site: Site;
  page: SitePage;
  anchor: HTMLElement;
  actions: PageActions;
  settingsOpen: boolean;
  onClose: () => void;
  onSettings: () => void;
  onRename: () => void;
  /** Duplicate's copy, shown and named in its row as it is made. */
  onRenameCopy: (id: string) => void;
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
    // A verb that can never apply to this page where it stands (Home's Set as Home Page, the first page's Move Up):
    // left out rather than greyed (Progressive Disclosure, "hide what has nothing to act on"). A verb that waits on a
    // limit (the site's page limit, its last page) stays, greyed, with why.
    hidden?: boolean;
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
        hidden: home || isCollectionRoute(page.route),
        disabled: full,
        onClick: run(() => setSiteEditor({ addingPage: { parentId: page.id } })),
      },
    ],
    [
      {
        label: 'Set as Home Page',
        icon: M('home'),
        hidden: home,
        onClick: run(() => actions.setHome(page.id)),
      },
      {
        label: 'Duplicate',
        icon: M('copy'),
        disabled: full,
        onClick: run(() => {
          const copy = actions.duplicate(page.id);
          if (copy) onRenameCopy(copy);
        }),
      },
      {
        label: page.nav === false ? 'Show in Navigation' : 'Hide from Navigation',
        icon: M(page.nav === false ? 'eye' : 'eyeOff'),
        hidden: isCollectionRoute(page.route),
        onClick: run(() => actions.toggleNav(page.id)),
      },
    ],
    [
      {
        label: 'Move Up',
        icon: M('up'),
        hidden: !canMoveAmongSiblings(site.pages, page.id, -1),
        onClick: run(() => actions.move(page.id, -1)),
      },
      {
        label: 'Move Down',
        icon: M('down'),
        hidden: !canMoveAmongSiblings(site.pages, page.id, 1),
        onClick: run(() => actions.move(page.id, 1)),
      },
      {
        label: above ? `Move Into ${above.title}` : 'Move Into Page Above',
        icon: M('indent'),
        hidden: !above,
        onClick: run(() => actions.indent(page.id)),
      },
      {
        label: 'Move Out',
        icon: M('outdent'),
        hidden: !parent,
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
  const shown = groups
    .map((group) => group.filter((item) => !item.hidden))
    .filter((group) => group.length > 0);
  return (
    <PortalMenu anchor={anchor} onClose={onClose} landmark="Page menu">
      <MenuHeader title={page.title || 'Untitled Page'} />
      {shown.map((group, g) => (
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
