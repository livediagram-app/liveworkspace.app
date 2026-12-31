import { describeManifest } from '@liveworkspace/api-core/testing/manifest-suite';
import { COMPONENT_SCHEMAS } from './schemas.generated';
import { ROUTE_MANIFEST } from './manifest';
import { buildOpenApiSite } from './site';

// The published manifest against this app's dispatch and DTOs (docs/specs/015-api/api-documentation.md).
describeManifest({
  item: 'site',
  COMPONENT_SCHEMAS,
  ROUTE_MANIFEST,
  buildOpenApiItem: buildOpenApiSite,
  app: 'livesites',
  src: new URL('..', import.meta.url).href,
  atLeast: { segments: 12, writes: 40 },
  tabViewQuery: ['all'],
});
