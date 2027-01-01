// @vitest-environment jsdom
import { describeMenuTileNames } from '@liveworkspace/editor-suites/menu-tile-names-suite';
import { createTable } from '@livedocuments/document';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { TableCellMenu } from '@/components/canvas/TableCellMenu';
import { MarkerTiles } from './context-menu-rows';

// docs/specs/008-canvas/canvas-and-palette.md: every choice drawn as an icon alone has a name.
describeMenuTileNames({
  MarkerTiles,
  TableCellMenu,
  wrapper: ({ children }) => (
    <EditorContext.Provider value={{ activeTab: { elements: [] } } as never}>
      {children}
    </EditorContext.Provider>
  ),
  table: {
    ...createTable(0, 0),
    textAlignX: undefined,
    cellStyles: [[{ alignX: 'center' }]],
  },
});
