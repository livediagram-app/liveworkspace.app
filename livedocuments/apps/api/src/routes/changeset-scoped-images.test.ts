import { describeChangesetScopedImages } from '@liveworkspace/api-kit/testing/scoped-images-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleDocuments } from './documents';
import { makeTestRouteContext } from './test-route-context';

// A tab-scoped Editor's changeset and the pictures it may place (docs/specs/009-elements/images.md "A tab-scoped writer
// places only its own pictures"): the suite every product's api runs.
describeChangesetScopedImages({
  item: 'document',
  sqliteD1,
  handleItems: handleDocuments,
  makeTestRouteContext,
});
