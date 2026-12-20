import { Glyph, type IconProps } from '@livesite/ui';
import type { ReactElement } from 'react';

// One glyph per feature category (docs/specs/019-marketing/marketing-site.md), shown beside each
// landing beat's name. Drawn on the shared chrome Glyph (16-unit viewBox, stroke
// in currentColor) so they sit with the rest of the site's icons. Each draws
// what the category is ABOUT; category-icons.test.ts pins one per
// LANDING_SECTIONS id, none shared.

type Icon = (props: IconProps) => ReactElement;

const glyph =
  (paths: ReactElement): Icon =>
  ({ size = 14, ...rest }) => (
    <Glyph size={size} {...rest}>
      {paths}
    </Glyph>
  );

export const CATEGORY_ICONS: Record<string, Icon> = {
  // Site pages: a browser window, its address bar over a page.
  pages: glyph(
    <>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <path d="M1.5 5.5h13" />
      <path d="M4.5 8.5h7M4.5 11h4" />
    </>,
  ),
  // Theme Studio: a palette, its wells of colour.
  theme: glyph(
    <>
      <path d="M8 1.75a6.25 6.25 0 1 0 0 12.5c.9 0 1.4-.6 1.4-1.3 0-.9-.8-1.2-.8-2 0-.7.6-1.2 1.3-1.2h1.6a3.25 3.25 0 0 0 3.25-3.25C14.75 3.9 11.75 1.75 8 1.75Z" />
      <circle cx="5" cy="6" r="1" />
      <circle cx="8" cy="4.5" r="1" />
      <circle cx="11" cy="6" r="1" />
      <circle cx="5" cy="9.5" r="1" />
    </>,
  ),
  // The Section Library: a page as a stack of bands, one being added.
  sections: glyph(
    <>
      <rect x="1.5" y="1.5" width="13" height="4" rx="1" />
      <rect x="1.5" y="7" width="13" height="3" rx="1" />
      <path d="M1.5 12.75h4M10.5 12.75h4M8 10.75v4M6 12.75h4" />
    </>,
  ),
  // Connected content: two pieces of work joined by a link.
  connected: glyph(
    <>
      <path d="M6.75 9.25a2.75 2.75 0 0 0 4 .1l2-2a2.8 2.8 0 0 0-4-4l-1 1" />
      <path d="M9.25 6.75a2.75 2.75 0 0 0-4-.1l-2 2a2.8 2.8 0 0 0 4 4l1-1" />
    </>,
  ),
  // Publishing: a globe, the site out on the web.
  publishing: glyph(
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M1.75 8h12.5" />
      <path d="M8 1.75c1.75 1.75 2.6 3.85 2.6 6.25S9.75 12.5 8 14.25C6.25 12.5 5.4 10.4 5.4 8S6.25 3.5 8 1.75Z" />
    </>,
  ),
  // AI: a sparkle and a small one.
  ai: glyph(
    <>
      <path d="M6.5 2.25 7.6 5.4l3.15 1.1-3.15 1.1L6.5 10.75 5.4 7.6 2.25 6.5 5.4 5.4Z" />
      <path d="M12 9.5l.55 1.45L14 11.5l-1.45.55L12 13.5l-.55-1.45L10 11.5l1.45-.55Z" />
    </>,
  ),
  // Collaboration: two people.
  collaboration: glyph(
    <>
      <circle cx="6" cy="5.5" r="2.25" />
      <path d="M2 13.5c.4-2.4 2-3.75 4-3.75s3.6 1.35 4 3.75" />
      <path d="M10.5 3.5a2.25 2.25 0 0 1 0 4.25M11.75 9.9c1.2.5 2 1.7 2.25 3.6" />
    </>,
  ),
};
