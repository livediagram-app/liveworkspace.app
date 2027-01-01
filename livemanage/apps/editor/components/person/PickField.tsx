'use client';

// A line that is typed, or picked from a list under it. Picking copies the words and keeps no link.
import { isComposingKey } from '@liveworkspace/ui';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { initialsOf, LINE_FIELD } from './bits';
import * as Icon from './icons';

const ROW = 'flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-[9px] text-left';

const intoView = (row: HTMLElement | null) => row?.scrollIntoView?.({ block: 'nearest' });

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
  value,
  found,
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
  value: string;
  /** What matches the words typed so far. */
  found: readonly T[];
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
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const typed = value.trim();
  const shown = open && found.length > 0;
  const rows = found.length + (typed ? 1 : 0);
  const choose = (i: number) => {
    const picked = found[i];
    if (picked) onPick(picked);
    setOpen(false);
  };
  const press = (e: KeyboardEvent) => {
    if (isComposingKey(e)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!shown) return setOpen(true);
      setAt((now) => (now + (e.key === 'ArrowDown' ? 1 : rows - 1)) % rows);
    } else if (shown && e.key === 'Enter') {
      e.preventDefault();
      choose(at);
    } else if (shown && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };
  const row = (i: number) => ({
    id: `${listId}-${i}`,
    role: 'option' as const,
    'aria-selected': i === at,
    onPointerEnter: () => setAt(i),
    onPointerDown: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClick: () => choose(i),
    // Arrowing past the edge brings the row with it; the pointer is already on its own.
    ref: i === at ? intoView : undefined,
    className: `${ROW} ${i === at ? 'bg-own-tint' : ''}`,
  });
  return (
    <div className="relative">
      <input
        id={id}
        value={value}
        autoFocus={autoFocus}
        autoComplete="off"
        maxLength={maxLength}
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown ? `${listId}-${at}` : undefined}
        placeholder={placeholder}
        onChange={(e) => {
          onType(e.target.value);
          setAt(0);
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={press}
        className={`${LINE_FIELD} ${tall ? '!h-12' : ''}`}
      />
      {shown ? (
        <div
          id={listId}
          role="listbox"
          aria-label={heading}
          className="absolute inset-x-0 top-full z-10 mt-2 flex max-h-80 flex-col gap-0.5 overflow-y-auto rounded-[14px] border border-edge bg-card p-1.5 shadow-[0_12px_32px_rgb(8_18_38/0.16)]"
        >
          <div aria-hidden className="px-3 pt-2 pb-1 text-[13px] font-semibold text-muted">
            {heading}
          </div>
          {found.map((option, i) => (
            <div key={option.key} {...row(i)}>
              {children(option)}
            </div>
          ))}
          {typed ? (
            <>
              <div className="mx-1.5 my-1 h-px shrink-0 bg-edge" />
              <div {...row(found.length)}>
                <span
                  aria-hidden
                  className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-inner text-body"
                >
                  <Icon.Plus />
                </span>
                <span className="truncate text-sm font-medium text-ink">{`Use “${typed}” as typed`}</span>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
