'use client';

import { WebVitalsTracker } from '@livepeople/ui';
import { siteTrack } from '@livepeople/ui/telemetry';

export function WebVitalsBoot() {
  return <WebVitalsTracker track={siteTrack} />;
}
