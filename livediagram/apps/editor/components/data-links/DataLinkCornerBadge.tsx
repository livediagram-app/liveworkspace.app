'use client';

// The corner card's data badge (docs/specs/009-elements/data-links.md "How it is drawn"): while a shape on the open tab
// follows a plan, "<plan> · live" with a sky dot, or "<plan> · paused" with a grey one while the plan can't be
// reached. Its glyph alone on a phone, as the card's other entries.
import { HoverCard, SheetLinkIcon } from '@liveworkspace/ui';
import { useDataLinkMeta } from './data-link-store';

// The corner card's entry shape (ApprovalBadge's CORNER, EditorCornerActions' CORNER_BTN).
const CORNER =
  'flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2.5 phone:px-0 [[data-compact]_&]:px-0 text-xs font-medium ring-1 ring-inset whitespace-nowrap';
const WORDS = 'max-w-44 truncate phone:sr-only [[data-compact]_&]:sr-only';

export function DataLinkCornerBadge() {
  const { summary } = useDataLinkMeta();
  if (!summary) return null;
  const live = summary.state === 'live';
  return (
    <HoverCard
      titled
      title={live ? `Linked to ${summary.name}` : `${summary.name} is paused`}
      description={
        live
          ? 'Shapes on this tab follow its rows and cards, and change as the plan does.'
          : "Can't reach the plan right now. Shapes keep their last look and catch up when it changes."
      }
    >
      <span
        role="status"
        data-data-link-corner={summary.state}
        className={`${CORNER} ${live ? 'text-sky-800 ring-sky-200 dark:text-sky-200 dark:ring-sky-500/40' : 'text-slate-600 ring-slate-200 dark:text-slate-300 dark:ring-slate-700'}`}
      >
        <span className="relative flex shrink-0 items-center">
          <SheetLinkIcon size={14} />
          <span
            aria-hidden
            className={`absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full ${live ? 'bg-sky-500 dark:bg-sky-400' : 'bg-slate-400 dark:bg-slate-500'}`}
          />
        </span>
        <span className={WORDS}>
          {summary.name} · {live ? 'live' : 'paused, trying again'}
        </span>
      </span>
    </HoverCard>
  );
}
