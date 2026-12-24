'use client';

// The item panel's `⋯` menu (docs/specs/026-plan/plan-board.md "Open an item"): Duplicate, Flag (or Remove
// Flag), Archive (or Restore), Merge Into… (items.md "Merging cards"), Repeat (or Edit Repeat and Stop Repeating, items.md "Repeating cards") and Edit Card
// Type for someone who may edit, then Copy Card Link and Help for everyone, then
// Trash last for an editor, as icon-left rows. In the panel's header its ⋯ sits inside the Help and close pill
// (`inPill`, close-button.md "The ⋯ menu, inside the pill"); on a phone it leads with Ask AI (`askAi`), which leaves the
// header's row so the status pill shows whole (Work Tracker 2012).
import { useState } from 'react';
import { DuplicateIcon, PlanCardsIcon, SparkleIcon, TrashIcon, lucideGlyph } from '@liveplanner/ui';
import { HeaderMenuButton } from '@liveworkspace/ui';
import { lucideLink, lucideMerge } from '@liveworkspace/icons/lucide';
import { EllipsisTriggerButton } from '@liveworkspace/workbench/components/primitives/EllipsisTriggerButton';
import { HelpMarkIcon, openHelpArticle } from '@/components/primitives/HelpArticleLink';
import {
  MenuActionRow,
  MenuGroupSeparator,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { RunRuleMenu, type RunRuleChoices } from '@/components/automations/RunRuleMenu';
import { PlanBoardTileArt } from './plan-tile-art';
import { PlanTypeGlyph } from './plan-type-glyph';

const LinkIcon = lucideGlyph(lucideLink, 14);
const MergeIcon = lucideGlyph(lucideMerge, 14);

export function ItemPanelMenu({
  itemRef,
  canEdit,
  canRetire = canEdit,
  archived,
  flagged,
  onDuplicate,
  onFlag,
  onArchive,
  onTrash,
  onEditType,
  onCopyLink,
  repeat,
  runRules,
  onMerge,
  inPill = false,
  askAi,
}: {
  // Its number as people see it ("WI-12": item-types.md "Card number prefixes").
  itemRef: string;
  // Someone who may only view gets Help alone.
  canEdit: boolean;
  // Archive, Trash and the type editor are an Editor's; a Participant duplicates and flags
  // (docs/specs/013-workspace/share-roles.md). Absent: as canEdit.
  canRetire?: boolean;
  archived: boolean;
  flagged: boolean;
  onDuplicate: () => void;
  onFlag: () => void;
  onArchive: () => void;
  onTrash: () => void;
  // Opens the card's type in the type editor; absent, no row.
  onEditType?: (() => void) | undefined;
  // Copies the card's address (docs/specs/026-plan/plan-board.md "Its address"), for every role; absent, no row.
  onCopyLink?: (() => void) | undefined;
  // Repeat, or Edit Repeat and Stop Repeating on a repeating card: an Editor's on a plan in an account; absent, none.
  repeat?: { repeating: boolean; onRepeat: () => void; onStopRepeat: () => void } | null;
  // Run Rule (docs/specs/026-plan/automations.md "On cards"): an Editor's, while a Run from a Card rule is on.
  runRules?: RunRuleChoices | null;
  // Merge Into… (docs/specs/026-plan/items.md "Merging cards"): an Editor's; absent, no row.
  onMerge?: (() => void) | undefined;
  // Its ⋯ is the pill's middle part (HeaderMenuButton) rather than a loose button.
  inPill?: boolean;
  // Ask AI as the menu's first row, a phone's in place of the header's button; absent, no row.
  askAi?: { label: string; onAsk: () => void } | null;
}) {
  const [open, setOpen] = useState(false);
  // Held in state so the menu anchors on its first render.
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <>
      {inPill ? (
        <HeaderMenuButton
          ref={setButton}
          label={`More for ${itemRef}`}
          expanded={open}
          onClick={() => setOpen((v) => !v)}
        />
      ) : (
        <EllipsisTriggerButton
          ref={setButton}
          size="lg"
          label={`More for ${itemRef}`}
          expanded={open}
          onClick={() => setOpen((v) => !v)}
        />
      )}
      {open ? (
        <PortalMenu anchor={button} placement="below" onClose={() => setOpen(false)}>
          {askAi ? (
            <>
              <MenuActionRow
                plain
                label={askAi.label}
                icon={
                  <span className="text-violet-700 dark:text-violet-300">
                    <SparkleIcon size={14} aria-hidden />
                  </span>
                }
                onClick={run(askAi.onAsk)}
              />
              <MenuGroupSeparator />
            </>
          ) : null}
          {canEdit ? (
            <>
              <MenuActionRow
                plain
                label="Duplicate"
                icon={<DuplicateIcon />}
                onClick={run(onDuplicate)}
              />
              <MenuActionRow
                plain
                label={flagged ? 'Remove Flag' : 'Flag'}
                icon={<PlanTypeGlyph glyph="flag" size={14} />}
                onClick={run(onFlag)}
              />
              {canRetire ? (
                <MenuActionRow
                  plain
                  label={archived ? 'Restore' : 'Archive'}
                  icon={<PlanBoardTileArt preset="archive" size={14} />}
                  onClick={run(onArchive)}
                />
              ) : null}
              {repeat && canRetire ? (
                <>
                  <MenuActionRow
                    plain
                    label={repeat.repeating ? 'Edit Repeat' : 'Repeat'}
                    icon={<PlanTypeGlyph glyph="repeat" size={14} />}
                    onClick={run(repeat.onRepeat)}
                  />
                  {repeat.repeating ? (
                    <MenuActionRow
                      plain
                      label="Stop Repeating"
                      icon={<PlanTypeGlyph glyph="repeat" size={14} />}
                      onClick={run(repeat.onStopRepeat)}
                    />
                  ) : null}
                </>
              ) : null}
              {runRules ? <RunRuleMenu choices={runRules} close={() => setOpen(false)} /> : null}
              {onMerge && canRetire ? (
                <MenuActionRow
                  plain
                  label="Merge Into…"
                  icon={<MergeIcon />}
                  onClick={run(onMerge)}
                />
              ) : null}
              {onEditType && canRetire ? (
                <MenuActionRow
                  plain
                  label="Edit Card Type"
                  icon={<PlanCardsIcon size={16} />}
                  onClick={run(onEditType)}
                />
              ) : null}
              <MenuGroupSeparator />
            </>
          ) : null}
          {onCopyLink ? (
            <MenuActionRow
              plain
              label="Copy Card Link"
              icon={<LinkIcon />}
              onClick={run(onCopyLink)}
            />
          ) : null}
          <MenuActionRow
            plain
            label="Help"
            icon={<HelpMarkIcon />}
            onClick={run(() => openHelpArticle('planCards'))}
          />
          {/* Trash last, at the bottom of the list, after a separator. */}
          {canRetire ? (
            <>
              <MenuGroupSeparator />
              <MenuActionRow plain label="Trash" icon={<TrashIcon />} onClick={run(onTrash)} />
            </>
          ) : null}
        </PortalMenu>
      ) : null}
    </>
  );
}
