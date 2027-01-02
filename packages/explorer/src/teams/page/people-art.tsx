'use client';

// The pictures over the People tab's boxes (liveworkspace/docs/specs/004-index/one-explorer.md "A team's page", The
// People tab's cards): a ticket into the space, files on their way into a Drive folder, who is in the space, and a
// guest's space with room round it. Small SVG and CSS, in the theme's own colours, each drawn on a PictureGround, which
// hides it from a screen reader. Nothing here moves.

import { useState } from 'react';
import { BrandGlyph } from '@liveworkspace/brand';
import { SquareLogo } from '@liveworkspace/settings-ui/square-logo';
import { PictureDisc } from '@liveworkspace/ui';
import { avatarFill } from '@liveworkspace/account-menu/initials';
import { initialsOf as personInitials } from '@liveworkspace/model-core/names';
import type { TeamMember } from '../../data/teams';
import { GoogleDriveLogo } from '../../drive/DriveSyncPill';
import { MailIcon, MyWorkIcon, PlusIcon, UserIcon } from '../../ui/icons';
import { siteOf } from '../../words';
import { memberName } from '../rules';
import { initialsOf } from '../team-details';
import { LINK_DAYS, linkDaysLeft } from './people';

// ---------- Invite Link ----------

/** A ticket that lets one person in: the space, the role it gives, and the days it has left. Greyed while it is off. */
export function TicketArt({
  name,
  logo,
  expiresAt,
}: {
  name: string;
  logo: string | null;
  /** When the link ends; null while it is off. */
  expiresAt: number | null;
}) {
  const [now] = useState(() => Date.now());
  const left = expiresAt === null ? 0 : linkDaysLeft(expiresAt, now);
  return (
    <span
      className={`flex h-[74px] w-[237px] max-w-[calc(100%-2rem)] overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-slate-900/10 dark:bg-slate-900 dark:ring-white/15 ${
        expiresAt === null ? 'opacity-60 grayscale' : ''
      }`}
    >
      <span className="flex w-16 shrink-0 items-center justify-center bg-gradient-to-br from-brand-500 to-brand-700 text-base font-bold text-white">
        {logo ? <SquareLogo src={logo} size={40} /> : initialsOf(name)}
      </span>
      <span className="w-0 border-l-[3px] border-dotted border-white dark:border-slate-900" />
      <span className="flex min-w-0 flex-1 flex-col justify-center pl-3 pr-4 text-left">
        <span className="truncate text-[13px] font-semibold leading-[18px] text-slate-900 dark:text-white">
          {name}
        </span>
        <span className="truncate text-xs leading-4 text-slate-600 dark:text-slate-300">
          Joins as a Member
        </span>
        <span className="mt-1.5 flex w-28 max-w-full gap-[3px]">
          {Array.from({ length: LINK_DAYS }, (_, day) => (
            <span
              key={day}
              data-ticket-day={day < left ? 'left' : 'gone'}
              className={`h-1 flex-1 rounded-full ${
                day < left ? 'bg-indigo-500 dark:bg-indigo-400' : 'bg-slate-200 dark:bg-slate-600'
              }`}
            />
          ))}
        </span>
      </span>
    </span>
  );
}

// ---------- Google Drive ----------

const SHEETS = [
  { app: 'livediagram', at: 'left-0 top-1.5 -rotate-[7deg]' },
  { app: 'livedocuments', at: 'left-[52px] top-[7px] rotate-[7deg]' },
  { app: 'liveplanner', at: 'left-[26px] top-0 z-10' },
] as const;

/** Three files, an arrow (broken into a pause while nothing is copied) and a Google Drive folder. */
export function DriveFlowArt({
  stopped,
  ink,
  large = false,
}: {
  stopped: boolean;
  /** The arrow's colour. */
  ink: string;
  /** A size up, on the offer's taller ground. */
  large?: boolean;
}) {
  return (
    <span className={`flex items-center gap-2.5 ${large ? 'scale-[1.12]' : ''}`}>
      <span className="relative h-[62px] w-[96px] shrink-0">
        {SHEETS.map(({ app, at }) => (
          <span
            key={app}
            className={`absolute flex h-[52px] w-[42px] flex-col gap-1 rounded-lg bg-white p-1.5 shadow-md ring-1 ring-slate-900/10 ${at}`}
          >
            <span className="size-[15px]" style={{ color: siteOf(app).accent }}>
              <BrandGlyph className="size-full" />
            </span>
            <span className="h-[3px] w-full rounded bg-slate-200" />
            <span className="h-[3px] w-2/3 rounded bg-slate-200" />
            <span className="h-[3px] w-4/5 rounded bg-slate-200" />
          </span>
        ))}
      </span>
      <svg
        width="46"
        height="20"
        viewBox="0 0 46 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        data-drive-arrow={stopped ? 'stopped' : 'flowing'}
        className={`shrink-0 ${ink}`}
      >
        {stopped ? (
          <>
            <path d="M2 10H16M30 10H44" strokeDasharray="1 5" />
            <path d="M20 5v10M26 5v10" strokeWidth="2.6" />
          </>
        ) : (
          <>
            <path d="M2 10H40" strokeDasharray="1 5" />
            <path d="m36 4 7 6-7 6" />
          </>
        )}
      </svg>
      <span className="relative h-[60px] w-[74px] shrink-0">
        <svg viewBox="0 0 74 60" className="absolute inset-0 size-full drop-shadow-md">
          <path
            d="M2 10a6 6 0 0 1 6-6h17l7 7h34a6 6 0 0 1 6 6v33a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z"
            className="fill-indigo-200"
          />
          <path
            d="M2 21h70v29a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z"
            className="fill-white stroke-slate-900/10"
          />
        </svg>
        <GoogleDriveLogo className="absolute left-1/2 top-[27px] w-[25px] -translate-x-1/2" />
      </span>
    </span>
  );
}

// ---------- Plan ----------

const DISC = 'flex size-[38px] shrink-0 items-center justify-center rounded-full';
const DASHED = `${DISC} border-2 border-dashed border-slate-400 text-slate-500 dark:border-slate-500 dark:text-slate-300`;
/** The most faces before the rest are a number. */
const FACES_MAX = 6;

function Face({ member, className = '' }: { member: TeamMember; className?: string }) {
  const name = memberName(member, false);
  return (
    <PictureDisc
      pictureUrl={member.picture}
      name={name}
      size={38}
      style={{ backgroundColor: avatarFill(name, member.color) }}
      className={`flex shrink-0 text-[13px] font-semibold text-white ring-[3px] ring-white dark:ring-slate-800 ${className}`}
    >
      {personInitials(name, member.email)}
    </PictureDisc>
  );
}

/** Who is in the space. With `places` (Free), one mark a place: a face, an envelope for an open invitation, or empty. */
export function PlacesArt({
  joined,
  invited,
  places,
}: {
  joined: readonly TeamMember[];
  invited: number;
  places: number | null;
}) {
  const taken = joined.length + invited;
  if (places !== null && taken <= places) {
    return (
      <span className="flex flex-wrap justify-center gap-1.5 px-4">
        {joined.map((m) => (
          <Face key={m.id} member={m} />
        ))}
        {Array.from({ length: places - joined.length }, (_, i) => (
          <span key={i} data-place={i < invited ? 'invited' : 'empty'} className={DASHED}>
            {i < invited ? <MailIcon /> : null}
          </span>
        ))}
      </span>
    );
  }
  const shown = joined.slice(0, joined.length > FACES_MAX + 1 ? FACES_MAX : FACES_MAX + 1);
  const more = joined.length - shown.length;
  // Overlapped by less than the ring and the margin round the initials, so the next disc never cuts a letter off.
  return (
    <span className="flex pl-1 pr-4">
      {shown.map((m) => (
        <Face key={m.id} member={m} className="-ml-1" />
      ))}
      {more > 0 ? (
        <span
          className={`${DISC} -ml-1 bg-indigo-600 text-[13px] font-semibold text-white ring-[3px] ring-white dark:ring-slate-800`}
        >
          <span className="text-optical-line">+{more}</span>
        </span>
      ) : null}
    </span>
  );
}

// ---------- A guest ----------

const SEATS = [
  'left-[18px] top-[26px]',
  'left-[218px] top-[22px]',
  'left-[14px] top-[142px]',
] as const;
const SEAT =
  'absolute flex size-12 items-center justify-center rounded-full border-2 [&_svg]:size-5';

/** A guest's space with three people round it and room for one more. */
export function GuestArt({ name }: { name: string }) {
  return (
    <span className="relative block h-[216px] w-[280px] shrink-0">
      <svg viewBox="0 0 280 216" className="absolute inset-0 size-full text-white/50" fill="none">
        <path
          d="M62 60 94 78M222 58 186 78M58 154 94 134M222 156 186 136"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="1 6"
        />
      </svg>
      {SEATS.map((at) => (
        <span key={at} className={`${SEAT} ${at} border-white/60 bg-white/25`}>
          <UserIcon />
        </span>
      ))}
      <span className={`${SEAT} left-[222px] top-[146px] border-dashed border-white/80`}>
        <PlusIcon />
      </span>
      <span className="absolute left-[94px] top-[66px] flex h-[84px] w-[92px] flex-col items-center justify-center gap-1 rounded-2xl bg-white shadow-xl">
        <span className="text-sky-700 [&_svg]:size-8">
          <MyWorkIcon />
        </span>
        <span className="text-[11px] font-semibold text-slate-800">{name}</span>
      </span>
    </span>
  );
}
