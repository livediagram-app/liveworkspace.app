'use client';
// A text's Style (site-editor.md "Right panel"): the site's text styles, each drawn in its own face, weight and case
// at a size scaled to the panel, so the choice is seen, not read. A field-sized button shows the one in use; it opens
// the list in a popover (a sheet on a phone), arrow keys moving through it, Enter or a press choosing.
import { useState, type CSSProperties } from 'react';
import { PopoverOrSheet } from '@liveworkspace/workbench/components/primitives/PopoverOrSheet';
import { ChevronIcon } from '@liveworkspace/workbench/components/primitives/ChevronIcon';
import {
  TEXT_STYLE_OPTIONS,
  textStyleSpec,
  themeVariables,
  type SiteTheme,
  type TextStyleId,
} from '@livesites/design/site';
import { InsideLabel } from './fields';

/** A style's sample look: its face, weight, tracking and case, its size scaled into 11 to 22px. */
export function styleSample(theme: SiteTheme, id: TextStyleId): CSSProperties {
  const s = textStyleSpec(theme, id);
  const vars = themeVariables(theme);
  return {
    fontFamily: s.heading ? vars['--ls-heading-font'] : vars['--ls-body-font'],
    fontWeight: s.weight,
    letterSpacing: `${s.tracking}em`,
    textTransform: s.upper ? 'uppercase' : undefined,
    fontSize: `${Math.round(Math.min(22, Math.max(11, 9 + s.desktop * 0.22)))}px`,
    lineHeight: 1.2,
  };
}

export function TextStylePicker({
  theme,
  value,
  onChange,
  id,
  inside,
}: {
  theme: SiteTheme;
  value: TextStyleId;
  onChange: (v: TextStyleId) => void;
  id?: string;
  /** Its label inside it, before the style in use (fields.tsx InsideLabel). */
  inside?: string;
}) {
  const [open, setOpen] = useState(false);
  // The button the list hangs from, held as state so the popover reads it during render.
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const current = TEXT_STYLE_OPTIONS.find((o) => o.id === value) ?? TEXT_STYLE_OPTIONS[0]!;
  const choose = (next: TextStyleId) => {
    setOpen(false);
    anchor?.focus();
    if (next !== value) onChange(next);
  };
  return (
    <>
      <button
        ref={setAnchor}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={inside ? `${inside}: ${current.label}` : undefined}
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-10 w-full cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-left text-slate-900 outline-none transition-colors duration-micro hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600"
      >
        {inside ? <InsideLabel>{inside}</InsideLabel> : null}
        <span
          className="min-w-0 flex-1 truncate"
          style={{ ...styleSample(theme, current.id), fontSize: undefined }}
        >
          {current.label}
        </span>
        <span className="text-slate-400 dark:text-slate-400">
          <ChevronIcon open={open} />
        </span>
      </button>
      {open && anchor ? (
        <PopoverOrSheet
          anchor={anchor}
          name="Text Style"
          width={268}
          align="start"
          onClose={() => setOpen(false)}
        >
          {() => <StyleList theme={theme} value={value} onChoose={choose} />}
        </PopoverOrSheet>
      ) : null}
    </>
  );
}

function StyleList({
  theme,
  value,
  onChoose,
}: {
  theme: SiteTheme;
  value: TextStyleId;
  onChoose: (v: TextStyleId) => void;
}) {
  const [active, setActive] = useState(() =>
    Math.max(
      0,
      TEXT_STYLE_OPTIONS.findIndex((o) => o.id === value),
    ),
  );
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const last = TEXT_STYLE_OPTIONS.length - 1;
    const next =
      e.key === 'ArrowDown'
        ? Math.min(last, active + 1)
        : e.key === 'ArrowUp'
          ? Math.max(0, active - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (next !== null) {
      e.preventDefault();
      setActive(next);
      e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')[next]?.scrollIntoView({
        block: 'nearest',
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onChoose(TEXT_STYLE_OPTIONS[active]!.id);
    }
  };
  return (
    <div
      role="listbox"
      aria-label="Text Style"
      tabIndex={0}
      aria-activedescendant={`ls-style-${TEXT_STYLE_OPTIONS[active]!.id}`}
      onKeyDown={onKeyDown}
      // Focus lands on the list as it opens, so the arrow keys work at once.
      ref={(el) => el?.focus({ preventScroll: true })}
      className="max-h-[22rem] overflow-y-auto p-1 outline-none"
    >
      {TEXT_STYLE_OPTIONS.map((o, i) => {
        const on = o.id === value;
        return (
          <div
            key={o.id}
            id={`ls-style-${o.id}`}
            role="option"
            aria-selected={on}
            onClick={() => onChoose(o.id)}
            onPointerEnter={() => setActive(i)}
            className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 ${
              i === active ? 'bg-slate-100 dark:bg-slate-800' : ''
            } ${on ? 'text-brand-700 dark:text-brand-200' : 'text-slate-800 dark:text-slate-100'}`}
          >
            <span className="min-w-0 flex-1 truncate" style={styleSample(theme, o.id)}>
              {o.label}
            </span>
            {on ? (
              <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" aria-hidden>
                <path
                  d="M3.5 8.5l3 3 6-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
