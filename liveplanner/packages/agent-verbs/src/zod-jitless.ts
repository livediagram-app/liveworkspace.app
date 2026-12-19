// Zod without its fast path's code generation, for the editor's Plan AI (docs/specs/026-plan/blueprints/plan-ai.md
// "The editor"). Each `z.object` probes `new Function('')` as it is built; under the editor's Trusted Types header
// (docs/specs/016-platform/trusted-types.md "Third parties") the probe is refused and reported as a page error even
// though Zod catches it. Imported first by `assist.ts`, so it runs before any of that entry's schemas are built, and
// listed under `sideEffects` in package.json so the bundler keeps it.
import { config } from 'zod';

config({ jitless: true });
