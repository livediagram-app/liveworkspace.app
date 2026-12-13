'use client';

// A team's logo as its icon: its own square logo first (liveworkspace/docs/specs/003-accounts/accounts.md "The team's
// logo"), drawn as the shared SquareLogo, else its brand kit logo (brand-kit.md "A team's logo is its icon"), fitted
// whole in the glyph's square with a 2 px pad, on the ground the logo was made for, so a light-page logo sits on white
// and a dark-page one on near-black in either theme. The theme picks between them in CSS, so switching it needs no
// render. Decorative: the team's name beside it names the row. An organisation's square logo is read from the same
// store (organisations.md "The organisation's logo").

import { useEffect, useSyncExternalStore } from 'react';
import { SquareLogo } from '@liveworkspace/settings-ui/square-logo';
import type { TeamLogos } from '../data/teams';
import { useTeams } from './context';
import { NO_TEAM_LOGOS, teamLogoFor, teamLogoStore, type KeptLogos } from './team-logos';
import type { OrganisationPictureProps, TeamPictureProps } from './lazy-team-logo';

const noSubscribe = () => () => {};
const noLogos = () => NO_TEAM_LOGOS;

/** Every kept logo, read the first time an icon with an id asks. */
function useKeptLogos(id: string): KeptLogos {
  const store = teamLogoStore(useTeams().host);
  const logos = useSyncExternalStore(
    store?.subscribe ?? noSubscribe,
    store?.snapshot ?? noLogos,
    noLogos,
  );
  // Only an icon asks: an Explorer with no team never reads them.
  useEffect(() => {
    if (id) store?.load();
  }, [store, id]);
  return logos;
}

/** A team's logos, read with every other team's the first time any icon asks; null while unread or with none, and for
 *  an empty id (a rail entry that is no team). */
export function useTeamLogo(teamId: string): TeamLogos | null {
  return useKeptLogos(teamId).teams.get(teamId) ?? null;
}

/** An organisation's square logo, from the same read; null while unread or with none. */
export function useOrganisationLogo(organisationId: string): string | null {
  return useKeptLogos(organisationId).organisations.get(organisationId) ?? null;
}

const GROUND = {
  light: 'bg-white',
  dark: 'bg-slate-900',
} as const;

const RING = {
  light: 'ring-1 ring-slate-900/10 dark:ring-white/20',
  dark: 'ring-1 ring-slate-900/20 dark:ring-white/15',
} as const;

const CURRENT_RING = 'ring-2 ring-brand-500 dark:ring-brand-400';

export function TeamLogo({
  logos,
  size,
  current = false,
}: {
  logos: TeamLogos;
  /** `tile`: the sidebar's 24 px tile; `glyph`: the rail's 16 px icon; `list`: a list row's 40 px tile. */
  size: 'tile' | 'glyph' | 'list';
  /** The team's row is the current one: a brand ring in place of the brand fill its glyph tile wears. */
  current?: boolean;
}) {
  if (logos.own) {
    return (
      <SquareLogo
        src={logos.own}
        size={size === 'tile' ? 24 : size === 'list' ? 40 : 16}
        className={`${size === 'glyph' ? '-mx-[1.5px]' : ''} ${current ? CURRENT_RING : ''}`}
        data-team-logo="own"
      />
    );
  }
  const light = teamLogoFor(logos, false);
  const dark = teamLogoFor(logos, true);
  if (!light || !dark) return null;
  const box =
    size === 'tile'
      ? 'size-6 rounded-lg p-0.5'
      : size === 'list'
        ? 'size-10 rounded-xl p-1'
        : // The rail's glyphs are 13 px in a 16 px line; the logo takes the line's square, hung 1.5 px either side so
          // its centre and the label after it line up with the glyphs' (max-w-none: the img reset would cap it at its
          // 13 px box).
          'size-4 max-w-none -mx-[1.5px] rounded-[4px] p-px';
  const img = (pick: { url: string; ground: 'light' | 'dark' }, theme: string) => (
    <img
      src={pick.url}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      data-team-logo={pick.ground}
      className={`shrink-0 object-contain ${box} ${GROUND[pick.ground]} ${current ? CURRENT_RING : RING[pick.ground]} ${theme}`}
    />
  );
  return light.url === dark.url ? (
    img(light, 'block')
  ) : (
    <>
      {img(light, 'block dark:hidden')}
      {img(dark, 'hidden dark:block')}
    </>
  );
}

/** The team's logo when it has one, else `fallback` (the glyph); drawn through lazy-team-logo.tsx's LazyTeamPicture. */
export function TeamPicture({
  teamId,
  size,
  current = false,
  fallback,
  className,
}: TeamPictureProps) {
  const logos = useTeamLogo(teamId);
  if (!logos || !(logos.own || logos.light || logos.dark)) return <>{fallback}</>;
  const logo = <TeamLogo logos={logos} size={size} current={current} />;
  return className ? (
    <span aria-hidden className={className}>
      {logo}
    </span>
  ) : (
    logo
  );
}

/** An organisation's square logo when it has one, else `fallback` (its initials or glyph); drawn through
 *  lazy-team-logo.tsx's LazyOrganisationPicture. `known` is a logo the caller already read (the organisation's page),
 *  drawn until the store answers. */
export function OrganisationPicture({
  organisationId,
  size,
  fallback,
  known,
}: OrganisationPictureProps) {
  const kept = useOrganisationLogo(organisationId);
  const src = kept ?? known ?? null;
  return src ? <SquareLogo src={src} size={size} data-organisation-logo="" /> : <>{fallback}</>;
}
