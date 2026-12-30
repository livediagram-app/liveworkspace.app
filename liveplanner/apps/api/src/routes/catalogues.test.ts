import { describeCatalogues } from '@liveworkspace/api-kit/testing/catalogues-suite';
import { handleCatalogues } from './catalogues';
import { makeTestRouteContext } from './test-route-context';

describeCatalogues({
  handleCatalogues,
  makeTestRouteContext,
  template: 'kanban',
  outline: /^tab kanban "Kanban Board[^"]*" · \d+ elements?/,
  kind: 'plan-view',
  format: /^plan-view: a Dashboard's metric or chart/,
  kinds: ['plan-board', 'plan-sheet', 'plan-view', 'bar-chart', 'line-chart', 'pie-chart'],
  unknownKinds: ['rectangle', 'sticky', 'arrow'],
  icons: false,
});
