import { describeCatalogues } from '@liveworkspace/api-kit/testing/catalogues-suite';
import { addableKinds } from '@livehuddle/edit-operations';
import { expect, it } from 'vitest';
import { handleCatalogues } from './catalogues';
import { makeTestRouteContext } from './test-route-context';

// No text and no sticky notes (docs/specs/002-project-scope/not-in-livehuddle.md "The Write category").
describeCatalogues({
  handleCatalogues,
  makeTestRouteContext,
  template: 'team-pod',
  outline: /^tab team-pod "Team Pod" · \d+ elements/,
  kind: 'desk',
  format: /^desk: a shape/,
  kinds: [...addableKinds(), 'arrow'],
  unknownKinds: ['rectangle', 'sticky'],
  icons: true,
});

it('names its own kinds', () => {
  expect(addableKinds()).toContain('signpost');
});
