'use client';

// Activity on a space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard"): the
// newest events on the space's items, who did what to which item and when. The item's name opens it. The heading leads
// to the Audit Log for a team's admins; anyone else's way to more is each item's History.

import { memo } from 'react';
import { CompactEmptyState, PictureDisc } from '@liveworkspace/ui';
import { avatarFill } from '@liveworkspace/account-menu/initials';
import { initialsOf as personInitials } from '@liveworkspace/model-core/names';
import { ClockIcon } from '../../ui/icons';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { Faces } from '../home/HomeItem';
import { useItemBits } from '../rows';
import { FOCUS_RING } from '../../ui/classes';
import { CardLink } from './DashLink';
import { DashCard, DashUnread } from './DashCard';
import { FacesSkeleton } from './DashSkeleton';
import { ACTIVITY_VERBS, whenWords } from './dash-model';
import type { ShownDash } from './useSpaceDash';

/** The person behind an event as their disc shows them: their name, never "You", and their own colour and picture. */
export type ActivityFace = {
  name: string;
  email: string | null;
  color: string | null;
  picture: string | null;
};

type Event = ShownDash['activity'][number] & { who: string | null; face?: ActivityFace | null };

export function ActivityCard({
  rows,
  loading,
  failed = false,
  now,
  audit,
  className = '',
}: {
  rows: readonly Event[];
  loading: boolean;
  /** The index read failed: say so, never "No activity yet". */
  failed?: boolean;
  now: number | null;
  /** The team's Audit Log, for its admins; null for anyone else and My Work. */
  audit: ExplorerView | null;
  className?: string;
}) {
  return (
    <DashCard
      id="activity"
      title="Activity"
      busy={loading}
      className={className}
      link={audit ? <CardLink view={audit} label="Audit Log" /> : null}
    >
      {loading ? (
        <FacesSkeleton rows={4} tall />
      ) : failed ? (
        <DashUnread>Couldn’t load the activity.</DashUnread>
      ) : rows.length === 0 ? (
        <CompactEmptyState
          icon={<ClockIcon />}
          title="No activity yet"
          description="Edits, comments and shares on this space’s work show here as they happen."
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((row) => (
            <li key={row.id} className="min-w-0">
              <ActivityRow row={row} now={now} />
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}

const ActivityRow = memo(function ActivityRow({ row, now }: { row: Event; now: number | null }) {
  const { Link, onHome } = useExplorer();
  const bits = useItemBits(row.item);
  const who = row.who ?? 'Someone';
  const title = row.item.title || 'Untitled';
  return (
    <div className="grid min-h-11 grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-2.5 px-1.5 py-2">
      <span className="flex pt-px">
        {row.face ? (
          <PictureDisc
            aria-hidden
            pictureUrl={row.face.picture}
            name={row.face.name}
            size={28}
            style={{ backgroundColor: avatarFill(row.face.name, row.face.color) }}
            className="flex shrink-0 text-[11px] font-semibold text-white"
          >
            {personInitials(row.face.name, row.face.email)}
          </PictureDisc>
        ) : (
          <Faces names={[who]} size={28} />
        )}
      </span>
      <p className="m-0 min-w-0 text-[13px] leading-[18px] text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
        <b className="font-semibold text-slate-900 dark:text-slate-100">
          <bdi>{who}</bdi>
        </b>{' '}
        {ACTIVITY_VERBS[row.type]}{' '}
        <Link
          href={bits.href}
          onClick={() => onHome?.('Selected', 'Dashboard.Activity')}
          className={`rounded-sm font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300 ${FOCUS_RING}`}
        >
          <bdi>{title}</bdi>
        </Link>
      </p>
      <span className="whitespace-nowrap pt-px text-[11.5px] tabular-nums leading-[18px] text-slate-500 dark:text-slate-400">
        {now ? whenWords(row.at, now) : ''}
      </span>
    </div>
  );
});
