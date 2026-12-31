'use client';

// The name of someone new: typed, or picked from the account's teams.
import { isComposingKey } from '@liveworkspace/ui';
import { useId, useState, type KeyboardEvent } from 'react';
import { initialsOf, LINE_FIELD } from '../person/bits';
import * as Icon from '../person/icons';
import { matching, type Teammate } from './usePeople';

const ROW = 'flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-[9px] text-left';

export function NameField({
  id,
  value,
  people,
  onType,
  onPick,
}: {
  id: string;
  value: string;
  people: readonly Teammate[];
  onType: (name: string) => void;
  onPick: (who: Teammate) => void;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const typed = value.trim();
  const found = matching(people, typed);
  const shown = open && found.length > 0;
  const rows = found.length + (typed ? 1 : 0);
  const choose = (i: number) => {
    const who = found[i];
    if (who) onPick(who);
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
    className: `${ROW} ${i === at ? 'bg-own-tint' : ''}`,
  });
  return (
    <div className="relative">
      <input
        id={id}
        value={value}
        autoFocus
        autoComplete="off"
        maxLength={120}
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown ? `${listId}-${at}` : undefined}
        placeholder={people.length ? 'Type a name, or pick from your teams' : 'Type a name'}
        onChange={(e) => {
          onType(e.target.value);
          setAt(0);
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={press}
        className={`${LINE_FIELD} !h-12`}
      />
      {shown ? (
        <div
          id={listId}
          role="listbox"
          aria-label="From Your Teams"
          className="absolute inset-x-0 top-full z-10 mt-2 flex max-h-80 flex-col gap-0.5 overflow-y-auto rounded-[14px] border border-edge bg-card p-1.5 shadow-[0_12px_32px_rgb(8_18_38/0.16)]"
        >
          <div aria-hidden className="px-3 pt-2 pb-1 text-[13px] font-semibold text-muted">
            From Your Teams
          </div>
          {found.map((who, i) => (
            <div key={who.key} {...row(i)}>
              <span
                aria-hidden
                className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-[13px] leading-none font-bold text-white"
              >
                <span className="text-optical-centre">{initialsOf(who.name)}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{who.name}</span>
                <span className="block truncate text-[13px] text-body">
                  {[who.team, who.email].filter(Boolean).join(', ')}
                </span>
              </span>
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
