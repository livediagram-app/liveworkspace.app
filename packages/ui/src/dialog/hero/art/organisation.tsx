// Change Organisation's hero art (liveworkspace/docs/specs/003-accounts/organisations.md "Changing a team's
// organisation"): the team dialogs' drawing (team.tsx), people gathered and one welcomed in, the newcomer's badge a small
// building: the team is joining an organisation. The title mark is the organisation's building, the Explorer's
// organisation icon drawn solid: a tower with two windows and a door, a lower wing outlined on either side.
import type { HeroArt } from '../hero-art';
import { teamHeroArt, teamPieces } from './team';

/** A tower, solid, its windows and door cut out, with a wing drawn in outline on either side. */
export const ORGANISATION_GLYPH = (
  <g fill="var(--hero-accent)">
    <path
      fillRule="evenodd"
      d="M6 3.5A1.5 1.5 0 0 1 7.5 2h5A1.5 1.5 0 0 1 14 3.5V18H6ZM8.4 5.2h3.2v1.6H8.4ZM8.4 8.6h3.2v1.6H8.4ZM8.8 18v-2.9a1.2 1.2 0 0 1 2.4 0V18Z"
    />
    <path
      d="M4.2 8.6H3.2a1.4 1.4 0 0 0-1.4 1.4v7.2a.8.8 0 0 0 .8.8h1.6M15.8 6.8h1a1.4 1.4 0 0 1 1.4 1.4v9a.8.8 0 0 1-.8.8h-1.6"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </g>
);

// A small building on the newcomer's badge at (38.5, 8): a tower and its door.
const BUILDING_BADGE = (
  <path
    d="M36.6 10.4V6.3a.7.7 0 0 1 .7-.7h2.4a.7.7 0 0 1 .7.7v4.1M38.5 10.4V9.2"
    fill="none"
    stroke="var(--hero-plate)"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

export const organisationHeroArt: HeroArt = {
  name: 'organisation',
  glyph: ORGANISATION_GLYPH,
  texture: teamHeroArt.texture,
  pieces: teamPieces(BUILDING_BADGE),
};
