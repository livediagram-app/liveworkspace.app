'use client';

// Publish Roadmap's Board section (docs/specs/026-plan/public-roadmap.md "Where it lives"; owner, 2026-11-17): the
// tabs holding a board as pills, then the chosen tab's boards when it has several; a published one wears a green dot.
// Shown only when there is a choice to make.
import { lucideGlyph } from '@liveplanner/ui';
import { lucideSquareKanban } from '@liveworkspace/icons/lucide';
import { ChoicePills } from '@/components/primitives/ChoicePills';
import { RoadmapSection } from './RoadmapSection';

const BoardGlyph = lucideGlyph(lucideSquareKanban, 14);

const PICK_LABEL = 'text-sm font-medium text-slate-700 dark:text-slate-200';

/** A board already out as a roadmap. */
function PublishedDot() {
  return (
    <span
      role="img"
      aria-label="published"
      className="ml-0.5 size-1.5 shrink-0 rounded-full bg-emerald-500 dark:bg-emerald-400"
    />
  );
}

type Choice = { id: string; label: string; published: boolean };

export function RoadmapSourcePicker({
  tabs,
  tabId,
  boards,
  boardId,
  disabled,
  onTab,
  onBoard,
}: {
  // The plan's tabs holding a board, and the chosen one.
  tabs: readonly Choice[];
  tabId: string | null;
  // The chosen tab's boards, and the chosen one.
  boards: readonly Choice[];
  boardId: string | null;
  disabled: boolean;
  onTab: (id: string) => void;
  onBoard: (id: string) => void;
}) {
  if (tabs.length < 2 && boards.length < 2) return null;
  return (
    <RoadmapSection title="Board" hint="The board whose cards the page shows." data="source">
      <div className="flex flex-col gap-3" data-roadmap-source="">
        {tabs.length > 1 && tabId ? (
          <div className="flex flex-col gap-1.5" data-roadmap-tab-picker="">
            <span className={PICK_LABEL}>Tab</span>
            <ChoicePills
              label="Tab"
              data="roadmap-tab"
              disabled={disabled}
              pills={tabs.map((t) => ({
                id: t.id,
                label: t.label,
                icon: <BoardGlyph />,
                aside: t.published ? <PublishedDot /> : undefined,
              }))}
              pressed={(id) => id === tabId}
              onPick={onTab}
            />
          </div>
        ) : null}
        {boards.length > 1 && boardId ? (
          <div className="flex flex-col gap-1.5">
            <span className={PICK_LABEL}>Board</span>
            <ChoicePills
              label="Board"
              data="roadmap-board"
              disabled={disabled}
              pills={boards.map((b) => ({
                id: b.id,
                label: b.label,
                aside: b.published ? <PublishedDot /> : undefined,
              }))}
              pressed={(id) => id === boardId}
              onPick={onBoard}
            />
          </div>
        ) : null}
      </div>
    </RoadmapSection>
  );
}
