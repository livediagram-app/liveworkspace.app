'use client';

// The page tree's Pages heading with its label filter (docs/specs/030-knowledgebase/page-surface.md "The label
// filter"): Filter by Label at its right where the knowledgebase has labels (under the sidebar's view switch the heading's
// text gives way to the quick filters, sidebar-views.md "Pages", and with neither the row is not drawn), a bar under it while a filter is on
// (Labelled, each label a pill with a remove button, then Clear), and the line for a filter no page matches. The
// tree itself draws the pages kept (visiblePageRows). The phone's Pages sheet takes the button and the bar apart
// (Work Tracker 2020): the button inside its Search field (`LabelFilterButton` `inField`), the bar under its head.
import { useContext, useState, type ReactNode } from 'react';
import { HoverCard, Tooltip } from '@liveknowledge/ui';
import { EditorChromeContext, useEditorChrome } from '@/app/document/[id]/EditorContext';
import { labelFilterStore } from '@/lib/page-labels/label-selection-store';
import { track } from '@/lib/telemetry';
import { LabelChecklist } from './LabelChecklist';
import { LABEL_PILL, LabelDot } from './LabelPill';
import { LabelIcon, LabelRemoveIcon } from './page-labels-icons';
import { useLabelCounts, useLabelsByUse } from './page-labels-state';
import { useChosenLabels } from './useLabelFilter';

const QUIET_BUTTON =
  'inline-flex cursor-pointer items-center rounded-md font-medium text-slate-600 transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100';

type HeadingProps = {
  // The pages the filter keeps (usePageTreeModel), null with no filter on.
  only: ReadonlySet<string> | null | undefined;
  touch?: boolean;
  // The heading's side padding and top padding where it stands (the sidebar's, the sheet's).
  inset: string;
  top: string;
  // Under the view switch (sidebar-views.md "Pages"): no Pages heading, `lead` (the quick filters) at the row's left.
  headless?: boolean;
  lead?: ReactNode;
};

const HEADING =
  'text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400';

/** The heading; with no editor around it (a preview, a test of the sidebar alone) it is the heading alone. */
export function LabelFilterHeading(props: HeadingProps) {
  if (useContext(EditorChromeContext)) return <FilterHeading {...props} />;
  if (!props.headless)
    return <p className={`pb-1 ${props.inset} ${props.top} ${HEADING}`}>Pages</p>;
  return props.lead ? (
    <div className={`flex items-center pb-1 ${props.inset} ${props.top}`}>{props.lead}</div>
  ) : null;
}

function FilterHeading({ only, touch = false, inset, top, headless = false, lead }: HeadingProps) {
  const button = useShowsFilterButton();
  // Headless with no chips and no labels: nothing to draw, so the tree starts under the switch.
  const row = !headless || !!lead || button;
  return (
    <>
      {row ? (
        <div
          data-pages-heading-row=""
          className={`flex items-center justify-between gap-2 pb-1 ${inset} ${top}`}
        >
          {headless ? (lead ?? <span />) : <p className={HEADING}>Pages</p>}
          <FilterButton touch={touch} />
        </div>
      ) : null}
      <FilterBar only={only} touch={touch} inset={inset} />
    </>
  );
}

// Filter by Label shows where the knowledgebase has labels, or while a filter is on (one whose labels went).
function useShowsFilterButton(): boolean {
  const labels = useLabelsByUse();
  const chosen = useChosenLabels();
  return labels.length > 0 || chosen.length > 0;
}

/** Filter by Label alone, with its menu: nothing with no editor around it, or with no labels and no filter on.
 * `inField` sits it inside the Search field at its right-hand end (the phone's Pages sheet), its count beside the
 * tag rather than in a badge over the field's edge. */
export function LabelFilterButton(props: { touch?: boolean; inField?: boolean }) {
  if (!useContext(EditorChromeContext)) return null;
  return <FilterButton {...props} />;
}

function FilterButton({ touch = false, inField = false }: { touch?: boolean; inField?: boolean }) {
  // No knowledgebase open reads as one with no labels: nothing here is drawn for it.
  const documentId = useEditorChrome((s) => s.documentId) ?? '';
  const labels = useLabelsByUse();
  const counts = useLabelCounts();
  const chosen = useChosenLabels();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const chosenIds = chosen.map((l) => l.id);
  const filtering = chosen.length > 0;
  if (labels.length === 0 && !filtering) return null;
  const on = filtering || anchor !== null;
  // In the field: a 36 px tile inset in the 44 px field, its tap area grown to 44 (touch-target); the count, while a
  // filter is on, beside the tag so nothing spills over the field's border.
  const shape = inField
    ? `relative touch-target h-9 ${filtering ? 'min-w-9 gap-1 px-2' : 'w-9'} rounded-md`
    : `relative -my-1 ${touch ? 'h-11 w-11' : 'h-6 w-6'} rounded-md`;
  return (
    <>
      <Tooltip label="Filter by Label">
        <button
          type="button"
          data-label-filter-button=""
          data-in-field={inField ? '' : undefined}
          aria-label={filtering ? `Filter by Label, ${chosen.length} on` : 'Filter by Label'}
          aria-haspopup="menu"
          aria-expanded={anchor !== null}
          onClick={(e) => setAnchor(e.currentTarget)}
          className={`inline-flex ${shape} shrink-0 cursor-pointer items-center justify-center transition-colors duration-micro focus-visible:outline-2 focus-visible:outline-brand-600 ${
            on
              ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 active:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 dark:active:bg-slate-700'
          }`}
        >
          <LabelIcon />
          {filtering && inField ? (
            <span aria-hidden className="text-optical-line text-[12px] font-semibold tabular-nums">
              {chosen.length}
            </span>
          ) : filtering ? (
            <span
              aria-hidden
              className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-brand-700 px-0.5 text-[9px] font-semibold leading-none text-white dark:bg-brand-500"
            >
              <span className="text-optical-centre">{chosen.length}</span>
            </span>
          ) : null}
        </button>
      </Tooltip>
      <LabelChecklist
        open={anchor !== null}
        anchor={anchor}
        onClose={() => setAnchor(null)}
        title="Filter by Label"
        labels={labels}
        counts={counts}
        chosen={chosenIds}
        onToggle={(id) => {
          const adding = !chosenIds.includes(id);
          labelFilterStore.toggle(documentId, id);
          if (adding) track('UI', 'Used', 'LabelFilter');
        }}
        onClear={() => labelFilterStore.clear(documentId)}
      />
    </>
  );
}

type BarProps = Pick<HeadingProps, 'only' | 'touch' | 'inset'>;

/** The bar under the head while a filter is on, and the line for a filter no page matches: nothing with no editor
 * around it. */
export function LabelFilterBar(props: BarProps) {
  if (!useContext(EditorChromeContext)) return null;
  return <FilterBar {...props} />;
}

function FilterBar({ only, touch = false, inset }: BarProps) {
  const documentId = useEditorChrome((s) => s.documentId) ?? '';
  const chosen = useChosenLabels();
  const clear = () => {
    labelFilterStore.clear(documentId);
  };
  if (chosen.length === 0) return null;
  return (
    <>
      <div
        role="group"
        aria-label="Label Filter"
        data-label-filter-bar=""
        className={`flex flex-wrap items-center gap-1.5 pb-1.5 pt-1 ${inset}`}
      >
        <span className="text-[12px] text-slate-600 dark:text-slate-400">Labelled</span>
        {chosen.map((label) => (
          <span key={label.id} data-label-filter={label.id} className={`${LABEL_PILL} pr-0.5`}>
            <LabelDot colour={label.colour} />
            <span className="min-w-0 truncate">{label.name}</span>
            <HoverCard title={`Remove the Filter ${label.name}`}>
              <button
                type="button"
                aria-label={`Remove the Filter ${label.name}`}
                onClick={() => labelFilterStore.toggle(documentId, label.id)}
                className={`${QUIET_BUTTON} ${touch ? 'h-9 w-9' : 'h-5 w-5'} justify-center rounded-full`}
              >
                <LabelRemoveIcon />
              </button>
            </HoverCard>
          </span>
        ))}
        <button
          type="button"
          data-label-filter-clear=""
          onClick={clear}
          className={`${QUIET_BUTTON} ${touch ? 'h-11' : 'h-6'} px-1.5 text-[12px]`}
        >
          Clear
        </button>
      </div>
      {only && only.size === 0 ? (
        <div className={`flex flex-col items-start gap-1 pb-2 pt-1 ${inset}`}>
          <p className="text-[13px] text-slate-600 dark:text-slate-400">
            No pages have these labels.
          </p>
          <button
            type="button"
            onClick={clear}
            className={`${QUIET_BUTTON} -mx-1.5 ${touch ? 'h-11' : 'h-7'} px-1.5 text-[13px] text-brand-700 dark:text-brand-300`}
          >
            Clear Filter
          </button>
        </div>
      ) : null}
    </>
  );
}
