import type { ReactNode } from 'react';
import { Glyph } from '@livesites/ui';

const TILE_GLYPH_PX = 18;

/** The Concept Graphics' glyphs, by the ids the shared Concepts groups list them under (CONCEPTS_GROUPS). */
export const CONCEPT_TILES: readonly { id: string; icon: ReactNode }[] = [
  {
    id: 'concepts:layer-stack',
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <rect x="3" y="3.5" width="18" height="4.5" rx="1.2" />
        <rect x="3" y="9.75" width="18" height="4.5" rx="1.2" />
        <rect x="3" y="16" width="18" height="4.5" rx="1.2" />
      </Glyph>
    ),
  },
  {
    id: 'concepts:pyramid',
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <path d="M12 3 15.4 9H8.6Z" />
        <path d="M7.7 10.6h8.6l2.9 5H4.8Z" />
        <path d="M3.9 17.2h16.2l1.4 3.3h-19Z" />
      </Glyph>
    ),
  },
  {
    id: 'concepts:funnel',
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <path d="M3 4h18l-2.2 4.5H5.2Z" />
        <path d="M6 10.5h12l-2 4H8Z" />
        <path d="M8.8 16.5h6.4l-1.2 3.5h-4Z" />
      </Glyph>
    ),
  },
  {
    id: 'concepts:cycle',
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <circle cx="12" cy="4.5" r="2.3" />
        <circle cx="19.5" cy="12" r="2.3" />
        <circle cx="12" cy="19.5" r="2.3" />
        <circle cx="4.5" cy="12" r="2.3" />
        <path d="M15 5.5a8 8 0 0 1 3.5 3.5M18.5 15a8 8 0 0 1-3.5 3.5M9 18.5A8 8 0 0 1 5.5 15M5.5 9A8 8 0 0 1 9 5.5" />
      </Glyph>
    ),
  },
  {
    id: 'concepts:hub',
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <circle cx="12" cy="12" r="3.2" />
        <circle cx="12" cy="3.5" r="1.8" />
        <circle cx="19.4" cy="16.2" r="1.8" />
        <circle cx="4.6" cy="16.2" r="1.8" />
        <path d="M12 8.8V5.3M14.8 13.6l3 1.7M9.2 13.6l-3 1.7" />
      </Glyph>
    ),
  },
  {
    id: 'concepts:onion',
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="3" />
      </Glyph>
    ),
  },
  {
    id: 'concepts:chevrons',
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <path d="M2 8h5l2.5 4L7 16H2l2.5-4Z" />
        <path d="M9 8h5l2.5 4L14 16H9l2.5-4Z" />
        <path d="M16 8h4.5l2 4-2 4H16l2.5-4Z" />
      </Glyph>
    ),
  },
  {
    id: 'tools:timeline',
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <path d="M2 12h18" />
        <path d="m20 9.5 2.5 2.5-2.5 2.5" />
        <circle cx="5.5" cy="12" r="1.8" fill="currentColor" stroke="none" />
        <circle cx="11" cy="12" r="1.8" fill="currentColor" stroke="none" />
        <circle cx="16.5" cy="12" r="1.8" fill="currentColor" stroke="none" />
        <path d="M5.5 9.5V6M11 14.5V18M16.5 9.5V6" />
      </Glyph>
    ),
  },
];
