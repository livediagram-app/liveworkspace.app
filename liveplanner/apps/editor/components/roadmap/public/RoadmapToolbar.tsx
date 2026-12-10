'use client';

// The roadmap's toolbar (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): Search, Sort, the filters
// (each card type when there are several, and Ideas You Voted For) and Board or List. Each change goes into the
// address through `onChange`, so a link shares what the visitor sees.
import { Fragment, useId } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import type { RoadmapSort, RoadmapViewMode, RoadmapViewState } from './roadmap-view-state';
import { Glyph, SURFACE } from './roadmap-ui';

const PILL =
  'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--form-accent)]';
const PILL_ON = 'border-transparent bg-[var(--form-accent)] text-[var(--form-on-accent)] shadow-sm';
const PILL_OFF =
  'border-slate-200 bg-white text-slate-700 hover:border-[color-mix(in_srgb,var(--form-accent)_55%,transparent)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';

function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: React.ReactNode; hideLabel?: boolean }[];
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
    >
      {options.map((o) => {
        const button = (
          <button
            type="button"
            aria-pressed={o.value === value}
            aria-label={o.hideLabel ? o.label : undefined}
            onClick={() => onChange(o.value)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--form-accent)] ${
              o.value === value
                ? 'bg-[color-mix(in_srgb,var(--form-accent)_15%,transparent)] text-slate-900 dark:bg-[color-mix(in_srgb,var(--form-accent)_28%,transparent)] dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {o.icon}
            {o.hideLabel ? null : o.label}
          </button>
        );
        // An icon alone is named by its tooltip.
        return (
          <Fragment key={o.value}>
            {o.hideLabel ? <Tooltip label={o.label}>{button}</Tooltip> : button}
          </Fragment>
        );
      })}
    </div>
  );
}

export function RoadmapToolbar({
  state,
  view,
  voting,
  types,
  onChange,
}: {
  state: RoadmapViewState;
  // The view showing now (the address's, else the screen's default).
  view: RoadmapViewMode;
  voting: boolean;
  types: readonly string[];
  onChange: (next: Partial<RoadmapViewState>) => void;
}) {
  const searchId = useId();
  const filters = types.length > 1 || voting;
  const pills = (
    <>
      {types.length > 1 ? (
        <>
          <button
            type="button"
            aria-pressed={state.type === null}
            onClick={() => onChange({ type: null })}
            className={`${PILL} ${state.type === null ? PILL_ON : PILL_OFF}`}
          >
            All Types
          </button>
          {types.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={state.type === t}
              onClick={() => onChange({ type: state.type === t ? null : t })}
              className={`${PILL} ${state.type === t ? PILL_ON : PILL_OFF}`}
            >
              {t}
            </button>
          ))}
        </>
      ) : null}
      {voting ? (
        <button
          type="button"
          aria-pressed={state.voted}
          onClick={() => onChange({ voted: !state.voted })}
          className={`${PILL} ${state.voted ? PILL_ON : PILL_OFF}`}
        >
          {state.voted ? <Glyph.check /> : <Glyph.up />}
          Voted
        </button>
      ) : null}
    </>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className={`relative flex h-10 min-w-[12rem] flex-1 items-center rounded-lg sm:max-w-xs ${SURFACE} focus-within:ring-2 focus-within:ring-[var(--form-accent)]`}
      >
        <label htmlFor={searchId} className="sr-only">
          Search ideas
        </label>
        <span aria-hidden className="pointer-events-none absolute left-3 text-slate-400">
          <Glyph.search />
        </span>
        <input
          id={searchId}
          type="search"
          value={state.q}
          onChange={(e) => onChange({ q: e.target.value.slice(0, 100) })}
          placeholder="Search ideas"
          className="h-full w-full rounded-lg bg-transparent pl-9 pr-9 text-[14px] text-slate-900 outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden dark:text-slate-100"
        />
        {state.q ? (
          <button
            type="button"
            onClick={() => onChange({ q: '' })}
            aria-label="Clear search"
            className="absolute right-2 inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Glyph.clear />
          </button>
        ) : null}
      </div>
      {filters ? (
        <div
          role="group"
          aria-label="Filter"
          className="order-last flex w-full gap-2 overflow-x-auto py-0.5 md:order-none md:w-auto"
        >
          {pills}
        </div>
      ) : null}
      <div className="ml-auto flex items-center gap-2">
        {voting ? (
          <Segments<RoadmapSort>
            label="Sort"
            value={state.sort}
            onChange={(sort) => onChange({ sort })}
            options={[
              { value: 'board', label: 'Board Order' },
              { value: 'votes', label: 'Most Votes' },
            ]}
          />
        ) : null}
        <Segments<RoadmapViewMode>
          label="View"
          value={view}
          onChange={(v) => onChange({ view: v })}
          options={[
            { value: 'board', label: 'Board', icon: <Glyph.board />, hideLabel: true },
            { value: 'list', label: 'List', icon: <Glyph.list />, hideLabel: true },
          ]}
        />
      </div>
    </div>
  );
}
