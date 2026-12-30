// The public catalogues (docs/specs/015-api/blueprints/cli.md "Catalogue routes", CLI72): @liveworkspace/api-kit's
// route over this product's templates, icons and element format.

import { createCataloguesRoute } from '@liveworkspace/api-kit/catalogues-route';
import { createIconSearch } from '@liveworkspace/api-kit/icon-search-route';
import { renderView } from '@liveknowledge/document-views';
import { addableKinds, elementFormatText, elementKindsText } from '@liveknowledge/edit-operations';
import { buildTemplateTab, templateCatalogue, templateKindOf } from '@liveknowledge/templates';
import { json, methodNotAllowed, notFound, textPlain } from '../responses';

export const handleCatalogues = createCataloguesRoute({
  templateCatalogue,
  templateKindOf,
  buildTemplateTab,
  renderOutline: (tab) => renderView({ view: 'outline', door: 'cli' }, tab),
  elementKindsText,
  elementFormatText,
  elementKinds: () => [...addableKinds(), 'arrow'],
  icons: createIconSearch({ json, notFound }),
  json,
  textPlain,
  notFound,
  methodNotAllowed,
});
