'use client';

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { EllipsisIcon } from '@liveworkspace/ui';
import { CountBadge } from '@liveworkspace/ui';
import { Kbd } from './category-flyout-items';
import {
  MenuActionRow,
  MenuGroupSeparator,
  MenuHeader,
  PortalMenu,
} from '../primitives/PortalMenu';

// The category bar's More (docs/specs/007-editor/toolbar-layout.md "The strip's room"): the categories a strip too
// narrow for its room folds away (useBarFold), behind one button at the bar's end, drawn as a category button is.
// A press lists them; choosing one opens its flyout under More, which stays lit while it is open, as a category's
// own button does. An editor may keep categories in More for good, in named groups (livesites's Connected and Saved,
// each a `section` heading its first row), with a count on a row; and name More while its bar names its categories. A
// strip too narrow even for its quick tools (livediagram's Quick Pick) folds those in here too, listed first.

export const MORE_CATEGORIES_LABEL = 'More';

// Hover intent, the category buttons' own (CategoryBar's HOVER_OPEN_MS, HOVER_CLOSE_MS): resting a mouse on More opens
// its list, as resting on a category opens its flyout; leaving both closes it a moment later.
const HOVER_OPEN_MS = 120;
const HOVER_CLOSE_MS = 300;

export type FoldedCategory = {
  id: string;
  label: string;
  icon: ReactNode;
  // A group this category heads in More's list (it and the ones after it, until the next): a rule and the name.
  section?: string | undefined;
  // A count at the row's end (livesites's Saved).
  count?: number | undefined;
};

/** A quick tool folded off the strip: chosen, it does what its tile does. */
export type MoreTool = {
  id: string;
  label: string;
  icon: ReactNode;
  // Its key, drawn at the row's end (not on a touch screen) and told to a screen reader.
  shortcut?: string | undefined;
  // In use: More is lit for it.
  active: boolean;
  onChoose: () => void;
};

export function CategoryBarMore({
  folded,
  tools = [],
  active,
  register,
  onOpenMenu,
  onChoose,
  onKeyDown,
  labelled = false,
}: {
  folded: readonly FoldedCategory[];
  // The quick tools folded with them, ahead of them in the list.
  tools?: readonly MoreTool[];
  // Its name beside the glyph, as the bar's buttons have theirs.
  labelled?: boolean;
  // A folded category's flyout is open, hung under More.
  active: boolean;
  // The bar keeps More with its buttons: its flyouts anchor to it, and the arrow keys reach it.
  register: (el: HTMLButtonElement | null) => void;
  // The list opens: an open flyout closes first.
  onOpenMenu: () => void;
  // A category chosen from the list, by the keyboard (its flyout then focuses its first tile) or a press.
  onChoose: (id: string, keyboard: boolean) => void;
  // The bar's own arrow keys (Left, Right), beside More's Down.
  onKeyDown?: (e: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const show = (button: HTMLButtonElement) => {
    onOpenMenu();
    setAnchor(button);
    setOpen(true);
  };
  const lit = open || active || tools.some((t) => t.active);
  const timer = useRef<number | undefined>(undefined);
  const clearTimer = () => window.clearTimeout(timer.current);
  useEffect(() => clearTimer, []);
  const hoverIn = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse') return;
    clearTimer();
    const button = e.currentTarget;
    if (!open) timer.current = window.setTimeout(() => show(button), HOVER_OPEN_MS);
  };
  const hoverOut = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    clearTimer();
    timer.current = window.setTimeout(() => setOpen(false), HOVER_CLOSE_MS);
  };
  const stay = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') clearTimer();
  };
  return (
    <>
      <button
        ref={register}
        type="button"
        data-category-bar-button=""
        data-category-bar-more=""
        aria-label={MORE_CATEGORIES_LABEL}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          clearTimer();
          if (open) setOpen(false);
          else show(e.currentTarget);
        }}
        onPointerEnter={hoverIn}
        onPointerLeave={hoverOut}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            show(e.currentTarget);
            return;
          }
          onKeyDown?.(e);
        }}
        className={`relative flex h-9 shrink-0 cursor-pointer touch-target-y items-center rounded-lg transition ${
          labelled ? 'gap-1.5 pl-2 pr-2.5' : 'w-9 justify-center phone:w-11'
        } ${
          lit
            ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
        }`}
      >
        <EllipsisIcon size={18} />
        {labelled ? (
          <span className="whitespace-nowrap text-[13px] font-medium leading-none">
            {MORE_CATEGORIES_LABEL}
          </span>
        ) : null}
        {/* The open category's marker, as under a category's own button. */}
        <span
          aria-hidden
          className={`absolute inset-x-2.5 -bottom-0.5 h-0.5 rounded-full bg-brand-500 transition-opacity duration-micro ${active ? 'opacity-100' : 'opacity-0'}`}
        />
      </button>
      {open ? (
        <PortalMenu
          anchor={anchor}
          placement="below-start"
          onClose={() => setOpen(false)}
          landmark={MORE_CATEGORIES_LABEL}
        >
          <div onPointerEnter={stay} onPointerLeave={hoverOut}>
            <MenuHeader title={MORE_CATEGORIES_LABEL} />
            {tools.map((t) => (
              <MenuActionRow
                key={t.id}
                plain
                keyShortcuts={t.shortcut}
                aside={
                  t.shortcut ? (
                    <span aria-hidden className="pointer-coarse:hidden">
                      <Kbd small>{t.shortcut}</Kbd>
                    </span>
                  ) : undefined
                }
                icon={<RowIcon>{t.icon}</RowIcon>}
                label={t.label}
                onClick={() => {
                  clearTimer();
                  setOpen(false);
                  t.onChoose();
                }}
              />
            ))}
            {tools.length > 0 && folded.length > 0 ? <MenuGroupSeparator /> : null}
            {folded.map((c) => (
              <MoreRow key={c.id} section={c.section}>
                <MenuActionRow
                  plain
                  aside={c.count ? <CountBadge count={c.count} /> : undefined}
                  icon={<RowIcon>{c.icon}</RowIcon>}
                  label={c.label}
                  onClick={(e) => {
                    clearTimer();
                    setOpen(false);
                    onChoose(c.id, e.detail === 0);
                  }}
                />
              </MoreRow>
            ))}
          </div>
        </PortalMenu>
      ) : null}
    </>
  );
}

// A strip's glyph at a menu row's size.
function RowIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-4 w-4 items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full">
      {children}
    </span>
  );
}

// A row of More's list, headed by its group's rule and name when it starts one.
function MoreRow({ section, children }: { section: string | undefined; children: ReactNode }) {
  if (!section) return <>{children}</>;
  return (
    <>
      <MenuGroupSeparator />
      <div
        aria-hidden
        className="px-3 pb-1 pt-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400"
      >
        {section}
      </div>
      {children}
    </>
  );
}
