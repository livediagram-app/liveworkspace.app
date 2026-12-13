'use client';

// A team's icon that wears its brand kit logo (liveworkspace/docs/specs/003-accounts/brand-kit.md "A team's logo is its
// icon"), with the logo store and picture in their own chunk, kept out of the Explorer's first load
// (004-index/one-explorer.md "Cost and performance"). The team glyph is the first paint and stays until a logo is read;
// a chunk that fails to load keeps the glyph.

import { lazy, Suspense, type ReactNode } from 'react';

export type TeamPictureProps = {
  teamId: string;
  /** `tile`: the sidebar's 24 px tile; `glyph`: the rail's 16 px icon. */
  size: 'tile' | 'glyph';
  current?: boolean;
  /** The team glyph, drawn while the code and logos load and for a team with no logo. */
  fallback: ReactNode;
  /** A span drawn round the logo (not round the fallback). */
  className?: string;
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
