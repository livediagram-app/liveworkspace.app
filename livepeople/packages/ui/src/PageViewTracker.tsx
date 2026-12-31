'use client';

import { pageViewPath } from '@livepeople/api-schema';
import { createPageViewTracker } from '@liveworkspace/ui/page-view-tracker';

// One `Page·View·<path>` per path change. Mounted once in each root layout, with that app's own track().
export const { PageViewTracker, reportPageView, resetPageViewTrackerForTests } =
  /* @__PURE__ */ createPageViewTracker(pageViewPath);
