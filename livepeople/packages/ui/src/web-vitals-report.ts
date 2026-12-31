import { pageViewApp, pageViewPath } from '@livepeople/api-schema';
import { WEB_VITALS } from '@liveworkspace/api-schema/timing-telemetry';
import { createWebVitalsReport } from '@liveworkspace/ui/web-vitals';
import { reportTiming } from './telemetry';

export const WEB_VITALS_REPORT = /* @__PURE__ */ createWebVitalsReport({
  vitals: WEB_VITALS,
  appOf: (pathname) => pageViewApp(pageViewPath(pathname) ?? pathname),
  reportTiming,
});
