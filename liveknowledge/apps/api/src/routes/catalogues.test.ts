import { describeCatalogues } from '@liveworkspace/api-kit/testing/catalogues-suite';
import { addableKinds } from '@liveknowledge/edit-operations';
import { expect, it } from 'vitest';
import { handleCatalogues } from './catalogues';
import { makeTestRouteContext } from './test-route-context';

describeCatalogues({
  handleCatalogues,
  makeTestRouteContext,
  template: 'design-doc',
  outline: /^tab design-doc "Design[^"]*" · \d+ elements/,
  kind: 'sticky',
  format: /^sticky: a sticky/,
  kinds: [...addableKinds(), 'arrow'],
  unknownKinds: ['rectangle'],
  icons: true,
});

it('names its own kinds', () => {
  expect(addableKinds()).toContain('square');
});

it('has no slide deck: a knowledgebase holds pages', () => {
  const get = (path: string) => handleCatalogues(makeTestRouteContext('GET', path, {}));
  expect(get('/api/templates/slide-deck').status).toBe(404);
});
