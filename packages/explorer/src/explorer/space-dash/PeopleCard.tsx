'use client';

// People on a team's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard"): its joined
// members, those editing now first, then the most recently active, each with their face, a presence dot (green while
// editing now) and what they are doing, in words, so presence never rests on colour. A press opens People at them.

import { memo } from 'react';
import { PictureDisc } from '@liveworkspace/ui';
import { avatarFill } from '@liveworkspace/account-menu/initials';
import { initialsOf as personInitials } from '@liveworkspace/model-core/names';
import type { ExplorerView } from '../../views';
import { memberName } from '../../teams/rules';
import { CardLink, DashLink } from './DashLink';
import { DashCard } from './DashCard';
import { FacesSkeleton } from './DashSkeleton';
import { agoWords, PEOPLE_MAX_SHOWN, ROLE_WORDS, type PersonRow } from './dash-model';

export function PeopleCard({
  teamId,
  rows,
  loading,
  now,
  isSelf,
}: {
  teamId: string;
  rows: readonly PersonRow[];
  loading: boolean;
  now: number | null;
  isSelf: (row: PersonRow) => boolean;
}) {
  const shown = rows.slice(0, PEOPLE_MAX_SHOWN);
  const more = rows.length - shown.length;
  const people: ExplorerView = { kind: 'team', id: teamId, tab: 'people' };
  return (
    <DashCard
      id="people"
      title="People"
      count={rows.length > 0 ? rows.length.toLocaleString() : null}
      busy={loading}
      link={<CardLink view={people} label="People" />}
    >
      {loading ? (
        <FacesSkeleton />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {shown.map((row) => (
            <li key={row.member.id} className="min-w-0">
              <PersonLink teamId={teamId} row={row} now={now} self={isSelf(row)} />
            </li>
          ))}
          {more > 0 ? (
            <li className="min-w-0">
              <DashLink
                view={people}
                pick="Dashboard.People"
                className="mt-1 flex h-9 items-center rounded-[10px] px-1.5 text-[13px] font-medium text-brand-700 transition duration-micro hover:bg-slate-50 dark:text-brand-300 dark:hover:bg-slate-700/50"
              >
                {`+${more.toLocaleString()} more`}
              </DashLink>
            </li>
          ) : null}
        </ul>
      )}
    </DashCard>
  );
}

/** What a person is doing, in words: editing an item now, when they were last active, or their role. */
export function doingWords(row: PersonRow, now: number | null): string {
  if (row.last && row.editing) return `Editing ${row.last.title || 'Untitled'}`;
  if (row.last && now) return `Active ${agoWords(row.last.at, now)}`;
  return ROLE_WORDS[row.member.role];
}

const PersonLink = memo(function PersonLink({
  teamId,
  row,
  now,
  self,
}: {
  teamId: string;
  row: PersonRow;
  now: number | null;
  self: boolean;
}) {
  const { member } = row;
  const name = memberName(member, false);
  const doing = doingWords(row, now);
  return (
    <DashLink
      view={{ kind: 'team', id: teamId, tab: 'people', at: member.id }}
      pick="Dashboard.People"
      label={`${name}${self ? ' (you)' : ''}, ${doing}`}
      className="flex h-11 min-w-0 items-center gap-2.5 rounded-[10px] px-1.5 transition duration-micro hover:bg-slate-50 motion-safe:active:scale-[0.99] dark:hover:bg-slate-700/50"
    >
      <span aria-hidden className="relative flex shrink-0">
        <PictureDisc
          pictureUrl={member.picture}
          name={name}
          size={30}
          style={{ backgroundColor: avatarFill(name, member.color) }}
          className="flex shrink-0 text-[11px] font-semibold text-white"
        >
          {personInitials(name, member.email)}
        </PictureDisc>
        <span
          data-presence={row.editing ? 'editing' : 'away'}
          className={`absolute -bottom-px -right-px size-[9px] rounded-full ring-2 ring-white dark:ring-slate-800 ${
            row.editing ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-500'
          }`}
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-1.5 text-[13px] font-medium leading-[18px] text-slate-900 dark:text-slate-100">
          <bdi className="truncate">{name}</bdi>
          {self ? (
            <span className="shrink-0 text-[11.5px] font-normal text-slate-500 dark:text-slate-400">
              You
            </span>
          ) : null}
        </span>
        <span
          className={`truncate text-[11.5px] leading-4 ${
            row.editing
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {doing}
        </span>
      </span>
    </DashLink>
  );
});
