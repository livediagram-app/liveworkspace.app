'use client';

// A Dashboard slot's own cog, **Slot Settings** (docs/specs/026-plan/plan-tabs.md "Editing"), for an item with no cog
// of its own: in the header of a chart someone may not change, or floating at the top right of a metric, a utility or
// an empty slot. It opens **Configure Slot** (docs/specs/026-plan/configure.md): the slot toolbar, a utility's
// **Style** row (an Editor's), then the **Slot** section shown in place, open, the one part there is. An item with a
// cog of its own makes the Slot section a tile of its own Configure instead.
import { useState, type ReactNode } from 'react';
import { useCanvasSurface } from '@/components/canvas/CanvasSurfaceContext';
import { track } from '@/lib/telemetry';
import { ConfigureDialog } from '../configure/ConfigureDialog';
import { slotConfigureHeroArt } from '../configure/configure-hero-arts';
import { SettingsCog } from '../SettingsCog';
import { planPalette } from '../plan-palette';
import { SLOT_SECTION, type SlotSettingsValue } from './slot-menu';

const SLOT_SETTINGS = 'Slot Settings';

export function SlotCog({
  sections,
  head,
  floating = false,
}: {
  sections: SlotSettingsValue['sections'];
  // Rows above the Slot section (a utility's Style), given a way to close Configure.
  head?: ((close: () => void) => ReactNode) | undefined;
  floating?: boolean;
}) {
  const palette = planPalette(useCanvasSurface(), {});
  return (
    <SettingsCog
      label={SLOT_SETTINGS}
      palette={palette}
      floating={floating}
      onOpen={() => track('Plan', 'Opened', 'ConfigureSlot')}
    >
      {(close) => <SlotConfigure sections={sections} head={head} close={close} />}
    </SettingsCog>
  );
}

function SlotConfigure({
  sections,
  head,
  close,
}: {
  sections: SlotSettingsValue['sections'];
  head: ((close: () => void) => ReactNode) | undefined;
  close: () => void;
}) {
  // The Slot section is all there is: shown in place, open.
  const [open, setOpen] = useState<string | null>(SLOT_SECTION);
  const section = (id: string) => ({
    open: open === id,
    onToggle: () => setOpen((s) => (s === id ? null : id)),
  });
  return (
    <ConfigureDialog
      kind="Slot"
      subtitle="What this slot shows, its name and the slots beside it."
      hero={slotConfigureHeroArt}
      inline
      before={head ? <div className="flex flex-col">{head(close)}</div> : undefined}
      onClose={close}
    >
      {sections(section, close)}
    </ConfigureDialog>
  );
}
