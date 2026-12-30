import { defineProject } from '@liveworkspace/vitest-config';

// The static build is pure (docs/specs/040-publishing/blueprints/site-build.md): no DOM, no Node, no network.
export default defineProject({});
