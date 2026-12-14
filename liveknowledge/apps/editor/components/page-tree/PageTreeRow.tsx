'use client';

// One row of the page tree (docs/specs/030-knowledgebase/blueprints/page-tree.md "The sidebar"). Memoised on plain
// props, with no handler of its own: the tree listens once for every row (PageTree), and the row reads its own part
// of the pointer's state from the tree's store (page-tree-ui.ts), so a hover or a drag across 500 rows renders the
// rows it leaves and enters and no others. With a mouse the row's + and ... show only while it is pointed at, holds
// focus, has its menu open or is the current page (CSS alone, ROW_CONTROLS_HIDDEN); their hover cards and the title's
// tooltip mount only while it is pointed at, holds focus or has its menu open. Hidden, they take no room, so the title
// runs the row's whole width and is cut with an ellipsis only while they show (Work Tracker 1692). On a touch screen the ... alone shows, only on the current page's row and the row whose menu is open, a
// 44 px square with no card (Add Subpage is its menu's first row), so every row keeps its title's room; a long press
// opens any row's menu (PageTree never marks a row from a finger, so a tap re-mounts nothing under it).
import { memo, type ReactNode } from 'react';
import { HoverCard, Tooltip } from '@liveknowledge/ui';
import { NameEditor } from '@liveworkspace/workbench/components/primitives/NameEditor';
import { TrustBadge } from '@/components/knowledge/TrustBadge';
import type { TrustMark } from '@/lib/knowledge/page-trust';
import { APPROVAL_MARK_LABEL, type ApprovalMark } from '@/lib/knowledge/approval-view';
import { suggestedEditsLabel } from '@/lib/knowledge/suggestion-passage';
import { AddIcon, ChevronIcon, MoreIcon } from './page-tree-icons';
import { useRowMark, type PageTreeUi } from './page-tree-ui';
import { useLivePageTitle } from '@/lib/article/live-page-title';
import { pageIconOfKey } from '@liveknowledge/document';
import { PageIconGlyph } from '@/components/page-icon/PageIconGlyph';
import {
  INSERT_LINE,
  PAGE_RENAME_FIELD,
  QUIET,
  ROW,
  ROW_BUTTON,
  ROW_CONTROLS_HIDDEN,
  ROW_CONTROLS_SHOWN,
  ROW_CONTROLS_WIDTH,
  ROW_CURRENT,
  ROW_ICON_GAP,
  ROW_ICON_SIZE,
  ROW_ICON_SLOT,
  ROW_NEST,
  ROW_REST,
  ROW_TOUCH_BUTTON,
  rowGutter,
  rowIndent,
} from './page-tree-row-styles';
import {
  PAGE_TREE_INDENT,
  PAGE_TREE_ROW,
  PAGE_TREE_TOUCH_ROW,
  type PageRow,
} from './page-tree-view';

type PageTreeRowProps = {
  row: PageRow;
  current: boolean;
  // The one row the Tab key lands on (roving tabindex); its own + and ... are the next Tab stops.
  tabStop: boolean;
  editing: boolean;
  menuOpen: boolean;
  // May change the tree: the row drags, and shows Add Subpage.
  canEdit: boolean;
  // A tab outside a tab-scoped link's scope: named "Not Shared", and not opened.
  outOfScope: boolean;
  // A touch screen: taller rows, the menu button always there.
  touch: boolean;
  ui: PageTreeUi;
  // Who is on the page, drawn before the row's buttons.
  people?: ReactNode;
  // The page's verified state: a tick or a Review Due pill at the row's right; absent for a page never verified.
  trust?: TrustMark | undefined;
  // Pending Approval or Rejected: a 6 px dot after the title (approval.md "Where it shows").
  approval?: ApprovalMark | undefined;
  // Suggested edits waiting on the page: an 8 px violet dot after the title (insights.md "On the page").
  suggestions?: number | undefined;
  // Why Add Subpage cannot run here (the depth or page limit, from pageAddRefusal): the + stays, disabled, and says so.
  addRefusal?: string | undefined;
  onRename: (id: string, name: string) => void;
  onRenameDone: () => void;
};

function PageTreeRowView({
  row,
  current,
  tabStop,
  editing,
  menuOpen,
  canEdit,
  outOfScope,
  touch,
  ui,
  people,
  trust,
  approval,
  suggestions = 0,
  addRefusal,
  onRename,
  onRenameDone,
}: PageTreeRowProps) {
  const mark = useRowMark(ui, row.id);
  const dragging = mark.includes('d');
  const zone = mark.endsWith('before')
    ? 'before'
    : mark.endsWith('after')
      ? 'after'
      : mark.endsWith('inside')
        ? 'inside'
        : null;
  // Under the pointer, holding focus, or its menu open: the row's controls take full strength.
  const active = menuOpen || mark.startsWith('h') || mark.includes('f');
  // Their hover cards are mounted on the active row and on the Tab stop row. Mounting them re-mounts the buttons they
  // wrap, so the one row whose buttons take Tab keeps them mounted: a button never loses the focus to its own card.
  const cards = active || tabStop;
  // The open page is named from its Title as it is typed (knowledgebases-and-pages.md "Name").
  const live = useLivePageTitle(current);
  const name = outOfScope ? 'Not Shared' : (live ?? row.name) || 'Untitled Page';
  // A touch row shows its ... only where it is in reach of what was tapped: the open page, or an open menu.
  const touchShown = touch && (current || menuOpen);
  const indent = rowIndent(row.level);
  const hasSubpages = row.subpages > 0;
  const icon = outOfScope ? undefined : pageIconOfKey(row.icon);
  const control = touch ? ROW_TOUCH_BUTTON : 'h-6 w-6';
  const menuButton = (
    <button
      type="button"
      // Only the Tab stop row's buttons take Tab: the tree stays one stop, and the focused row's are in reach.
      tabIndex={tabStop ? 0 : -1}
      data-row-action="menu"
      aria-label={`Page Options for ${name}`}
      aria-haspopup="menu"
      aria-expanded={menuOpen}
      className={`${ROW_BUTTON} ${control} ${active || menuOpen ? '' : QUIET}`}
    >
      <MoreIcon />
    </button>
  );
  const addButton = (
    <button
      type="button"
      tabIndex={tabStop ? 0 : -1}
      data-row-action="add"
      aria-label={`Add Subpage to ${name}`}
      // Disabled with aria-disabled, not `disabled`, so the keyboard still reaches it and its card says why.
      aria-disabled={addRefusal ? true : undefined}
      className={`${ROW_BUTTON} ${control} ${active ? '' : QUIET} ${addRefusal ? 'cursor-not-allowed opacity-50' : ''}`}
    >
      <AddIcon />
    </button>
  );
  return (
    <div
      role="treeitem"
      // The state is part of the row's name: a screen reader hears it with the title.
      aria-label={[
        name,
        ...(trust ? [trust === 'verified' ? 'Verified' : 'Review Due'] : []),
        ...(approval ? [APPROVAL_MARK_LABEL[approval]] : []),
        ...(suggestions > 0 ? [suggestedEditsLabel(suggestions)] : []),
      ].join(', ')}
      aria-level={row.level}
      aria-posinset={row.position}
      aria-setsize={row.siblings}
      aria-selected={current}
      aria-current={current ? 'page' : undefined}
      aria-expanded={hasSubpages ? row.open : undefined}
      aria-disabled={outOfScope || undefined}
      tabIndex={tabStop ? 0 : -1}
      data-page-row={row.id}
      data-current={current || undefined}
      draggable={canEdit && !editing && !outOfScope}
      style={{ paddingLeft: indent, height: touch ? PAGE_TREE_TOUCH_ROW : PAGE_TREE_ROW }}
      className={`${ROW} ${current ? ROW_CURRENT : ROW_REST} ${zone === 'inside' ? ROW_NEST : ''} ${
        dragging ? 'opacity-50' : ''
      } ${outOfScope ? 'cursor-default text-slate-500 dark:text-slate-400' : ''}`}
    >
      {zone === 'before' ? (
        <span
          data-insert-line="before"
          className={`${INSERT_LINE} -top-px`}
          style={{ left: indent }}
        />
      ) : null}
      {zone === 'after' ? (
        <span
          data-insert-line="after"
          className={`${INSERT_LINE} -bottom-px`}
          // Dropped after an open page it becomes that page's first subpage: the line starts a level in.
          style={{ left: indent + (row.open ? PAGE_TREE_INDENT : 0) }}
        />
      ) : null}
      {hasSubpages ? (
        <button
          type="button"
          tabIndex={-1}
          data-row-action="toggle"
          aria-label={`${row.open ? 'Collapse' : 'Expand'} ${name}`}
          data-row-gutter=""
          className={`${ROW_BUTTON} ${touch ? 'h-11' : 'h-5'} ${rowGutter(touch)}`}
        >
          <ChevronIcon
            className={`motion-safe:transition-transform motion-safe:duration-micro ${
              row.open ? 'rotate-90' : ''
            }`}
          />
        </button>
      ) : (
        <span aria-hidden data-row-gutter="" className={`shrink-0 ${rowGutter(touch)}`} />
      )}
      {icon ? (
        <PageIconGlyph icon={icon} size={ROW_ICON_SIZE} className={ROW_ICON_GAP} />
      ) : row.iconSlot ? (
        <span aria-hidden data-row-icon-slot="" className={ROW_ICON_SLOT} />
      ) : null}
      {editing ? (
        <NameEditor
          label="Page name"
          initial={row.name}
          onCommit={(next) => {
            onRename(row.id, next);
            onRenameDone();
          }}
          onCancel={onRenameDone}
          className={PAGE_RENAME_FIELD}
        />
      ) : active ? (
        // The full title, for a row too narrow to show it: on hover, and at once on the row's keyboard focus.
        <Tooltip label={name} focused={mark.includes('f')}>
          <span data-page-title dir="auto" className="min-w-0 flex-1 truncate text-left">
            {name}
          </span>
        </Tooltip>
      ) : (
        <span
          data-page-title
          // Its direction from its own first strong letter, so an Arabic or Hebrew name keeps its start and is cut at
          // its end; beside its icon whichever way it reads (article-pages.md "Direction").
          dir="auto"
          // A page shown only because a filter's match sits under it: quieter, the way there and not a result.
          className={`min-w-0 flex-1 truncate text-left ${row.context ? 'text-slate-500 dark:text-slate-400' : ''}`}
        >
          {name}
        </span>
      )}
      {approval && !editing && !outOfScope ? (
        <span
          aria-hidden
          // Named in the row's own label for a screen reader; the meta row's pill says it in words.
          data-approval-dot={approval}
          className={`size-1.5 shrink-0 rounded-full ${approval === 'pending' ? 'bg-violet-500 dark:bg-violet-400' : 'bg-rose-500 dark:bg-rose-400'}`}
        />
      ) : null}
      {suggestions > 0 && !editing && !outOfScope ? (
        <span
          aria-hidden
          // Named in the row's own label for a screen reader; the page's pill says it in words.
          data-suggestions-dot={suggestions}
          className="size-2 shrink-0 rounded-full bg-violet-600 dark:bg-violet-400"
        />
      ) : null}
      {trust && !editing && !outOfScope ? <TrustBadge mark={trust} compact /> : null}
      {people}
      {/* The row's buttons: hidden with a mouse, their box is empty, so the title has the room (ROW_CONTROLS_HIDDEN). */}
      <span
        data-row-controls
        // A touch row's box is the ... or nothing, with no hover or focus width: the Pages sheet in a narrow window
        // takes a mouse too, and the hidden box's 50 px on hover would cut the title for empty room.
        className={
          touch
            ? `${ROW_CONTROLS_SHOWN} ${touchShown ? 'w-11' : 'w-0'}`
            : `${current || menuOpen ? ROW_CONTROLS_SHOWN : ROW_CONTROLS_HIDDEN} ${ROW_CONTROLS_WIDTH}`
        }
      >
        {editing || outOfScope ? null : touch ? (
          // On touch, the ... alone and plain (a finger has no hover for a card to answer), only on the current row or
          // the row whose menu is open: two 44 px squares cut a tablet sidebar's open title to its first letters, and
          // Add Subpage is the menu's first row (Work Tracker 1417; knowledgebases-and-pages.md "A row's + and ...").
          touchShown ? (
            menuButton
          ) : null
        ) : (
          // Shown on hover with a mouse, always on touch (owner, 2026-11-21), quiet until the row is active. Their
          // hover cards are drawn on the active row only, so 500 rows carry 1,000 plain buttons and no extra cards.
          <>
            {canEdit ? (
              cards ? (
                <HoverCard
                  title="Add Subpage"
                  description={addRefusal ?? 'Adds a new page under this one.'}
                >
                  {addButton}
                </HoverCard>
              ) : (
                addButton
              )
            ) : null}
            {cards ? (
              <HoverCard
                title="Page Options"
                description={
                  canEdit
                    ? 'Rename, move, duplicate or delete this page.'
                    : 'Copy a link to this page.'
                }
                disabled={menuOpen}
              >
                {menuButton}
              </HoverCard>
            ) : (
              menuButton
            )}
          </>
        )}
      </span>
    </div>
  );
}

// The tree reads its rows afresh whenever the list, what is opened or the current page changes, so a row's `row` is
// a new object each time: compared field by field, a row whose page did not change does not render.
function sameRowProps(a: PageTreeRowProps, b: PageTreeRowProps): boolean {
  for (const key of Object.keys(b) as (keyof PageTreeRowProps)[]) {
    if (Object.is(a[key], b[key])) continue;
    if (key !== 'row') return false;
    const [x, y] = [a.row, b.row];
    for (const field of Object.keys(y) as (keyof PageRow)[]) {
      if (x[field] !== y[field]) return false;
    }
  }
  return true;
}

export const PageTreeRow = memo(PageTreeRowView, sameRowProps);
