// The public catalogues (docs/specs/015-api/blueprints/cli.md "Catalogue routes", CLI72): @liveworkspace/api-kit's
// route over this product's templates and element format.

import { createCataloguesRoute } from '@liveworkspace/api-kit/catalogues-route';
import { renderView } from '@liveplanner/project-views';
import { addableKinds, elementFormatText, elementKindsText } from '@liveplanner/edit-operations';
import { buildTemplateTab, templateCatalogue, templateKindOf } from '@liveplanner/templates';
import { json, methodNotAllowed, notFound, textPlain } from '../responses';

export const handleCatalogues = createCataloguesRoute({
  templateCatalogue,
  templateKindOf,
  buildTemplateTab,
  renderOutline: (tab) => renderView({ view: 'outline', door: 'cli' }, tab),
  elementKindsText,
  elementFormatText,
  elementKinds: addableKinds,
  json,
  textPlain,
  notFound,
  methodNotAllowed,
});
