'use client';
// The Design panel's Items group (docs/specs/004-interface-design/site-editor.md "Items in a section"): a section's
// items as a list named for what they are (Plans, Questions, Fields), its count and its layout's most in the label
// row. A row a press selects on the canvas, dragged (a mouse by the row, a finger by its grip) or moved with Alt+Up and
// Alt+Down, its More menu holding Move Earlier, Move Later, Duplicate and Remove; Add under the rows. Rows slide in
// and out as they come and go. The header's group is its Links: the pages its navigation shows.
import { Fragment, useRef, useState, type KeyboardEvent } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import { useRowReorderDrag } from '@liveworkspace/workbench/hooks/ui/useRowReorderDrag';
import { useRowMotion } from '@liveworkspace/workbench/hooks/ui/useRowMotion';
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
  lucideCopy,
  lucideEllipsis,
  lucideEye,
  lucideEyeOff,
  lucideFilePlus,
  lucideGripVertical,
  lucidePlus,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livesites/ui';
import {
  SITE_HEADER,
  isCollectionRoute,
  pageParents,
  type Site,
  type SitePage,
  type SiteSection,
} from '@livesites/design/site';
import {
  kindLabel,
  sectionItemGroups,
  sectionVariant,
  type ItemGroup,
  type SectionItems,
} from '@livesites/templates/site';
import { onlyOne } from './selected-item';
import { PanelSection } from '../site-ui';
import { setSiteEditor } from '../site-editor-store';
import { usePageActions } from '../pages/usePageActions';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { titleNoun, useItemActions } from './useItemActions';

const Grip = lucideGlyph(lucideGripVertical, 14);
const More = lucideGlyph(lucideEllipsis, 16);
const Plus = lucideGlyph(lucidePlus, 14);
const MENU_ICONS = {
  up: lucideGlyph(lucideArrowUp, MENU_ICON_PX),
  down: lucideGlyph(lucideArrowDown, MENU_ICON_PX),
  copy: lucideGlyph(lucideCopy, MENU_ICON_PX),
  bin: lucideGlyph(lucideTrash2, MENU_ICON_PX),
  eye: lucideGlyph(lucideEye, MENU_ICON_PX),
  eyeOff: lucideGlyph(lucideEyeOff, MENU_ICON_PX),
  page: lucideGlyph(lucideFilePlus, MENU_ICON_PX),
};
const M = (key: keyof typeof MENU_ICONS) => {
  const G = MENU_ICONS[key];
  return <G />;
};

const OWN_GROUPS = new Set<ItemGroup>(['paragraphs', 'buttons']);

/** Every list a section's items can be changed in: its items, a form's fields, the header's links, or the section's
 *  own paragraphs or buttons. */
export function SectionItemsGroups({
  site,
  section,
  selectedId,
  scope = null,
}: {
  site: Site;
  section: SiteSection;
  selectedId: string | null;
  /** With a point selected (a plan's feature), its plan. */
  scope?: string | null;
}) {
  if (section.pageId === SITE_HEADER) return <HeaderLinks site={site} />;
  // A section's own paragraphs and buttons list only while one of them is selected: every section has a paragraph,
  // and a list of one on each would crowd the panel. A plan's features list while the plan, or one of them, is.
  const plan = scope ?? selectedId;
  const groups = sectionItemGroups(site, section, { within: plan }).filter(
    (g) =>
      !onlyOne(g.limits) &&
      (!OWN_GROUPS.has(g.group) || (selectedId !== null && g.ids.includes(selectedId))),
  );
  return (
    <>
      {groups.map((g) => (
        <ItemsList
          key={g.group === 'points' ? `points:${g.scope}` : g.group}
          section={section}
          list={g}
          selectedId={g.group === 'items' && scope ? scope : selectedId}
        />
      ))}
    </>
  );
}

// --- A section's items -------------------------------------------------------------------------------------------

function ItemsList({
  section,
  list,
  selectedId,
}: {
  section: SiteSection;
  list: SectionItems;
  selectedId: string | null;
}) {
  const actions = useItemActions();
  const motion = useRowMotion();
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const ol = useRef<HTMLOListElement>(null);
  const { ids, labels, limits, noun, group, scope } = list;
  const count = ids.length;
  const one = titleNoun(noun[0]);
  const many = titleNoun(noun[1]);
  const layout = sectionVariant(section.variant)?.label ?? kindLabel(section.kind);
  const full = count >= limits.max;
  const fewest = count <= limits.min;
  const fullWhy = `${layout} shows ${limits.max} ${limits.max === 1 ? noun[0] : noun[1]} at most.`;
  const fewestWhy = `${layout} keeps ${limits.min} ${limits.min === 1 ? noun[0] : noun[1]} at least.`;
  const name = (i: number) => labels[i] || `${one} ${i + 1}`;
  const reorder = useRowReorderDrag({
    slot: 'site-item-slot',
    count,
    onDrop: (id, drop) => {
      const from = ids.indexOf(id);
      const to =
        drop.side === 'inside'
          ? null
          : (() => {
              let t = drop.side === 'before' ? drop.index : drop.index + 1;
              if (from < t) t -= 1;
              return t === from ? null : t;
            })();
      if (to !== null) actions.move(section.id, id, to);
    },
  });
  const focusRow = (id: string) =>
    requestAnimationFrame(() =>
      ol.current?.querySelector<HTMLElement>(`[data-site-item-row="${id}"]`)?.focus(),
    );
  const remove = (i: number) => {
    const id = ids[i]!;
    motion.leave(i, () => actions.remove(section.id, id, group));
  };
  const add = () => {
    if (full) return;
    actions.add(section.id, group, undefined, scope);
    motion.enter(count);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (isComposingKey(e)) return;
    const id = ids[i]!;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const to = i + (e.key === 'ArrowUp' ? -1 : 1);
      if (to < 0 || to >= count) return;
      if (e.altKey) actions.move(section.id, id, to);
      focusRow(e.altKey ? id : ids[to]!);
    }
  };
  const menuAt = menu ? ids.indexOf(menu.id) : -1;
  return (
    <PanelSection
      title={many}
      aside={
        <span
          data-items-count=""
          className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400"
        >
          {limits.max >= 24 ? count : `${count} of ${limits.max}`}
        </span>
      }
    >
      <ol
        ref={ol}
        aria-label={many}
        data-site-items={group}
        className="-mx-1.5 flex flex-col"
        onPointerMove={reorder.moveDrag}
        onPointerUp={reorder.endDrag}
        onPointerCancel={reorder.endDrag}
      >
        {ids.map((id, i) => {
          const on = id === selectedId;
          const row = motion.rowProps(i);
          return (
            <li
              key={id}
              data-site-item-slot={i}
              className={`pb-px ${row.className} ${reorder.moving && reorder.draggingId === id ? 'opacity-40' : ''}`}
              onAnimationEnd={row.onAnimationEnd}
            >
              {reorder.caretBefore(i) ? <DropCaret /> : null}
              <div
                data-site-item={id}
                data-selected={on ? '' : undefined}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') return;
                  if ((e.target as Element).closest('[data-row-more]')) return;
                  reorder.beginDrag(e, id);
                }}
                className={`group/row relative flex min-h-8 cursor-grab items-start gap-1 pointer-coarse:items-center rounded-lg pl-1 pr-1 transition-colors duration-micro active:cursor-grabbing pointer-coarse:min-h-11 motion-reduce:transition-none ${
                  on
                    ? 'bg-brand-50 text-brand-950 dark:bg-brand-400/10 dark:text-brand-50'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70'
                }`}
              >
                <span
                  aria-hidden
                  onPointerDown={(e) => {
                    if (e.pointerType === 'touch') reorder.beginDrag(e, id);
                  }}
                  className="flex h-8 w-4 shrink-0 touch-none items-center justify-center text-slate-400 dark:text-slate-400"
                >
                  <Grip />
                </span>
                <button
                  type="button"
                  data-site-item-row={id}
                  aria-current={on ? 'true' : undefined}
                  aria-label={`${name(i)}, ${noun[0]} ${i + 1} of ${count}`}
                  onClick={(e) => {
                    if (!reorder.consumeDragClick(e.timeStamp)) actions.select(section.id, id);
                  }}
                  onKeyDown={(e) => onKey(e, i)}
                  className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-start gap-2 self-stretch rounded-md py-1.5 pr-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500 pointer-coarse:items-center"
                >
                  <span
                    aria-hidden
                    className="w-4 shrink-0 text-right text-[11px] font-medium leading-5 tabular-nums text-slate-500 dark:text-slate-400"
                  >
                    {i + 1}
                  </span>
                  <span
                    className={`line-clamp-2 min-w-0 flex-1 break-words text-[13px] leading-5 ${on ? 'font-semibold' : 'font-medium'} ${labels[i] ? '' : 'text-slate-500 dark:text-slate-400'}`}
                  >
                    {name(i)}
                  </span>
                </button>
                <button
                  type="button"
                  data-row-more=""
                  aria-label={`More for ${name(i)}`}
                  aria-haspopup="menu"
                  aria-expanded={menu?.id === id}
                  onClick={(e) => setMenu({ id, anchor: e.currentTarget })}
                  className={`relative touch-target mt-1 flex size-6 pointer-coarse:mt-0 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none transition-opacity duration-micro hover:bg-slate-200/70 hover:text-slate-900 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-300/60 pointer-coarse:opacity-100 motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 ${
                    menu?.id === id || on
                      ? 'opacity-100'
                      : 'opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100'
                  }`}
                >
                  <More />
                </button>
              </div>
            </li>
          );
        })}
        {reorder.caretAfterLast ? <DropCaret /> : null}
      </ol>
      <HoverCard
        block
        title={`Add ${one}`}
        description={full ? fullWhy : `A new ${noun[0]} at the end, built like the others.`}
      >
        <button
          type="button"
          data-items-add={group}
          aria-disabled={full || undefined}
          onClick={add}
          className={`mt-1.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed text-[13px] font-medium transition-colors duration-micro pointer-coarse:h-11 ${
            full
              ? 'cursor-not-allowed border-slate-200 text-slate-400 dark:border-slate-700 dark:text-slate-400'
              : 'cursor-pointer border-slate-300 text-slate-700 hover:border-brand-500 hover:bg-brand-50 hover:text-brand-800 dark:border-slate-600 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-400/10 dark:hover:text-brand-100'
          }`}
        >
          <Plus />
          <span className="text-optical-line">Add {one}</span>
        </button>
      </HoverCard>
      {menu && menuAt >= 0 ? (
        <PortalMenu anchor={menu.anchor} onClose={() => setMenu(null)} landmark={`${one} menu`}>
          <MenuHeader title={name(menuAt)} />
          {[
            [
              {
                label: 'Move Earlier',
                icon: M('up'),
                hidden: menuAt <= 0,
                onClick: () => actions.move(section.id, menu.id, menuAt - 1),
              },
              {
                label: 'Move Later',
                icon: M('down'),
                hidden: menuAt >= count - 1,
                onClick: () => actions.move(section.id, menu.id, menuAt + 1),
              },
              {
                label: 'Duplicate',
                icon: M('copy'),
                disabled: full,
                why: full ? fullWhy : undefined,
                onClick: () => {
                  actions.duplicate(section.id, menu.id, group);
                  motion.enter(menuAt + 1);
                },
              },
            ],
            [
              {
                label: 'Remove',
                icon: M('bin'),
                disabled: fewest,
                why: fewest ? fewestWhy : undefined,
                onClick: () => remove(menuAt),
              },
            ],
          ]
            .map((g) => g.filter((it) => !('hidden' in it && it.hidden)))
            .filter((g) => g.length)
            .map((g, gi) => (
              <Fragment key={gi}>
                {gi > 0 ? <ContextMenuDivider /> : null}
                {g.map((it) => (
                  <MenuActionRow
                    key={it.label}
                    plain
                    label={it.label}
                    icon={it.icon}
                    disabled={'disabled' in it ? it.disabled : false}
                    why={'why' in it ? it.why : undefined}
                    onClick={() => {
                      setMenu(null);
                      it.onClick();
                    }}
                  />
                ))}
              </Fragment>
            ))}
        </PortalMenu>
      ) : null}
    </PanelSection>
  );
}

// --- The header's links --------------------------------------------------------------------------------------------

/** The pages the navigation shows, in order (render-html's nav: shown, and not a collection's page). */
const navPages = (site: Site): SitePage[] =>
  site.pages.filter((p) => p.nav !== false && !isCollectionRoute(p.route));

function HeaderLinks({ site }: { site: Site }) {
  const pages = usePageActions();
  const phone = useIsMobileViewport();
  const motion = useRowMotion();
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const [adding, setAdding] = useState<HTMLElement | null>(null);
  const shown = navPages(site);
  const hidden = site.pages.filter((p) => p.nav === false && !isCollectionRoute(p.route));
  // A link moves among the links of pages at its own level: a move never puts a page inside another, or out of one,
  // which would change its address (that is the Pages sidebar's).
  const parents = pageParents(site.pages);
  const level = (id: string) => parents.get(id) ?? null;
  const sibling = (i: number, delta: -1 | 1) => {
    const page = shown[i];
    for (let k = i + delta; page && k >= 0 && k < shown.length; k += delta)
      if (level(shown[k]!.id) === level(page.id)) return shown[k]!;
    return null;
  };
  const reorder = useRowReorderDrag({
    slot: 'site-link-slot',
    count: shown.length,
    onDrop: (id, drop) => {
      const target = shown[drop.index];
      if (!target || target.id === id || drop.side === 'inside') return;
      if (level(target.id) !== level(id)) return;
      pages.drop(id, target.id, drop.side);
    },
  });
  const move = (i: number, delta: -1 | 1) => {
    const page = shown[i];
    const target = sibling(i, delta);
    if (page && target) pages.drop(page.id, target.id, delta < 0 ? 'before' : 'after');
  };
  const menuAt = menu ? shown.findIndex((p) => p.id === menu.id) : -1;
  return (
    <PanelSection
      title="Links"
      aside={
        <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
          {shown.length}
        </span>
      }
    >
      <ol
        aria-label="Links"
        data-site-links=""
        className="-mx-1.5 flex flex-col"
        onPointerMove={reorder.moveDrag}
        onPointerUp={reorder.endDrag}
        onPointerCancel={reorder.endDrag}
      >
        {shown.map((page, i) => {
          const row = motion.rowProps(i);
          const title = page.title || 'Untitled Page';
          return (
            <li
              key={page.id}
              data-site-link-slot={i}
              className={`pb-px ${row.className} ${reorder.moving && reorder.draggingId === page.id ? 'opacity-40' : ''}`}
              onAnimationEnd={row.onAnimationEnd}
            >
              {reorder.caretBefore(i) ? <DropCaret /> : null}
              <div
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') return;
                  if ((e.target as Element).closest('[data-row-more]')) return;
                  reorder.beginDrag(e, page.id);
                }}
                className="group/row relative flex min-h-8 cursor-grab items-start gap-1 pointer-coarse:items-center rounded-lg pl-1 pr-1 text-slate-700 transition-colors duration-micro hover:bg-slate-100 active:cursor-grabbing pointer-coarse:min-h-11 motion-reduce:transition-none dark:text-slate-200 dark:hover:bg-slate-800/70"
              >
                <span
                  aria-hidden
                  onPointerDown={(e) => {
                    if (e.pointerType === 'touch') reorder.beginDrag(e, page.id);
                  }}
                  className="flex h-8 w-4 shrink-0 touch-none items-center justify-center text-slate-400 dark:text-slate-400"
                >
                  <Grip />
                </span>
                <button
                  type="button"
                  data-site-link-row={page.id}
                  aria-label={`${title}, ${page.route}`}
                  onClick={(e) => {
                    if (!reorder.consumeDragClick(e.timeStamp)) pages.go(page.id);
                  }}
                  onKeyDown={(e) => {
                    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
                    e.preventDefault();
                    move(i, e.key === 'ArrowUp' ? -1 : 1);
                  }}
                  className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-start gap-2 self-stretch rounded-md py-1.5 pr-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500 pointer-coarse:items-center"
                >
                  <span className="line-clamp-2 min-w-0 flex-1 break-words text-[13px] font-medium leading-5">
                    {title}
                  </span>
                  <span className="max-w-24 shrink-0 truncate text-[11.5px] leading-5 tabular-nums text-slate-500 dark:text-slate-400">
                    {page.route}
                  </span>
                </button>
                <button
                  type="button"
                  data-row-more=""
                  aria-label={`More for ${title}`}
                  aria-haspopup="menu"
                  aria-expanded={menu?.id === page.id}
                  onClick={(e) => setMenu({ id: page.id, anchor: e.currentTarget })}
                  className={`relative touch-target mt-1 flex size-6 pointer-coarse:mt-0 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none transition-opacity duration-micro hover:bg-slate-200/70 hover:text-slate-900 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand-500 pointer-coarse:opacity-100 motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white ${
                    menu?.id === page.id
                      ? 'opacity-100'
                      : 'opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100'
                  }`}
                >
                  <More />
                </button>
              </div>
            </li>
          );
        })}
        {reorder.caretAfterLast ? <DropCaret /> : null}
      </ol>
      <button
        type="button"
        data-links-add=""
        aria-haspopup="menu"
        aria-expanded={!!adding}
        onClick={(e) => setAdding(e.currentTarget)}
        className="mt-1.5 flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 text-[13px] font-medium text-slate-700 transition-colors duration-micro hover:border-brand-500 hover:bg-brand-50 hover:text-brand-800 pointer-coarse:h-11 dark:border-slate-600 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-400/10 dark:hover:text-brand-100"
      >
        <Plus />
        <span className="text-optical-line">Add Link</span>
      </button>
      {adding ? (
        <PortalMenu anchor={adding} onClose={() => setAdding(null)} landmark="Add Link menu">
          {hidden.length ? <MenuHeader title="Show in Navigation" /> : null}
          {hidden.map((p) => (
            <MenuActionRow
              key={p.id}
              plain
              label={p.title || 'Untitled Page'}
              icon={M('eye')}
              onClick={() => {
                setAdding(null);
                pages.toggleNav(p.id);
                // It joins the links at its place in the site's page order.
                motion.enter(
                  site.pages
                    .filter(
                      (x) => x.id === p.id || (x.nav !== false && !isCollectionRoute(x.route)),
                    )
                    .findIndex((x) => x.id === p.id),
                );
              }}
            />
          ))}
          {hidden.length ? <ContextMenuDivider /> : null}
          <MenuActionRow
            plain
            label="New Page"
            icon={M('page')}
            disabled={pages.full}
            why={pages.full ? 'A site holds 60 pages at most' : undefined}
            onClick={() => {
              setAdding(null);
              setSiteEditor({
                addingPage: { parentId: null },
                ...(phone ? { panel: 'pages' } : {}),
              });
            }}
          />
        </PortalMenu>
      ) : null}
      {menu && menuAt >= 0 ? (
        <PortalMenu anchor={menu.anchor} onClose={() => setMenu(null)} landmark="Link menu">
          <MenuHeader title={shown[menuAt]!.title || 'Untitled Page'} />
          {sibling(menuAt, -1) ? (
            <MenuActionRow
              plain
              label="Move Earlier"
              icon={M('up')}
              onClick={() => {
                setMenu(null);
                move(menuAt, -1);
              }}
            />
          ) : null}
          {sibling(menuAt, 1) ? (
            <MenuActionRow
              plain
              label="Move Later"
              icon={M('down')}
              onClick={() => {
                setMenu(null);
                move(menuAt, 1);
              }}
            />
          ) : null}
          {sibling(menuAt, -1) || sibling(menuAt, 1) ? <ContextMenuDivider /> : null}
          <MenuActionRow
            plain
            label="Hide from Navigation"
            icon={M('eyeOff')}
            onClick={() => {
              const id = menu.id;
              setMenu(null);
              motion.leave(menuAt, () => pages.toggleNav(id));
            }}
          />
        </PortalMenu>
      ) : null}
    </PanelSection>
  );
}
