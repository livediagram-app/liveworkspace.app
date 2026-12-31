'use client';

import { pageViewApp, pageViewPath } from '@livepeople/api-schema';
import { timingType, WEB_VITALS } from '@liveworkspace/api-schema/timing-telemetry';
import { createTiming } from '@liveworkspace/telemetry-client';
import { createPageViewTracker } from '@liveworkspace/ui/page-view-tracker';
import { createWebVitalsReport } from '@liveworkspace/ui/web-vitals';
import dynamic from 'next/dynamic';
import { track } from '../lib/telemetry';

// What a page of livepeople's help reports of itself: one view per page, and how quickly it loaded.
const { PageViewTracker } = /* @__PURE__ */ createPageViewTracker(pageViewPath);

export function PageViewBoot() {
  return <PageViewTracker track={track} />;
}

const REPORT = /* @__PURE__ */ createWebVitalsReport({
  vitals: WEB_VITALS,
  appOf: (pathname) => pageViewApp(pageViewPath(pathname) ?? pathname),
  reportTiming: createTiming(timingType).reportTiming,
});

// Its own chunk: nothing on a page waits for it.
const Reporter = dynamic(
  () => import('@liveworkspace/ui/web-vitals-reporter').then((m) => m.WebVitalsReporter),
  { ssr: false },
);

export function WebVitalsBoot() {
  return <Reporter track={track} report={REPORT} />;
}
