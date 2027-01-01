'use client';

import dynamic from 'next/dynamic';
import type { TimingTrack } from '@liveworkspace/telemetry-client';

// Its own chunk: nothing on a page waits for it.
const WebVitalsReporter = dynamic(() => import('./WebVitalsReporter'), { ssr: false });

export function WebVitalsTracker({ track }: { track: TimingTrack }) {
  return <WebVitalsReporter track={track} />;
}
