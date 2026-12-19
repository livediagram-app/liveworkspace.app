'use client';

// A board's cog in a Dashboard slot (docs/specs/026-plan/plan-board.md "Board Settings cog"): a dashboard opens no
// element menu, so the cog opens **Configure Board** (docs/specs/026-plan/configure.md), centred: the board's presets,
// then a Fine-Tune tile for each of its sections and the slot's **Slot** section.
import type { ShapeElement } from '@liveplanner/project';
import { PlanBoardSectionsPanel } from '@/components/palette/PlanBoardMenuSection';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { track } from '@/lib/telemetry';
import { boardConfigureHeroArt } from './configure/BoardConfigureHeroArt';
import { useBoardPresetCards } from './configure/board-preset-cards';
import { ConfigureDialog } from './configure/ConfigureDialog';
import { SettingsCog } from './SettingsCog';
import type { SlotSettingsValue } from './dashboard/slot-menu';
import type { PlanPalette } from './plan-palette';

export function SlotBoardCog({
  element,
  palette,
  slot,
}: {
  element: ShapeElement;
  palette: PlanPalette;
  slot: SlotSettingsValue;
}) {
  return (
    <SettingsCog
      label="Board Settings"
      palette={palette}
      onOpen={() => track('Plan', 'Opened', 'BoardSettings')}
    >
      {(close) => <SlotBoardConfigure element={element} slot={slot} onClose={close} />}
    </SettingsCog>
  );
}

function SlotBoardConfigure({
  element,
  slot,
  onClose,
}: {
  element: ShapeElement;
  slot: SlotSettingsValue;
  onClose: () => void;
}) {
  const presets = useBoardPresetCards(element);
  return (
    <ConfigureDialog
      kind="Board"
      subtitle="Start from a layout that suits your cards, then fine-tune any part of it."
      hero={boardConfigureHeroArt}
      help={<HelpArticleLink article="planConfigureBoard" variant="header" />}
      presets={presets}
      onClose={onClose}
    >
      <PlanBoardSectionsPanel
        element={element}
        onClose={onClose}
        more={(section) => slot.sections(section, onClose)}
      />
    </ConfigureDialog>
  );
}
