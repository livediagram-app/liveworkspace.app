// The panel's hero art (docs/specs/027-repositories/github-diagrams.md "In the editor"): a line of commits with a branch
// that leaves it and comes back, a lock on the branch: the diagram's change going out and coming home by pull request.
// The title mark is the state's: GitHub's own mark, the lock, the pull request or the warning.
import type { ReactNode } from 'react';
import { HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import { GithubMarkIcon } from '@livediagram/ui';
import { MARK_ICON } from './github-glyphs';

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="30"
    viewBox="4 0 96 30"
    fill="none"
    className={HERO_PLACE.bottomRight}
  >
    <path d="M4 23H100" stroke="var(--hero-mark)" strokeWidth="2" />
    <path
      d="M16 23C28 23 26 8 38 8H62C74 8 72 23 84 23"
      stroke="var(--hero-accent)"
      strokeWidth="2"
    />
    <circle
      cx="16"
      cy="23"
      r="3.5"
      fill="var(--hero-plate)"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
    />
    <rect x="42" y="1" width="16" height="14" rx="4" fill="var(--hero-accent)" />
    <path
      d="M47.6 7.6V6.2a2.4 2.4 0 0 1 4.8 0v1.4M46.8 7.6h6.4v4h-6.4z"
      stroke="var(--hero-plate)"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <circle cx="84" cy="23" r="3.5" fill="var(--hero-accent)" />
  </svg>
);

const art = (name: string, glyph: ReactNode): HeroArt => ({
  name: `github-${name}`,
  glyph: <g color="var(--hero-accent)">{glyph}</g>,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
});

const { lock: Lock, unlock: Unlock, pull: Pull, warning: Warning, problem: Problem } = MARK_ICON;

/** One per title mark, module constants, so the header's band paints once. */
export const GITHUB_ART = {
  github: art('kept', <GithubMarkIcon size={20} />),
  lock: art('lock', <Lock size={20} />),
  unlock: art('unlock', <Unlock size={20} />),
  pull: art('pull', <Pull size={20} />),
  warning: art('warning', <Warning size={20} />),
  problem: art('problem', <Problem size={20} />),
} as const satisfies Record<string, HeroArt>;
