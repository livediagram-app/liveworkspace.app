import { describeManifest } from '@liveworkspace/api-core/testing/manifest-suite';
import { COMPONENT_SCHEMAS } from './schemas.generated';
import { ROUTE_MANIFEST } from './manifest';
import { buildOpenApiDocument } from './document';

// The published manifest against this app's dispatch and DTOs (docs/specs/015-api/api-documentation.md).
describeManifest({
  item: 'document',
  COMPONENT_SCHEMAS,
  ROUTE_MANIFEST,
  buildOpenApiItem: buildOpenApiDocument,
  app: 'livediagram',
  src: new URL('..', import.meta.url).href,
  atLeast: { segments: 15, writes: 40 },
  tabViewQuery: ['only', 'coarse', 'style', 'ref', 'q', 'all'],
  segmentHandlersApart: true,
});
