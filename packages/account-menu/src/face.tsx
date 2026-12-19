// What the account control's trigger looks like, shared by the menu (AccountMenu) and the Guest stand-in a
// marketing page shows before the menu's code is wanted (DeferredAccountMenu): one look, so the swap moves nothing.
// Plain markup with no dependencies, so the light entry (`/placeholder`) can carry it.

import type { ReactNode } from 'react';

/** The trigger's box: the avatar then the name and chevron, in a row. The placeholder takes the same box, so the swap moves nothing. */
export const ACCOUNT_TRIGGER_BOX =
  'inline-flex max-w-56 items-center gap-2 py-1 pr-2.5 pl-1 text-sm font-medium whitespace-nowrap';

/** The trigger's own classes: its box as a rounded pill, in the control's palette (palette.ts), which its root sets. */
export const ACCOUNT_TRIGGER_CLASS = `relative touch-target-y cursor-pointer rounded-full text-(--account-ink) transition-colors hover:bg-(--account-raised) ${ACCOUNT_TRIGGER_BOX}`;

/** The room the control keeps for its name, whoever is here: 4rem (AccountReserve). */
export const ACCOUNT_NAME_RESERVE = 'w-16';

/** The name itself: as wide as it is, up to the room kept for it, cut with an ellipsis past it ("Guest" and a first
 *  name sit right against the chevron, never in a gap). */
export const ACCOUNT_NAME_SLOT = 'max-w-16 shrink-0 truncate';

/** The control's one size in every state (liveworkspace/docs/specs/010-site/site.md "The account control while it
 *  loads"): an unseen trigger with the name's full room (the sizer) under the real control, in one grid cell, so the
 *  box is always the sizer's width and the control sits at its right edge, any spare room falling to its left, outside
 *  what is drawn. So "Guest", a short or a long name, and the skeleton all leave the header links where they are, and
 *  nothing gapes inside the control. The sizer carries the same marks as the trigger (`data-account-label`,
 *  `data-chevron`), so a host header that drops them on a narrow screen drops them from the room kept too. */
export function AccountReserve({ children }: { children: ReactNode }) {
  return (
    <div data-account-reserve="" className="grid shrink-0 justify-items-end">
      <span
        aria-hidden
        data-account-sizer=""
        className={`invisible col-start-1 row-start-1 ${ACCOUNT_TRIGGER_BOX}`}
      >
        <span className="size-7 shrink-0" />
        <span data-account-label="" className={`${ACCOUNT_NAME_RESERVE} shrink-0 max-sm:hidden`} />
        <span data-chevron="" className="size-4 shrink-0" />
      </span>
      <div className="col-start-1 row-start-1 flex items-center">{children}</div>
    </div>
  );
}

/** What a screen reader hears while the account loads: one busy status, not an empty button. */
export const ACCOUNT_LOADING_LABEL = 'Loading account';

/** The word a guest's control shows in place of a name. */
export const GUEST_LABEL = 'Guest';

/** A guest's avatar: a person glyph on a neutral disc, never a presence colour, so it never passes for someone. */
export function GuestAvatar({ large = false }: { large?: boolean }) {
  return (
    <span
      aria-hidden
      data-guest-avatar=""
      className={`flex shrink-0 items-center justify-center rounded-full bg-(--account-disc) text-(--account-disc-ink) ring-1 ring-(--account-disc-ring) ring-inset ${
        large ? 'size-10' : 'size-7'
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={large ? 'size-5' : 'size-4'}
      >
        {/* Lucide's user, drawn 0.75 units higher: as drawn its ink sat 0.38px low in the disc, and a header that
            puts the disc on a half pixel took it to 0.88px (optical-alignment.md). */}
        <circle cx="12" cy="7.25" r="4" />
        <path d="M20 20.25a8 8 0 0 0-16 0" />
      </svg>
    </span>
  );
}

/** The chevron as the house icon set draws it (lucide's chevron-down), drawn inline for the light stand-in, which loads no icon set. */
export function ChevronGlyph({
  className,
  'data-chevron': chevron,
}: {
  className?: string;
  'data-chevron'?: string;
}) {
  return (
    <svg
      aria-hidden
      data-chevron={chevron}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
