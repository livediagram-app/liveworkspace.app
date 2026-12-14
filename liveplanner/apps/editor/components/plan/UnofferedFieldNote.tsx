'use client';

// Under a Details row whose built-in value the card's type doesn't offer (docs/specs/026-plan/plan-board.md "A built-in
// value its type doesn't offer", Work Tracker 1616): a muted line saying so, and for an Editor Add to {Type}, which
// turns that field on for the card type so every card of it shows the value it already holds.
import { Button, PlusIcon, withArticle } from '@liveplanner/ui';

export function UnofferedFieldNote({
  typeLabel,
  onAdd,
}: {
  typeLabel: string;
  // Absent for a Participant or a Viewer, who see the line alone.
  onAdd?: (() => void) | undefined;
}) {
  return (
    <div
      data-unoffered-field=""
      className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400"
    >
      <span>{`Not ${withArticle(typeLabel)} field`}</span>
      {onAdd ? (
        <Button
          variant="secondary"
          size="xs"
          className="gap-1 pointer-coarse:min-h-9"
          onClick={onAdd}
        >
          <PlusIcon size={12} aria-hidden />
          {`Add to ${typeLabel}`}
        </Button>
      ) : null}
    </div>
  );
}
