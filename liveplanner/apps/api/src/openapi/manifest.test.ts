import { describeManifest } from '@liveworkspace/api-core/testing/manifest-suite';
import { COMPONENT_SCHEMAS } from './schemas.generated';
import { ROUTE_MANIFEST } from './manifest';
import { buildOpenApiProject } from './project';

// The published manifest against this app's dispatch and DTOs (docs/specs/015-api/api-documentation.md).
describeManifest({
  item: 'project',
  COMPONENT_SCHEMAS,
  ROUTE_MANIFEST,
  buildOpenApiItem: buildOpenApiProject,
  app: 'liveplanner',
  src: new URL('..', import.meta.url).href,
  atLeast: {
    segments: [
      'account',
      'ask',
      'card-photo',
      'community',
      'events',
      'folders',
      'form-drafts',
      'forms',
      'images',
      'my-work',
      'participants',
      'plan-ai',
      'plan-drafts',
      'preferences',
      'projects',
      'roadmaps',
      'share',
      'teams',
      'tokens',
      'trash',
      'walkthroughs',
    ],
    writes: 40,
  },
  tabViewQuery: ['only', 'style', 'ref', 'q', 'all'],
});
