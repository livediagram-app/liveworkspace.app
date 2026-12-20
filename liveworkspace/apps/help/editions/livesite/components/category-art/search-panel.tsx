import {
  SEARCH_GLYPHS,
  SearchPanelArt as Scene,
} from '@liveworkspace/help-site/art/scenes/search-panel';

// Search Panel: the shared scene (liveworkspace/docs/specs/017-help/help-centre.md "Category art"). "roadmap" finds a site, a tab
// of its screens, a sticky note on a wireframe and the Timeline Rail guide.
export function SearchPanelArt() {
  return (
    <Scene
      query="roadmap"
      groups={[
        {
          heading: 'SITES',
          rows: [{ glyph: SEARCH_GLYPHS.document, title: 'Roadmap site', where: 'Team Space' }],
        },
        {
          heading: 'TABS',
          rows: [{ glyph: SEARCH_GLYPHS.tab, title: 'Roadmap screens', where: 'Roadmap site' }],
        },
        {
          heading: 'ELEMENTS',
          rows: [{ glyph: SEARCH_GLYPHS.sticky, title: 'Roadmap review', where: 'Sticky note' }],
        },
        {
          heading: 'HELP',
          rows: [{ glyph: SEARCH_GLYPHS.help, title: 'Timeline Rail', where: 'Help Centre' }],
        },
      ]}
    />
  );
}
