'use client';

// Configure (docs/specs/026-plan/plan-board.md "Configure"): a Board tab's board set up from the bottom-right
// cluster, as Tab Style sets its look. Its home suggests presets drawn from the board's own cards (board-presets.ts)
// and lists each part of the set-up as a tile that says how it stands; a tile opens that part's controls (the same
// ones the board's element menu shows) in a popover pointing at it. Create Form sits in the header. Every change
// applies live and is one undo step. Built from the parts every Configure shares (ConfigureDialog,
// docs/specs/026-plan/configure.md).
import type { ShapeElement } from '@liveplanner/project';
import { normaliseBoardSetup } from '@liveplanner/items';
import { Button, lucideGlyph } from '@liveplanner/ui';
import { lucideClipboardList } from '@liveworkspace/icons/lucide';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { usePlan } from '@/components/plan/PlanContext';
import { usePlanTabKind } from '@/hooks/plan/plan-cover-store';
import { PlanBoardSectionsPanel } from '@/components/palette/PlanBoardMenuSection';
import { boardConfigureHeroArt } from './BoardConfigureHeroArt';
import { useBoardPresetCards } from './board-preset-cards';
import { ConfigureDialog } from './ConfigureDialog';

const FormIcon = lucideGlyph(lucideClipboardList, 16);

export function BoardConfigureDialog({
  element,
  onClose,
}: {
  element: ShapeElement;
  onClose: () => void;
}) {
  const plan = usePlan();
  const onBoardTab = usePlanTabKind() === 'board';
  const presets = useBoardPresetCards(element);
  const setup = normaliseBoardSetup(element.planBoard);
  if (!setup || !plan?.canEdit) return null;
  // New Form (docs/specs/030-forms/forms.md "Starting a form"): a form whose responses come to this board.
  const offersForm =
    !!plan.newFormFor &&
    onBoardTab &&
    !setup.allCards &&
    !setup.archive &&
    setup.columns.length > 0;

  return (
    <ConfigureDialog
      kind="Board"
      subtitle="Start from a layout that suits your cards, then fine-tune any part of it."
      anchorSelector='[data-tour-id="configure-board"]'
      // The dialog hero header (dialog-hero-header.md): the board's columns and swimlanes, one column mid-drag.
      hero={boardConfigureHeroArt}
      onClose={onClose}
      help={<HelpArticleLink article="planConfigureBoard" variant="header" />}
      headerEnd={
        offersForm ? (
          // A form whose responses come to this board (docs/specs/030-forms/forms.md "Starting a form").
          <Button
            variant="secondary"
            size="sm"
            // No room beside the title on a phone (docs/specs/026-plan/plan-board.md "Configure").
            className="max-sm:hidden"
            onClick={() => {
              onClose();
              plan.newFormFor?.(element.id);
            }}
          >
            <FormIcon aria-hidden />
            Create Form
          </Button>
        ) : undefined
      }
      presets={presets}
    >
      <PlanBoardSectionsPanel element={element} onClose={onClose} />
    </ConfigureDialog>
  );
}
