'use client';

// The bar fixed at Catch Up's foot (docs/specs/026-plan/catch-up.md "The bar"): Summarise with AI, its answer over it,
// and Mark All Seen; two equal buttons on a phone. Its buttons are off while the range loads. Mounted afresh for each
// range, so an answer never outlives the changes it was about.
import { ToolFooter, ToolFooterButton, lucideGlyph } from '@liveworkspace/ui';
import { lucideCheck } from '@liveworkspace/icons/lucide';
import type { CatchUp } from '@liveplanner/items';
import type { ItemsScope } from '@/lib/api/items';
import { CatchUpSummaryButton, CatchUpSummaryPanel, useCatchUpSummary } from './CatchUpAiSummary';

const CheckIcon = lucideGlyph(lucideCheck, 14);

export function CatchUpBar({
  scope,
  catchUp,
  signedIn,
  phone,
  onSeen,
}: {
  scope: ItemsScope | null | undefined;
  /** Null while the range loads. */
  catchUp: CatchUp | null;
  signedIn: boolean;
  phone: boolean;
  /** Marks all seen; null where that is not offered (another range than Last Visit). */
  onSeen: (() => void) | null;
}) {
  const summary = useCatchUpSummary({ scope, catchUp, signedIn });
  if (!summary && !onSeen) return null;
  const width = `pointer-coarse:min-h-11 ${phone ? 'min-h-11 min-w-0 flex-1' : '!w-auto'}`;
  return (
    <ToolFooter className="!px-4 !py-2.5">
      {summary ? <CatchUpSummaryPanel state={summary.state} /> : null}
      <div className="flex items-center gap-2">
        {summary ? (
          <CatchUpSummaryButton summary={summary} disabled={!catchUp} className={width} />
        ) : null}
        {onSeen ? (
          <ToolFooterButton disabled={!catchUp} onClick={onSeen} className={`ml-auto ${width}`}>
            <CheckIcon />
            Mark All Seen
          </ToolFooterButton>
        ) : null}
      </div>
    </ToolFooter>
  );
}
