import { describeCatalogues } from '@liveworkspace/api-kit/testing/catalogues-suite';
import { addableKinds } from '@livediagram/edit-operations';
import { expect, it } from 'vitest';
import { handleCatalogues } from './catalogues';
import { makeTestRouteContext } from './test-route-context';

describeCatalogues({
  handleCatalogues,
  makeTestRouteContext,
  template: 'swot',
  outline: /^tab swot "SWOT[^"]*" · \d+ elements/,
  kind: 'sticky',
  format: /^sticky: a sticky/,
  kinds: [...addableKinds(), 'arrow'],
  unknownKinds: ['rectangle'],
  icons: true,
});

it('names its own kinds', () => {
  expect(addableKinds()).toContain('square');
});
