import { describeCatalogues } from '@liveworkspace/api-kit/testing/catalogues-suite';
import { addableKinds } from '@livedocuments/edit-operations';
import { expect, it } from 'vitest';
import { handleCatalogues } from './catalogues';
import { makeTestRouteContext } from './test-route-context';

describeCatalogues({
  handleCatalogues,
  makeTestRouteContext,
  template: 'slide-deck',
  outline: /^tab slide-deck "Slide[^"]*" · \d+ elements/,
  kind: 'sticky',
  format: /^sticky: a sticky/,
  kinds: [...addableKinds(), 'arrow'],
  unknownKinds: ['rectangle'],
  icons: true,
});

it('names its own kinds', () => {
  expect(addableKinds()).toContain('square');
});
