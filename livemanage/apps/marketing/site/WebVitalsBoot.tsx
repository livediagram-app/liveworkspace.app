'use client';

import { WebVitalsTracker } from '@livemanage/ui';
import { siteTrack } from '@livemanage/ui/telemetry';

export function WebVitalsBoot() {
  return <WebVitalsTracker track={siteTrack} />;
}
