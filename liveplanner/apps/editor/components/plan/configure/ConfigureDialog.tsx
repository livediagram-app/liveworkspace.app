'use client';

// A Configure panel (docs/specs/026-plan/configure.md "The panel"): the cluster panel with its hero, then **Suggested
// for This <Kind>** (presets, where the surface has any) and **Fine-Tune** (a tile per part, its controls in a popover).
// Configure Board, Sheet, Form, Dashboard, Chart and Slot are each this, with their own hero, presets and sections.
// Flown up from its corner tool when it has one on screen; else centred; a bottom sheet on a phone.
import type { ReactNode } from 'react';
import type { HeroArt } from '@liveworkspace/ui/dialog-hero';
import { ClusterPanel } from '@/components/canvas/ClusterPanel';
import { useSlotSettings } from '@/components/plan/dashboard/slot-menu';
import {
  CONFIGURE_GRID,
  ConfigureGroup,
  ConfigureSectionsProvider,
  type ConfigureSectionsMode,
} from './configure-parts';

const SECTIONS: ConfigureSectionsMode = {};
const INLINE: ConfigureSectionsMode = { inline: true };

export function ConfigureDialog({
  kind,
  title,
  subtitle,
  hero,
  anchorSelector,
  help,
  headerEnd,
  presets,
  before,
  fineTuneTitle = 'Fine-Tune',
  inline = false,
  onClose,
  children,
}: {
  // The surface's name in the headings: "Sheet" makes "Configure Sheet" and "Suggested for This Sheet".
  kind: string;
  title?: string;
  subtitle: string;
  hero: HeroArt;
  // The corner tool it flies out of; absent (a header's cog), it is centred.
  anchorSelector?: string | undefined;
  help?: ReactNode;
  headerEnd?: ReactNode;
  // The preset cards; none, and the group is left out.
  presets?: readonly ReactNode[] | undefined;
  // Above the groups (a utility's Style row); a Dashboard slot's toolbar comes first on its own.
  before?: ReactNode;
  // The Fine-Tune group's heading: a board's names its layout ("Fine-Tune Rows"; board-layouts.md).
  fineTuneTitle?: string;
  // One section, its controls shown in place (Configure Slot), not as a tile.
  inline?: boolean;
  onClose: () => void;
  // The Fine-Tune sections (BoardSettingsSection draws each as a tile in here).
  children: ReactNode;
}) {
  const name = title ?? `Configure ${kind}`;
  // Inside a Dashboard slot, the slot's toolbar first, above everything (slot-menu.ts).
  const slot = useSlotSettings();
  return (
    <ClusterPanel
      label={name}
      title={name}
      subtitle={subtitle}
      anchorSelector={anchorSelector}
      width="w-[54rem]"
      hero={hero}
      onClose={onClose}
      help={help}
      headerEnd={headerEnd}
    >
      <div className="flex flex-col gap-5 pt-2">
        {slot ? (
          // Slot Actions, not "This Slot": the Add a Slot diagram's centre already says that.
          <ConfigureGroup title="Slot Actions">
            <div className="w-fit max-w-full rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
              {slot.toolbar(onClose)}
            </div>
          </ConfigureGroup>
        ) : null}
        {before}
        {presets?.length ? (
          <ConfigureGroup title={`Suggested for This ${kind}`}>
            <div className={CONFIGURE_GRID}>{presets}</div>
          </ConfigureGroup>
        ) : null}
        <ConfigureSectionsProvider value={inline ? INLINE : SECTIONS}>
          {inline ? (
            <div className="flex flex-col">{children}</div>
          ) : (
            <ConfigureGroup title={fineTuneTitle}>
              <div className={CONFIGURE_GRID}>{children}</div>
            </ConfigureGroup>
          )}
        </ConfigureSectionsProvider>
      </div>
    </ClusterPanel>
  );
}
