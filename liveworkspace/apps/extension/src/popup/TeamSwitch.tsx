// What the popup and new tab show, beside the wordmark: My Space first, then each team, then Everything. A menu of
// our own rather than a native select, so it reads the same in light and dark and marks each space.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { colourOf, initialsOf } from '../ui/Avatar';
import { CheckIcon, ChevronDownIcon, LayersIcon, UserIcon } from '../ui/icons';
import { MY_SPACE, type Scope } from '../shared/scope';

type Props = {
  team: Scope;
  teams: { id: string; name: string }[];
  onTeam: (team: Scope) => void;
};

type Choice = { value: Scope; label: string; mark: ReactNode };

const MARK = 'flex size-5 shrink-0 items-center justify-center rounded-md';
const PLAIN = `${MARK} bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200`;

export function TeamSwitch({ team, teams, onTeam }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const everything: Choice = {
    value: null,
    label: 'Everything',
    mark: (
      <span className={PLAIN}>
        <LayersIcon size={12} />
      </span>
    ),
  };
  const choices: Choice[] = [
    {
      value: MY_SPACE,
      label: 'My Space',
      mark: (
        <span className={PLAIN}>
          <UserIcon size={12} />
        </span>
      ),
    },
    ...teams.map((t) => ({
      value: t.id,
      label: t.name,
      mark: (
        <span
          className={`${MARK} text-[9px] font-bold text-white`}
          style={{ background: colourOf(t.name) }}
        >
          {initialsOf(t.name)}
        </span>
      ),
    })),
    everything,
  ];
  const current = choices.find((c) => c.value === team) ?? everything;

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const show = () => {
    setActive(Math.max(0, choices.indexOf(current)));
    setOpen(true);
  };
  const choose = (choice: Choice) => {
    setOpen(false);
    onTeam(choice.value);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') return setOpen(false);
    if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, choices.length - 1));
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(choices.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') choose(choices[active] ?? everything);
    else if (e.key === 'Escape') setOpen(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Showing ${current.label}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            show();
          }
        }}
        className="inline-flex h-8 max-w-[220px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white pr-2 pl-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800"
      >
        {current.mark}
        <span className="truncate">{current.label}</span>
        <ChevronDownIcon size={12} className="shrink-0 text-slate-500 dark:text-slate-400" />
      </button>
      {open && (
        <ul
          ref={list}
          role="listbox"
          tabIndex={-1}
          aria-label="Show"
          aria-activedescendant={`scope-${active}`}
          onKeyDown={onKey}
          className="absolute top-full left-0 z-30 mt-1.5 animate-rise max-h-[320px] w-[240px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-[0_16px_40px_-12px_rgba(15,23,42,0.35)] outline-none dark:border-slate-700 dark:bg-slate-900"
        >
          {choices.map((choice, i) => [
            choice === everything && (
              <li
                key="rule"
                role="separator"
                className="mx-2 my-1 border-t border-slate-100 dark:border-slate-800"
              />
            ),
            <li
              key={choice.value ?? 'everything'}
              id={`scope-${i}`}
              role="option"
              aria-selected={choice.value === current.value}
              onClick={() => choose(choice)}
              onMouseMove={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-slate-800 dark:text-slate-100 ${
                i === active ? 'bg-slate-100 dark:bg-slate-800' : ''
              }`}
            >
              {choice.mark}
              <span className="min-w-0 flex-1 truncate font-medium">{choice.label}</span>
              {choice.value === current.value && (
                <CheckIcon size={14} className="shrink-0 text-slate-700 dark:text-slate-200" />
              )}
            </li>,
          ])}
        </ul>
      )}
    </div>
  );
}
