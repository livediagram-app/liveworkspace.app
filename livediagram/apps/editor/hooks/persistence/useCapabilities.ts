'use client';

// Which optional server features are available (@liveworkspace/workbench/hooks/persistence/useCapabilities), from
// this editor's api, with livediagram's own `aiEnabled` (the sticky-note photo reader).
import { createCapabilities } from '@liveworkspace/workbench/hooks/persistence/useCapabilities';
import { apiGetCapabilities } from '@/lib/api-client';

export const useCapabilities = createCapabilities(
  () => apiGetCapabilities(),
  // docs/specs/009-elements/live-status.md "Scope": the Live Status dialog only where the room checks;
  // docs/specs/027-repositories/github-diagrams.md "The App": the GitHub page only where there is an App.
  ['aiEnabled', 'liveStatusEnabled', 'githubEnabled'],
);
