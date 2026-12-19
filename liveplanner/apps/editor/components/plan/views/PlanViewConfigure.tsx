'use client';

// Configure Chart (docs/specs/026-plan/configure.md "Chart presets"): a visualisation's settings as every plan
// surface's are set up. A chart that groups (Cards by Field) is offered a grouping each its card types can show (By
// Person, By Priority, By Card Type); a Gantt chart the same as its swimlanes, and No Swimlanes. They wear the board's
// own preset drawings (PresetArt). Then a Fine-Tune tile per part (PlanViewSettingsPanel inside Configure).
import type { ReactNode } from 'react';
import type { PlanViewRef } from '@liveplanner/project';
import type { SwimlaneBy } from '@liveplanner/items';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { ConfigureDialog } from '../configure/ConfigureDialog';
import { ConfigurePresetCard } from '../configure/configure-parts';
import { chartConfigureHeroArt } from '../configure/configure-hero-arts';
import { PresetArt } from '../configure/PresetArt';
import type { PresetArtKind } from '../configure/board-presets';
import { usePlan } from '../PlanContext';
import { trackSetup } from '../track-board-setup';
import { planViewSettingsModel } from './plan-view-settings';
import { PlanViewSettingsPanel } from './PlanViewSettingsPanel';

type ChartPreset = {
  id: string;
  by: SwimlaneBy;
  title: string;
  detail: string;
  art: PresetArtKind;
  // Whether the chart's card types can show it.
  fits: (fields: ReadonlySet<string>, types: number) => boolean;
};

const BY_PERSON: ChartPreset = {
  id: 'people',
  by: 'assignee',
  title: 'By Person',
  detail: 'A row for each person, to see who holds what.',
  art: 'people',
  fits: (f) => f.has('assignee'),
};
const BY_PRIORITY: ChartPreset = {
  id: 'priority',
  by: 'priority',
  title: 'By Priority',
  detail: 'A row for each priority, the most urgent on top.',
  art: 'priority-lanes',
  fits: (f) => f.has('priority'),
};
const BY_TYPE: ChartPreset = {
  id: 'types',
  by: 'type',
  title: 'By Card Type',
  detail: 'A row for each kind of card it shows.',
  art: 'types',
  fits: (_, types) => types > 1,
};
const NO_LANES: ChartPreset = {
  id: 'none',
  by: 'none',
  title: 'No Swimlanes',
  detail: 'Every bar in one run, by its dates.',
  art: 'simple',
  fits: () => true,
};

/** The presets a chart is offered, given what it groups by now and what its card types hold. */
export function chartPresets(
  kind: 'grouping' | 'lanes' | null,
  shown: readonly { fields: readonly string[] }[],
): ChartPreset[] {
  if (!kind) return [];
  const fields = new Set(shown.flatMap((t) => t.fields));
  const all =
    kind === 'lanes'
      ? [NO_LANES, BY_PERSON, BY_PRIORITY, BY_TYPE]
      : [BY_PERSON, BY_PRIORITY, BY_TYPE];
  return all.filter((p) => p.fits(fields, shown.length));
}

export function PlanViewConfigure({
  elementId,
  stored,
  onClose,
  more,
}: {
  elementId: string;
  stored: PlanViewRef;
  onClose: () => void;
  more?:
    ((section: (id: string) => { open: boolean; onToggle: () => void }) => ReactNode) | undefined;
}) {
  const plan = usePlan();
  if (!plan) return null;
  const m = planViewSettingsModel(plan, elementId, stored);
  const kind = m.grouping ? 'grouping' : m.gantt ? 'lanes' : null;
  const current = m.grouping ? m.grouping.by : (m.settings.swimlaneBy ?? 'none');
  const presets = chartPresets(kind, m.shown).map((p) => (
    <ConfigurePresetCard
      key={p.id}
      title={p.title}
      detail={p.detail}
      active={current === p.by}
      art={(className) => <PresetArt id={p.art} className={className} />}
      onPick={() => {
        if (kind === 'grouping') m.setGrouping(p.by, undefined);
        else m.setSwimlanes(p.by, undefined);
        trackSetup(`Preset.Chart.${p.id}`);
      }}
    />
  ));
  return (
    <ConfigureDialog
      kind="Chart"
      subtitle="Start from a view of your cards, then fine-tune any part of it."
      hero={chartConfigureHeroArt}
      help={<HelpArticleLink article="dataElements" variant="header" />}
      presets={presets}
      onClose={onClose}
    >
      <PlanViewSettingsPanel elementId={elementId} stored={stored} onClose={onClose} more={more} />
    </ConfigureDialog>
  );
}
