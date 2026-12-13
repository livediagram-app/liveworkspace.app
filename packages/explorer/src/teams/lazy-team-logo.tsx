'use client';

// A team's icon that wears its logo, its own square logo (liveworkspace/docs/specs/003-accounts/accounts.md "The
// team's logo") else its brand kit logo (brand-kit.md "A team's logo is its icon"), and an organisation's square logo,
// with the logo store and pictures in their own chunk, kept out of the Explorer's first load
// (004-index/one-explorer.md "Cost and performance"). The glyph or initials are the first paint and stay until a logo
// is read; a chunk that fails to load keeps them.

import { lazy, Suspense, type ReactNode } from 'react';

export type TeamPictureProps = {
  teamId: string;
  /** `tile`: the sidebar's 24 px tile; `glyph`: the rail's 16 px icon; `list`: a list row's 40 px tile. */
  size: 'tile' | 'glyph' | 'list';
  current?: boolean;
  /** The team glyph, drawn while the code and logos load and for a team with no logo. */
  fallback: ReactNode;
  /** A span drawn round the logo (not round the fallback). */
  className?: string;
};

export type OrganisationPictureProps = {
  organisationId: string;
  size: 20 | 24 | 40 | 56;
  /** The initials or glyph, drawn while the code and logos load and for an organisation with no logo. */
  fallback: ReactNode;
  /** A logo the caller already read, drawn until the kept logos answer. */
  known?: string | null;
};

const Picture = lazy(() =>
  import('./TeamLogo').then(
    (m) => ({ default: m.TeamPicture }),
    () => ({ default: ({ fallback }: TeamPictureProps) => <>{fallback}</> }),
  ),
);

export function LazyTeamPicture(props: TeamPictureProps) {
  return (
    <Suspense fallback={props.fallback}>
      <Picture {...props} />
    </Suspense>
  );
}

const OrgPicture = lazy(() =>
  import('./TeamLogo').then(
    (m) => ({ default: m.OrganisationPicture }),
    () => ({
      default: ({ fallback }: OrganisationPictureProps) => <>{fallback}</>,
    }),
  ),
);

/** An organisation's square logo (organisations.md "The organisation's logo"), from the same chunk and store. */
export function LazyOrganisationPicture(props: OrganisationPictureProps) {
  return (
    <Suspense fallback={props.fallback}>
      <OrgPicture {...props} />
    </Suspense>
  );
}
