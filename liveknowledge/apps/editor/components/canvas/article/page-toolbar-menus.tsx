'use client';

// The page toolbar's menus and popovers (docs/specs/007-editor/article-pages.md "The page
// toolbar"): Style, Align, Insert, the frame the colours open in, the link field, and the toolbar's
// divider and button. Each menu opens under its button, keeps the writing's caret (buttons never take
// focus; the link field does and hands it back), and closes on a choice, Escape or an outside press.
import { isComposingKey } from '@liveworkspace/ui';
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { ChevronDownIcon, HoverCard, Tooltip } from '@liveknowledge/ui';
import { keyLabel } from '@liveworkspace/workbench/lib/key-label';
import {
  TOOLBAR_CONTROL_PRESSED,
  TOOLBAR_CONTROL_REST,
  TOOLBAR_DIVIDER,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';

/** One row of a toolbar menu: an item drawn as what it does. With `selected` it is one of a set (a style, a list), or,
 *  with `toggle`, a format of its own, on or off; without, a plain entry. */
export function MenuRow({
  selected,
  toggle = false,
  onPick,
  children,
  label,
}: {
  selected?: boolean;
  toggle?: boolean;
  onPick: () => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role={selected === undefined ? 'menuitem' : toggle ? 'menuitemcheckbox' : 'menuitemradio'}
      aria-checked={selected}
      aria-label={label}
      onClick={onPick}
      className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-200 dark:hover:bg-slate-800 ${
        selected ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : ''
      }`}
    >
      {children}
    </button>
  );
}

/** The link field: an address, Enter to set it, Remove to take it off. */
export function LinkField({
  initial,
  onApply,
  onRemove,
  onCancel,
}: {
  initial: string;
  onApply: (href: string) => void;
  onRemove: (() => void) | null;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  // A bare domain is an https address; mailto and http(s) are kept as typed. Any other kind of address (a telephone
  // number's, a file's, one that only means something inside a site) is no link an article keeps: said, never bent
  // into an https one that opens nothing.
  const unusable = (raw: string) => {
    const t = raw.trim();
    if (/^(https?:\/\/|mailto:)/i.test(t)) return false;
    return (
      /^[/#?]/.test(t) || (/^[a-z][a-z0-9+-]*:/i.test(t) && !/^[^:]+:\d{1,5}(?:[/?#]|$)/.test(t))
    );
  };
  const normalised = (raw: string) => {
    const t = raw.trim();
    if (!t) return '';
    if (/^(https?:\/\/|mailto:)/i.test(t)) return t;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return `mailto:${t}`;
    return `https://${t}`;
  };
  return (
    <form
      className="flex items-center gap-1.5 p-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (unusable(value)) {
          input.current?.setCustomValidity('Use a web address or an email address');
          input.current?.reportValidity();
          return;
        }
        const href = normalised(value);
        if (href) onApply(href);
        else onCancel();
      }}
    >
      <input
        ref={input}
        value={value}
        onChange={(e) => {
          e.target.setCustomValidity('');
          setValue(e.target.value);
        }}
        onKeyDown={(e) => {
          if (isComposingKey(e)) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }
        }}
        placeholder="Paste or type a link"
        aria-label="Link address"
        className="h-8 w-64 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/25 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
      />
      <button
        type="submit"
        className="h-8 rounded-md bg-brand-700 px-3 text-xs font-semibold text-white transition hover:bg-brand-800 dark:bg-brand-600"
      >
        Apply
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="h-8 rounded-md px-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Remove
        </button>
      ) : null}
    </form>
  );
}

// The toolbar's own controls: a divider between its groups, and a button with its tooltip (its name and
// keys, and why it is unavailable while disabled), pressed or opening a menu.
export function Divider() {
  return <span aria-hidden className={TOOLBAR_DIVIDER} />;
}

export function Button({
  label,
  description,
  keys,
  pressed,
  menu,
  expanded,
  disabled,
  popup = menu ? 'menu' : undefined,
  onPress,
  anchor,
  why,
  children,
}: {
  label: string;
  // One line under the name in its hover card.
  description?: string;
  disabled?: boolean;
  // Why it is unavailable, shown in its hover card while disabled.
  why?: string;
  // What its menu opens: a menu, or a small dialog (the colours).
  popup?: 'menu' | 'dialog';
  keys?: string;
  pressed?: boolean;
  // Opens a menu (a small chevron says so), open while `expanded`.
  menu?: boolean;
  expanded?: boolean;
  onPress: () => void;
  // The name a popover finds this button by, to hang under it.
  anchor?: string;
  children: ReactNode;
}) {
  const name = keys ? `${label} (${keyLabel(keys)})` : label;
  // One line, its key after it (docs/specs/030-knowledgebase/page-surface.md "The formatting bar"); why it is
  // unavailable takes the line's place while it is.
  const line = disabled && why ? why : description;
  const hint = (child: ReactElement) =>
    line ? (
      <HoverCard
        title={name}
        line={
          keys && line === description ? `${line.replace(/\.$/, '')} (${keyLabel(keys)})` : line
        }
        description={line}
      >
        {child}
      </HoverCard>
    ) : (
      <Tooltip label={name}>{child}</Tooltip>
    );
  return hint(
    <button
      data-anchor={anchor}
      type="button"
      aria-label={name}
      aria-pressed={menu ? undefined : pressed}
      aria-haspopup={popup}
      aria-expanded={popup ? (expanded ?? false) : undefined}
      disabled={disabled}
      onClick={onPress}
      className={`relative flex h-9 shrink-0 cursor-pointer touch-target-packed items-center justify-center gap-1 rounded-md transition focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-35 ${
        menu ? 'px-2' : 'w-9'
      } ${pressed || expanded ? TOOLBAR_CONTROL_PRESSED : TOOLBAR_CONTROL_REST}`}
    >
      {children}
      {menu ? <ChevronDownIcon className="shrink-0" /> : null}
    </button>,
  );
}
