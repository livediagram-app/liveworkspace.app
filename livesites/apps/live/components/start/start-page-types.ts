// The start's page types (docs/specs/007-editor/start-diagramming.md "Page type"): the options of the rail's page
// type switch, All Pages first, then one for each kind of page.
import { lucideGlyph } from '@livesites/ui';
import { lucideAppWindow, lucideLayoutGrid } from '@liveworkspace/icons/lucide';
import type { StartKindOption } from '@liveworkspace/workbench/components/start/StartKindFilter';
import type { StartPageType } from './start-template-items';

export const START_PAGE_TYPES: readonly StartKindOption<StartPageType>[] = [
  {
    id: 'all',
    name: 'All Pages',
    line: 'Every template, whatever kind of page it opens on.',
    icon: lucideGlyph(lucideLayoutGrid, 16),
  },
  {
    id: 'wireframe',
    name: 'Wireframe',
    line: 'A site’s pages, framed in the device they are for.',
    icon: lucideGlyph(lucideAppWindow, 16),
  },
];
