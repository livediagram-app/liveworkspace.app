import { describeManifest } from '@liveworkspace/api-core/testing/manifest-suite';
import { describe, expect, it } from 'vitest';
import { COMPONENT_SCHEMAS } from './schemas.generated';
import { ROUTE_MANIFEST } from './manifest';
import { buildOpenApiDocument } from './document';

// Drift guards for the OpenAPI surface (docs/specs/015-api/api-documentation.md). The worker dispatch is
// segment-based and imperative, so the manifest is the declaration of the
// surface and these tests pin it to reality: a route segment added to the
// dispatch without a manifest entry, a verb a segment's handlers compare
// against, a schema reference that doesn't exist, or a DTO change that wasn't
// regenerated all turn CI red. (method, path-template) parity against the
// running dispatch lives in route-parity.test.ts.

// Every HTTP verb each dispatched segment actually handles, read from the
// route modules the same way dispatchedSegments() reads index.ts: from the
// source, so there is no hand-list to drift.

// The published manifest against this app's dispatch and DTOs (docs/specs/015-api/api-documentation.md).
describeManifest({
  item: 'document',
  COMPONENT_SCHEMAS,
  ROUTE_MANIFEST,
  buildOpenApiItem: buildOpenApiDocument,
  app: 'livehuddle',
  src: new URL('..', import.meta.url).href,
  atLeast: { segments: 13, writes: 40 },
  tabViewQuery: ['only', 'coarse', 'style', 'ref', 'q', 'all'],
  segmentHandlersApart: true,
});

// An empty closed list (TemplateFamily since Work Tracker #507) generates `{}`, any value; the summaries and the
// create body must reference what the API really takes instead (EMPTY_LIST_SCHEMAS in the generator).
describe('a type with an empty closed list', () => {
  it('is published as a described schema, never an empty one', () => {
    for (const [name, schema] of Object.entries(COMPONENT_SCHEMAS)) {
      expect(Object.keys(schema as object), name).not.toHaveLength(0);
    }
    expect(COMPONENT_SCHEMAS.TemplateFamily).toMatchObject({ type: 'string', deprecated: true });
  });
});
