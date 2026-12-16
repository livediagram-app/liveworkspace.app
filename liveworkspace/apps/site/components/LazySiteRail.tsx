'use client';

import { Suspense, lazy } from 'react';

// The page-edge rail (SiteRail) as its own chunk: it is fixed at the right edge and shown only from 1400px wide, so it
// arriving a moment after the page moves nothing, and the front door's first load stays in its budget
// (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits").
const SiteRail = lazy(() => import('./SiteRail').then((m) => ({ default: m.SiteRail })));

export function LazySiteRail({ share }: { share?: boolean }) {
  return (
    <Suspense fallback={null}>
      <SiteRail share={share} />
    </Suspense>
  );
}
