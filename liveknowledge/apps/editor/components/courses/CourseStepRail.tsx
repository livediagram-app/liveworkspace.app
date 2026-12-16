'use client';

// The course's pages down the left, in Learn and in Build alike (docs/specs/030-knowledgebase/courses.md "Learn and
// Build"), laid out as livedocuments' Contents lays out a deck's slides (packages/workbench PageContentsList, its
// filmstrip): each row the page's number with its tools stacked under it on the left, then the page's picture as
// wide as the column and its name under it. The page's tools are Contents' own (PageRowStack: the grip, Delete and
// ⋯, by the one reveal rule), so a row is dragged to reorder it as a slide is. In Study a row's number turns to a tick
// once the page is done. The picture is the page as Pages draws it (CoursePageThumb).
import { Fragment, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { lucideArrowDown, lucideArrowUp, lucideTrash2 } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import {
  PageRowStack,
  usePageRowMenu,
  type PageRowMenuHandle,
} from '@liveworkspace/workbench/components/canvas/PageRowMenu';
import { DropCaret } from '@liveworkspace/workbench/components/primitives/DropCaret';
import {
  MenuActionRow,
  MenuGroupSeparator,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import {
  useRowReorderDrag,
  rowDropIndex,
} from '@liveworkspace/workbench/hooks/ui/useRowReorderDrag';
import { GripIcon, SmallTickIcon } from './course-icons';
import { CoursePageThumb } from './CoursePageView';
import { Presence, useNewIds } from './Presence';

const MoveUpIcon = lucideGlyph(lucideArrowUp, 16);
const MoveDownIcon = lucideGlyph(lucideArrowDown, 16);
const RemoveFromCourseIcon = lucideGlyph(lucideTrash2, 16);

const SLOT = 'course-slot';

export type RailStep = {
  id: string;
  tab: string;
  title: string;
  done?: boolean;
  missing?: boolean;
};

/** What Build adds: reordering and removing, each step's page by its id. */
export type RailEdit = {
  moveTo: (id: string, to: number) => void;
  remove: (id: string) => void;
  busy: boolean;
  /** A page on its way out: its row shrinks away, then `left` runs and the course lets it go. */
  leaving?: string | null;
  left?: (id: string) => void;
};

export function CourseStepRail<S extends RailStep>({
  steps,
  current,
  onOpen,
  label,
  badges,
  edit,
}: {
  steps: readonly S[];
  current: string | undefined;
  onOpen: (id: string) => void;
  label: string;
  // A row's marks after its name (Build's question count, Learn's Read Again).
  badges?: (step: S) => ReactNode;
  edit?: RailEdit | undefined;
}) {
  const menu = usePageRowMenu();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const reorderable = !!edit && steps.length > 1 && !edit.busy;
  const reorder = useRowReorderDrag({
    slot: SLOT,
    count: steps.length,
    disabled: !reorderable,
    onDrop: (id, drop) => {
      const from = steps.findIndex((s) => s.id === id);
      const to = rowDropIndex(from, drop, steps.length);
      if (to !== null) edit?.moveTo(id, to);
    },
  });
  const handle: PageRowMenuHandle = {
    openId: menu.openId,
    registerTrigger: menu.registerTrigger,
    toggle: menu.toggle,
  };
  // Up and down move between pages, as Contents' rows do; Home and End to the ends.
  const onKey = (e: KeyboardEvent, i: number) => {
    const to =
      e.key === 'ArrowDown'
        ? i + 1
        : e.key === 'ArrowUp'
          ? i - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? steps.length - 1
              : null;
    if (to === null || to < 0 || to >= steps.length) return;
    e.preventDefault();
    const next = steps[to]!;
    onOpen(next.id);
    buttons.current.get(next.id)?.focus();
  };
  const menuIndex = menu.openId ? steps.findIndex((s) => s.id === menu.openId) : -1;
  const menuStep = menuIndex >= 0 ? steps[menuIndex] : undefined;
  // A page just added to the course grows into the sidebar.
  const fresh = useNewIds(steps.map((s) => s.id));
  return (
    <>
      {/* Narrower than the three panes, the rail runs across above the page, as a strip. */}
      <ol
        aria-label={label}
        className="flex flex-col gap-0.5 max-lg:flex-row max-lg:overflow-x-auto max-lg:pb-1"
      >
        {steps.map((s, i) => {
          const here = s.id === current;
          return (
            <Fragment key={s.id}>
              {reorder.caretBefore(i) ? <DropCaret /> : null}
              <Presence
                as="li"
                className="max-lg:shrink-0"
                appear={fresh.has(s.id)}
                leaving={edit?.leaving === s.id}
                onLeft={() => edit?.left?.(s.id)}
              >
                <div
                  data-course-slot={i}
                  onPointerDown={(e) => {
                    if (!edit) return;
                    menu.rowProps(s.id).onPointerDown(e);
                    if (e.pointerType !== 'touch') reorder.beginDrag(e, s.id);
                  }}
                  onPointerMove={reorder.moveDrag}
                  onPointerUp={reorder.endDrag}
                  onPointerCancel={reorder.endDrag}
                  onContextMenu={edit ? menu.rowProps(s.id).onContextMenu : undefined}
                  // Contents' filmstrip row: here, the brand's tint; else a quiet hover.
                  className={`group relative flex w-full cursor-pointer max-lg:w-48 max-lg:shrink-0 select-none items-start gap-1.5 rounded-xl py-2 pr-2 pl-1 transition [-webkit-touch-callout:none] has-[>button:focus-visible]:outline-2 has-[>button:focus-visible]:outline-brand-600 ${
                    reorder.moving && reorder.draggingId === s.id ? 'opacity-50' : ''
                  } ${here ? 'bg-brand-50/80 dark:bg-brand-500/10' : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/70'}`}
                >
                  {/* One button stretched across the row opens the page; the tools sit above it as controls of their own. */}
                  <button
                    ref={(el) => {
                      if (el) buttons.current.set(s.id, el);
                      else buttons.current.delete(s.id);
                    }}
                    type="button"
                    aria-label={`${s.title}${s.done ? ', done' : ''}`}
                    aria-current={here ? 'step' : undefined}
                    onClick={(e) => {
                      if (reorder.consumeDragClick(e.timeStamp)) return;
                      onOpen(s.id);
                    }}
                    onKeyDown={(e) => onKey(e, i)}
                    className="absolute inset-0 z-0 cursor-pointer rounded-[inherit] outline-none"
                  />
                  <span className="flex w-6 shrink-0 flex-col items-center gap-1 pt-0.5">
                    {s.done ? (
                      <span
                        aria-hidden
                        className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white"
                      >
                        <SmallTickIcon />
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className={`text-xs font-semibold tabular-nums ${here ? 'text-brand-700 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400'}`}
                      >
                        {i + 1}
                      </span>
                    )}
                    {edit ? (
                      <PageRowStack
                        id={s.id}
                        name={s.title}
                        menu={handle}
                        shown={here}
                        // A course keeps at least one page: its only page has no Remove.
                        remove={steps.length > 1 ? () => edit.remove(s.id) : undefined}
                        grip={
                          reorderable ? (
                            <span
                              aria-hidden
                              data-contents-grip=""
                              onPointerDown={(e) => {
                                if (e.pointerType === 'touch') reorder.beginDrag(e, s.id);
                              }}
                              className="relative z-10 flex h-6 w-5 shrink-0 cursor-grab touch-none items-center justify-center text-slate-400"
                            >
                              <GripIcon />
                            </span>
                          ) : null
                        }
                      />
                    ) : null}
                  </span>
                  <span className="pointer-events-none flex min-w-0 flex-1 flex-col gap-1.5">
                    <span
                      aria-hidden
                      className={`relative block aspect-[16/10] overflow-hidden rounded-lg transition ${
                        here
                          ? 'shadow-md ring-2 ring-brand-500'
                          : 'shadow-sm ring-1 ring-slate-900/10 group-hover:shadow-md group-hover:ring-slate-900/20 dark:ring-white/15 dark:group-hover:ring-white/30'
                      } ${s.missing ? 'opacity-50' : ''}`}
                    >
                      <CoursePageThumb tabId={s.tab} />
                    </span>
                    <span className="flex h-6 min-w-0 items-center gap-1.5 pl-0.5">
                      <span
                        className={`min-w-0 flex-1 truncate text-xs font-medium ${s.missing ? 'text-slate-500 line-through dark:text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}
                      >
                        {s.title}
                      </span>
                      {badges ? (
                        <span className="relative z-10 flex shrink-0 items-center gap-1">
                          {badges(s)}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </div>
              </Presence>
            </Fragment>
          );
        })}
        {reorder.caretAfterLast ? <DropCaret /> : null}
      </ol>
      {edit && menuStep ? (
        <span
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <PortalMenu
            anchor={menu.anchor}
            placement="below-start"
            onClose={menu.close}
            landmark={`${menuStep.title} actions`}
          >
            <MenuActionRow
              plain
              icon={<MoveUpIcon />}
              label="Move Up"
              disabled={menuIndex === 0 || edit.busy}
              onClick={() => {
                menu.close();
                edit.moveTo(menuStep.id, menuIndex - 1);
              }}
            />
            <MenuActionRow
              plain
              icon={<MoveDownIcon />}
              label="Move Down"
              disabled={menuIndex === steps.length - 1 || edit.busy}
              onClick={() => {
                menu.close();
                edit.moveTo(menuStep.id, menuIndex + 1);
              }}
            />
            <MenuGroupSeparator />
            <MenuActionRow
              plain
              icon={<RemoveFromCourseIcon />}
              label={steps.length > 1 ? 'Remove From Course' : 'A Course Keeps One Page'}
              disabled={edit.busy || steps.length <= 1}
              onClick={() => {
                menu.close();
                edit.remove(menuStep.id);
              }}
            />
          </PortalMenu>
        </span>
      ) : null}
    </>
  );
}
