'use client';

// Command Center (docs/specs/026-plan/plan-board.md "The card layouts"): the default layout. The status track runs
// across the top with the days in the current step and the Blocked chip at its end; the main column holds the title,
// the progress cards and the type's tabs; Details sits in a right column (its pull requests as cards, files as chips,
// who made and changed it with the vote); the composer is pinned at the foot. On a phone it is one column, the track
// folded and Details the last tab.
import { ItemTypeBand } from '../ItemPanelLayout';
import { PlanTypeGlyph } from '../plan-type-glyph';
import { BlockedChips } from './DetailParts';
import { ProgressCards } from './ProgressParts';
import { StatusTrack } from './StatusTrack';
import type { CardParts } from './card-parts';

export function CommandCenter({ parts }: { parts: CardParts }) {
  const { item, type, mobile, maximised } = parts;
  const blocked = <BlockedChips blockers={parts.blockers} onOpen={parts.onOpen} />;
  return (
    <>
      <ItemTypeBand colour={parts.colour} />
      {parts.trailRow}
      {parts.header}
      {parts.practice ? null : (
        <StatusTrack
          item={item}
          type={type}
          statuses={parts.statuses}
          canEdit={parts.canEdit}
          onSave={parts.onSave}
          onPatch={parts.onPatch}
          now={parts.now}
          compact={mobile}
          end={blocked}
        />
      )}
      <div data-card-layout="command-center" className="flex min-h-0 flex-1">
        <div
          className={`min-w-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-8 ${maximised ? 'lg:px-12' : ''}`}
        >
          <div className={maximised ? 'mx-auto max-w-[52rem]' : undefined}>
            {parts.banner}
            {parts.title(maximised ? 'xl' : 'lg')}
            <ProgressCards progress={parts.progress} aboveTabs />
            {parts.tabBar}
            {parts.tabPanel}
          </div>
        </div>
        {mobile ? null : (
          <aside
            aria-label={parts.detailsLabel}
            style={parts.detailsInset ? { marginBottom: parts.detailsInset } : undefined}
            className={`m-3 ml-0 flex shrink-0 flex-col ${maximised ? 'w-96 px-5 2xl:w-[28rem]' : 'w-80 px-4'} overflow-y-auto rounded-xl bg-slate-50 py-4 ring-1 ring-slate-200/70 dark:bg-slate-800/40 dark:ring-slate-700/60`}
          >
            {parts.detailsHeading}
            {parts.detailsBody}
          </aside>
        )}
      </div>
      {parts.composer()}
      {parts.repeatDialog}
    </>
  );
}

/** The Details heading: the type's glyph and what it calls Details. */
export function DetailsHeading({
  glyph,
  label,
}: {
  glyph: Parameters<typeof PlanTypeGlyph>[0]['glyph'];
  label: string;
}) {
  return (
    <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      <PlanTypeGlyph glyph={glyph} size={13} />
      <span className="min-w-0 truncate">{label}</span>
    </h3>
  );
}
