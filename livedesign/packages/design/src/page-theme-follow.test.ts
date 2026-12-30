import { describe, expect, it } from 'vitest';
import { defaultPageBackground, getBuiltInTheme, pagesOf, type PageFill, type Tab } from './index';
import { withPageBackgroundsFollowingTheme } from './tab-theme-apply';

// docs/specs/007-editor/pages-mode.md "Backgrounds": a page on a fill of the theme's own
// follows a theme change; a colour someone picked stays.
const ocean = getBuiltInTheme('ocean');
const forest = getBuiltInTheme('forest');
const tabOn = (fill: PageFill) =>
  ({
    id: 't',
    name: 'T',
    elements: [
      {
        id: 'h',
        type: 'text',
        x: -300,
        y: -400,
        width: 300,
        height: 40,
        label: 'Hi',
        textColor: '#0f172a',
      },
    ],
    pages: [{ id: 'p', orientation: 'portrait', kind: 'wireframe', background: { fill } }],
  }) as unknown as Tab;
const fillOf = (t: Tab) => pagesOf(t)[0]!.background?.fill;

describe('page backgrounds follow the theme', () => {
  it("moves the default Mist, so a new page's background keeps matching", () => {
    const out = withPageBackgroundsFollowingTheme(
      tabOn(defaultPageBackground(ocean).fill!),
      ocean,
      forest,
    );
    expect(fillOf(out)).toEqual(defaultPageBackground(forest).fill);
  });
});
