'use client';

// A line that is typed, or picked from a list beside it (livemanage/docs/specs/006-person/journeys.md "Suggestions"). Picking copies
// the words and keeps no link.
import { isComposingKey } from '@liveworkspace/ui';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { plural } from '@/lib/person/dates';
import { initialsOf, LINE_FIELD } from './bits';
import type { Told } from './field-errors';
import * as Icon from './icons';
import { useListPlace } from './list-place';

/** Rows at once, with "as typed" one of them. */
const MOST = 8;
const ROW =
  'flex min-h-11 w-full shrink-0 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-[5px] text-left active:bg-own-tint';

/** Arrowing past the list's edge brings the row with it. Only the list scrolls, never the page behind. */
const intoView = (row: HTMLElement | null) => {
  const list = row?.closest('[role="listbox"]');
  if (!row || !list) return;
  const at = row.getBoundingClientRect();
  const box = list.getBoundingClientRect();
  if (at.top < box.top) list.scrollTop -= box.top - at.top + 6;
  else if (at.bottom > box.bottom) list.scrollTop += at.bottom - box.bottom + 6;
};

export const InitialsDisc = ({ name }: { name: string }) => (
  <span
    aria-hidden
    className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-[13px] leading-none font-bold text-white"
  >
    <span className="text-optical-centre">{initialsOf(name)}</span>
  </span>
);

export function PickField<T extends { key: string }>({
  id,
  told,
  value,
  found,
  offers,
  heading,
  placeholder,
  maxLength,
  autoFocus = false,
  tall = true,
  onType,
  onPick,
  children,
}: {
  id: string;
  /** What is wrong with it, for a field that has to be filled. */
  told?: Told;
  value: string;
  /** What matches the words typed so far, best first. */
  found: readonly T[];
  /** Whether there was anything to match. Without it the field is plain typing, and says nothing of a list. */
  offers: boolean;
  heading: string;
  placeholder: string;
  maxLength: number;
  autoFocus?: boolean;
  /** New Person's fields stand 4px taller than a dialog's. */
  tall?: boolean;
  onType: (words: string) => void;
  onPick: (picked: T) => void;
  /** One row's contents. */
  children: (option: T) => ReactNode;
}) {
  const listId = useId();
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // The focus it takes as the page opens, or as the window is returned to, asked for no list.
  const unasked = useRef(autoFocus);
  useEffect(() => {
    unasked.current = false;
  }, []);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const typed = value.trim();
  const offered = found.slice(0, typed ? MOST - 1 : MOST);
  const shown = open && offered.length > 0;
  const rows = offered.length + (typed ? 1 : 0);
  const on = at < rows ? at : -1;
  useListPlace(shown, `${offered.length}${typed ? ' and as typed' : ''}`, field, list);
  const show = () => {
    if (open) return;
    setAt(-1);
    setOpen(true);
  };
  const choose = (i: number) => {
    const picked = offered[i];
    if (picked) onPick(picked);
    setOpen(false);
  };
  // A press anywhere else, such as to scroll the page, puts the list away.
  useEffect(() => {
    if (!shown) return;
    const press = ({ target }: Event) => {
      if (
        target instanceof Node &&
        !field.current?.contains(target) &&
        !list.current?.contains(target)
      )
        setOpen(false);
    };
    document.addEventListener('pointerdown', press, true);
    return () => document.removeEventListener('pointerdown', press, true);
  }, [shown]);
  const press = (e: KeyboardEvent) => {
    if (isComposingKey(e)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const down = e.key === 'ArrowDown';
      if (rows === 0 || offered.length === 0) return;
      e.preventDefault();
      setOpen(true);
      const from = shown ? on : -1;
      setAt(down ? (from + 1) % rows : (from > 0 ? from : rows) - 1);
    } else if (shown && e.key === 'Enter') {
      if (on < 0) return setOpen(false);
      e.preventDefault();
      choose(on);
    } else if (shown && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };
  // The field keeps the focus, and so the keyboard, while the list is used. On `mousedown` alone: preventing `pointerdown`
  // too loses a tap's click in WebKit, and so the pick.
  const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();
  const row = (i: number) => ({
    id: `${listId}-${i}`,
    role: 'option' as const,
    'aria-selected': i === on,
    // A finger on a row may be scrolling the list.
    onPointerMove: (e: PointerEvent) => {
      if (e.pointerType !== 'touch' && i !== on) setAt(i);
    },
    onClick: () => choose(i),
    ref: i === on ? intoView : undefined,
    className: `${ROW} ${i === on ? 'bg-own-tint' : ''}`,
  });
  return (
    <div>
      <input
        ref={field}
        id={id}
        // "search" in its name keeps Safari's own contact suggestions off it, which `autocomplete` alone doesn't.
        name={`search-${id}`}
        value={value}
        autoFocus={autoFocus}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        spellCheck={false}
        data-1p-ignore=""
        data-lpignore="true"
        maxLength={maxLength}
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && on >= 0 ? `${listId}-${on}` : undefined}
        {...told}
        placeholder={placeholder}
        onChange={(e) => {
          onType(e.target.value);
          // The best match is ready for Enter once there are words to match.
          setAt(e.target.value.trim() ? 0 : -1);
          setOpen(true);
        }}
        onFocus={() => {
          if (unasked.current) unasked.current = false;
          // The list would cover the line that says what is wrong.
          else if (!told?.['aria-invalid']) show();
        }}
        onClick={show}
        onBlur={(e) => {
          unasked.current = document.activeElement === e.currentTarget;
          setOpen(false);
        }}
        onKeyDown={press}
        className={`${LINE_FIELD} ${tall ? '!h-12' : ''}`}
      />
      <p role="status" className="sr-only">
        {!open || !offers
          ? ''
          : shown
            ? plural(found.length, 'suggestion')
            : typed
              ? 'No suggestions'
              : ''}
      </p>
      {shown ? (
        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label={heading}
          onMouseDown={keepFocus}
          className="fixed inset-auto z-10 m-0 flex flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-[14px] border border-edge bg-card p-1.5 text-ink shadow-[0_12px_32px_rgb(8_18_38/0.16)] dark:shadow-[0_12px_32px_rgb(0_0_0/0.5)]"
        >
          <div
            aria-hidden
            className="shrink-0 px-3 pt-1.5 pb-1 text-[13px] font-semibold text-muted landscape-phone:hidden"
          >
            {heading}
          </div>
          {offered.map((option, i) => (
            <div key={option.key} {...row(i)}>
              {children(option)}
            </div>
          ))}
          {typed ? (
            <>
              <div aria-hidden className="mx-1.5 my-1 h-px shrink-0 bg-edge" />
              <div {...row(offered.length)}>
                <span
                  aria-hidden
                  className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-inner text-body"
                >
                  <Icon.Plus />
                </span>
                <span className="min-w-0 truncate text-sm font-medium text-ink">{`Use “${typed}” as typed`}</span>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
