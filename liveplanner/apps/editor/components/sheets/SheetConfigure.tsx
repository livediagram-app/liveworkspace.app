'use client';

// Configure Sheet (docs/specs/026-plan/configure.md): the Sheet's settings as every plan surface's are set up, its
// presets (sheet-presets.ts, each a drawing of its own) over a Fine-Tune tile per section of Sheet Settings
// (SheetSettingsPanel, its sections drawn as tiles inside Configure). On a Sheet tab it flies up from the corner's
// Sheet tool; from the header's cog elsewhere it is centred. A preset is one write, one undo step, and never touches a
// cell.
import { useMemo, type ReactNode } from 'react';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { ConfigureDialog } from '@/components/plan/configure/ConfigureDialog';
import { ConfigurePresetCard } from '@/components/plan/configure/configure-parts';
import { sheetConfigureHeroArt } from '@/components/plan/configure/configure-hero-arts';
import { trackSetup } from '@/components/plan/track-board-setup';
import { useSheetController } from './sheet-controller';
import { SheetPresetArt } from './SheetPresetArt';
import { sheetPresets } from './sheet-presets';
import { SheetSettingsPanel, type SheetSettingsSection } from './SheetSettingsPanel';
import type { SheetActions } from './useSheetActions';

/** The corner tool Configure Sheet flies out of on a Sheet tab (plan-corner-tools.tsx). */
export const SHEET_CONFIGURE_ANCHOR = '[data-tour-id="configure-sheet"]';

export function SheetConfigure({
  actions,
  onImportCsv,
  onClose,
  csvInTabMenu = false,
  openOn,
  more,
  fromCorner = false,
}: {
  actions: SheetActions;
  onImportCsv: () => void;
  onClose: () => void;
  csvInTabMenu?: boolean;
  // The section asked for as it opens (Tab Style's Sheet Settings row asks for Sheet Options), its popover open.
  openOn?: SheetSettingsSection | null | undefined;
  // A Dashboard slot's Slot section, after the Sheet's own.
  more?:
    ((section: (id: string) => { open: boolean; onToggle: () => void }) => ReactNode) | undefined;
  // Opened from the corner's Sheet tool: it flies up from it.
  fromCorner?: boolean;
}) {
  const c = useSheetController();
  const { sheet, version } = c;
  // Read again only when the sheet changes (its version stands for its cells), not on every render: it reads the
  // top rows' cells to find the header.
  const presets = useMemo(
    () => sheetPresets(sheet.layout, sheet.cells),
    [sheet, version], // oxlint-disable-line react/exhaustive-deps -- version says when the cells changed in place
  );
  return (
    <ConfigureDialog
      kind="Sheet"
      subtitle="Start from a set-up that suits your sheet, then fine-tune any part of it."
      hero={sheetConfigureHeroArt}
      anchorSelector={fromCorner ? SHEET_CONFIGURE_ANCHOR : undefined}
      help={<HelpArticleLink article="planSheets" variant="header" />}
      onClose={onClose}
      presets={
        c.canShape
          ? presets.map((p) => (
              <ConfigurePresetCard
                key={p.id}
                title={p.title}
                detail={p.detail}
                reason={p.reason}
                active={p.active}
                art={(className) => <SheetPresetArt id={p.id} className={className} />}
                onPick={() => {
                  if (c.write(p.write, 'Settings')) trackSetup(`Preset.Sheet.${p.id}`);
                }}
              />
            ))
          : undefined
      }
    >
      <SheetSettingsPanel
        actions={actions}
        onImportCsv={onImportCsv}
        onClose={onClose}
        csvInTabMenu={csvInTabMenu}
        openOn={openOn}
        more={more}
      />
    </ConfigureDialog>
  );
}
