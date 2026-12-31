'use client';

// The badge at the top of a team's or an organisation's page (liveworkspace/docs/specs/004-index/one-explorer.md "A
// team's page", "An organisation's page"): its square logo when it has one (accounts.md "The team's logo",
// organisations.md "The organisation's logo"), else its initials on its tone. For its admins the badge is a button
// that opens the logo's dialog, with a small picture mark at its corner on hover and focus, so the place the logo
// shows is where it is changed.

import type { ReactNode } from 'react';
import { SquareLogo } from '@liveworkspace/settings-ui/square-logo';
import { Tooltip } from '@liveworkspace/ui';
import { ImageIcon } from '../ui/icons';

/** A space's initials tile: a team's brand, an organisation's slate (also Merge Organisations' rows). */
export const SPACE_TONE = {
  team: 'bg-gradient-to-br from-brand-500 to-brand-700',
  organisation:
    'bg-gradient-to-br from-slate-600 to-slate-800 dark:from-slate-500 dark:to-slate-700',
} as const;

export function SpaceBadge({
  logo,
  initials,
  tone,
  onChange,
  label,
  plain,
}: {
  logo: string | null;
  initials: string;
  tone: keyof typeof SPACE_TONE;
  /** Opens the logo's dialog: an admin's. Null draws the badge alone. */
  onChange: (() => void) | null;
  /** The button's name ("Change Team Logo"). */
  label: string;
  /** What stands where there is no logo, in place of the initials: the reader's own space's disc. */
  plain?: ReactNode;
}) {
  const face = logo ? (
    <SquareLogo src={logo} size={56} data-space-badge-logo="" />
  ) : plain ? (
    plain
  ) : (
    <span
      aria-hidden
      className={`inline-flex size-14 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-sm max-sm:size-12 max-sm:text-lg ${SPACE_TONE[tone]}`}
    >
      {initials}
    </span>
  );
  if (!onChange) return face;
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        data-space-badge=""
        onClick={onChange}
        className="group/badge relative shrink-0 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      >
        {face}
        <span
          aria-hidden
          className="absolute -bottom-1 -right-1 inline-flex size-6 items-center justify-center rounded-full bg-white text-slate-700 opacity-0 shadow-sm ring-1 ring-slate-200 transition-opacity duration-micro group-hover/badge:opacity-100 group-focus-visible/badge:opacity-100 pointer-coarse:opacity-100 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600"
        >
          <ImageIcon size={13} />
        </span>
      </button>
    </Tooltip>
  );
}
