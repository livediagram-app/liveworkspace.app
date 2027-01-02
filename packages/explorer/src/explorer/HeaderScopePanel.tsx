'use client';

// The Which Apps panel (one-explorer.md "Which Apps, by category"): loaded the first time the picker opens
// (HeaderScope.tsx). From `sm` the categories are a rail with the one looked at beside it; on a phone, the bottom sheet,
// they are tabs. Looking at a category never chooses it: only its checkbox does.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { App } from '@liveworkspace/index-client';
import { appsByCategory, type AppCategory, type AppSite } from '@liveworkspace/sites';
import { ResponsivePopover, useMediaQuery } from '@liveworkspace/ui';
import { RailList, TabbedLists } from '@liveworkspace/ui/rail-list';
import { useExplorer } from './context';
import { LOGO_BOX } from '../ui/classes';
import { appOf, openingCategory, tickedIn, toggleApp, toggleCategory } from './scope-choice';

const ALL_APPS = 'All Apps';
// ResponsivePopover's own line between a popover and a sheet, told from the phone's side so that no answer is a popover.
const PHONE = '(max-width: 639.98px)';

const ROW =
  'flex w-full cursor-pointer items-center rounded-lg text-[13px] text-slate-800 transition-colors duration-micro dark:text-slate-200';
const HOVER =
  'hover:bg-slate-100 active:bg-slate-200/70 dark:hover:bg-slate-700/50 dark:active:bg-slate-700';
const RING =
  'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500';
const TITLE = 'm-0 text-[13px] font-semibold text-slate-900 dark:text-slate-100';
const RULE = 'h-px shrink-0 bg-slate-200 dark:bg-slate-700';

export function HeaderScopePanel({
  open,
  onClose,
  anchor,
  chosen,
  sites,
  onChoose,
}: {
  open: boolean;
  onClose: () => void;
  anchor: HTMLElement | null;
  // The apps ticked; none for All Apps.
  chosen: readonly App[];
  sites: readonly AppSite[];
  // The apps to tick instead; none for All Apps.
  onChoose: (next: readonly App[]) => void;
}) {
  const { app, inApp, renderAppLogo } = useExplorer();
  const titleId = useId();
  const idBase = useId();
  const phone = useMediaQuery(PHONE);
  const groups = appsByCategory(sites);
  const [shown, setShown] = useState(() => openingCategory(sites, chosen, inApp ? app : null));
  const list = (group: AppCategory<AppSite>) =>
    group.apps.map((site) => (
      <CheckRow
        key={site.id}
        checked={chosen.includes(appOf(site))}
        onChange={() => onChoose(toggleApp(chosen, appOf(site)))}
        logo={renderAppLogo?.(appOf(site))}
        name={site.name}
        line={site.makes}
      />
    ));
  const all = (
    <CheckRow
      checked={chosen.length === 0}
      onChange={() => onChoose([])}
      logo={renderAppLogo?.('all')}
      name={ALL_APPS}
      line="Every app’s files"
    />
  );
  return (
    <ResponsivePopover
      open={open}
      onClose={onClose}
      anchor={anchor}
      titleId={titleId}
      width={546}
      bare
    >
      {phone ? (
        <div className="px-3 pt-1 pb-4">
          <p id={titleId} className={`${TITLE} px-2 pb-1 text-[15px]`}>
            Which Apps
          </p>
          <TabbedLists
            groups={groups}
            shown={shown}
            onShow={setShown}
            label="Categories"
            idBase={idBase}
            head={
              <>
                {all}
                <div className={`${RULE} my-2`} />
              </>
            }
            barClassName="mb-1"
            list={(group) => (
              <>
                <CheckRow
                  {...tickOf(group, chosen)}
                  onChange={() => onChoose(toggleCategory(chosen, group))}
                  name={`All of ${group.name}`}
                />
                {list(group)}
              </>
            )}
          />
        </div>
      ) : (
        <RailList
          groups={groups}
          shown={shown}
          onShow={setShown}
          railLabel="Categories"
          className="min-h-[258px] dark:bg-slate-800 grid-cols-[11.75rem_minmax(0,1fr)]"
          railClassName="flex flex-col gap-0.5 border-r border-slate-200 p-2 dark:border-slate-700"
          listClassName="p-2"
          head={
            <>
              <p id={titleId} className={`${TITLE} px-2 pt-1.5 pb-1`}>
                Which Apps
              </p>
              {all}
              <div className={`${RULE} mx-2 my-1`} />
            </>
          }
          row={(group, on) => (
            <CategoryRow
              group={group}
              on={on}
              {...tickOf(group, chosen)}
              ticked={tickedIn(group.apps, chosen)}
              onChange={() => onChoose(toggleCategory(chosen, group))}
            />
          )}
          list={list}
        />
      )}
    </ResponsivePopover>
  );
}

const tickOf = (group: AppCategory<AppSite>, chosen: readonly App[]) => {
  const ticked = tickedIn(group.apps, chosen);
  return { checked: ticked === group.apps.length, part: ticked > 0 && ticked < group.apps.length };
};

// Drawn here rather than by the browser, whose own box is a muddy grey on a dark panel; forced colours keep the browser's.
const BOX =
  'size-4 cursor-pointer appearance-none rounded-[5px] border border-slate-400 bg-white outline-none transition-colors duration-micro checked:border-brand-600 checked:bg-brand-600 indeterminate:border-brand-600 indeterminate:bg-brand-600 forced-colors:appearance-auto dark:border-slate-500 dark:bg-slate-900/60 dark:checked:border-brand-500 dark:checked:bg-brand-600 dark:indeterminate:border-brand-500 dark:indeterminate:bg-brand-600';

function Checkbox({
  checked,
  part = false,
  onChange,
  ...names
}: {
  checked: boolean;
  // Some of what it stands for is ticked: a dash.
  part?: boolean;
  onChange: () => void;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // `indeterminate` is a property alone, with no attribute to render.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = part;
  });
  return (
    <span className="relative flex size-4 shrink-0">
      <input
        ref={ref}
        type="checkbox"
        data-arrow="box"
        checked={checked}
        onChange={onChange}
        {...names}
        className={BOX}
      />
      {checked || part ? (
        <svg
          viewBox="0 0 16 16"
          aria-hidden
          fill="none"
          className="pointer-events-none absolute inset-0 stroke-white forced-colors:hidden"
        >
          <path
            d={part ? 'M4.5 8h7' : 'm4.2 8.4 2.6 2.6 5-5.6'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
    </span>
  );
}

// A category in the rail: its checkbox, which chooses, then its name, count and chevron, which only show its apps.
function CategoryRow({
  group,
  on,
  checked,
  part,
  ticked,
  onChange,
}: {
  group: AppCategory<AppSite>;
  on: boolean;
  checked: boolean;
  part: boolean;
  ticked: number;
  onChange: () => void;
}) {
  return (
    <div
      className={`${ROW} h-[42px] pointer-coarse:h-11 ${on ? 'bg-slate-100 dark:bg-slate-700' : HOVER}`}
    >
      <label
        className={`flex h-full shrink-0 cursor-pointer items-center rounded-lg pr-2.5 pl-2 pointer-coarse:relative pointer-coarse:z-1 pointer-coarse:-mr-2.5 pointer-coarse:pr-5 has-focus-visible:ring-2 has-focus-visible:ring-brand-500 has-focus-visible:ring-inset`}
      >
        <Checkbox
          checked={checked}
          part={part}
          onChange={onChange}
          aria-label={`All of ${group.name}`}
        />
      </label>
      <button
        type="button"
        data-arrow="name"
        aria-current={on ? 'true' : undefined}
        className={`flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-lg pr-2 text-left ${RING}`}
      >
        <span className="flex-1 truncate font-semibold">{group.name}</span>{' '}
        <span className="shrink-0 text-xs text-slate-500 tabular-nums dark:text-slate-400">
          {ticked} of {group.apps.length}
        </span>
        <svg viewBox="0 0 12 12" aria-hidden className="size-3 shrink-0 text-slate-400" fill="none">
          <path d="m4.5 3 3 3-3 3" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

function CheckRow({
  checked,
  part,
  onChange,
  logo,
  name,
  line,
}: {
  checked: boolean;
  part?: boolean;
  onChange: () => void;
  logo?: ReactNode;
  name: string;
  line?: string;
}) {
  const id = useId();
  return (
    <label
      data-arrow-row=""
      className={`${ROW} ${HOVER} gap-2.5 px-2 has-focus-visible:ring-2 has-focus-visible:ring-brand-500 has-focus-visible:ring-inset ${
        line ? 'h-[50px] max-sm:h-[55px]' : 'h-11'
      }`}
    >
      <Checkbox
        checked={checked}
        part={part}
        onChange={onChange}
        aria-labelledby={`${id}-name`}
        aria-describedby={line ? `${id}-line` : undefined}
      />
      {logo ? (
        <span
          className={`flex size-6 shrink-0 items-center justify-center max-sm:size-7 ${LOGO_BOX}`}
          aria-hidden
        >
          {logo}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span id={`${id}-name`} className="truncate leading-tight font-semibold">
          {name}
        </span>
        {line ? (
          <span
            id={`${id}-line`}
            className="truncate text-xs leading-tight text-slate-500 dark:text-slate-400"
          >
            {line}
          </span>
        ) : null}
      </span>
    </label>
  );
}
