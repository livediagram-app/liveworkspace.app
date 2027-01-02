'use client';

import { isComposingKey } from '@liveworkspace/ui';
import { RECORD_LIMITS, themeCounts } from '@livemanage/people';
import { useId, useState } from 'react';
import { LINE_FIELD, tintClass } from './bits';
import { usePersonPage } from './context';
import * as Icon from './icons';

export function ThemeField({
  themes,
  onChange,
}: {
  themes: readonly string[];
  onChange: (themes: string[]) => void;
}) {
  const { person } = usePersonPage();
  const [typed, setTyped] = useState('');
  const id = useId();
  const used = themeCounts(person.records.map((r) => r.record)).map((t) => t.theme);
  const add = () => {
    const theme = typed.trim();
    setTyped('');
    if (theme && !themes.some((t) => t.toLowerCase() === theme.toLowerCase()))
      onChange([...themes, theme]);
  };
  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        Themes
      </label>
      {themes.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {themes.map((theme) => (
            <li
              key={theme}
              className={`flex h-8 max-w-full items-center gap-1.5 rounded-full pr-1 pl-3 text-[13px] font-semibold ${tintClass('slate')}`}
            >
              <span className="truncate text-optical-line">{theme}</span>
              <button
                type="button"
                aria-label={`Remove ${theme}`}
                onClick={() => onChange(themes.filter((t) => t !== theme))}
                className="relative flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full touch-target hover:bg-black/10 dark:hover:bg-white/15"
              >
                <Icon.Close size={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {themes.length < RECORD_LIMITS.themes ? (
        <input
          id={id}
          list={`${id}-used`}
          value={typed}
          maxLength={RECORD_LIMITS.theme}
          placeholder="Workload, growth, the migration…"
          onChange={(e) => setTyped(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (isComposingKey(e.nativeEvent)) return;
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add();
            }
          }}
          className={LINE_FIELD}
        />
      ) : null}
      <datalist id={`${id}-used`}>
        {used
          .filter((t) => !themes.includes(t))
          .map((t) => (
            <option key={t} value={t} />
          ))}
      </datalist>
    </div>
  );
}
