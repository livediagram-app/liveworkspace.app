'use client';

import { TourTelemetryProvider } from '@liveworkspace/marketing-site/components/tour/tour-telemetry';
import type { ReactNode } from 'react';
import { INTRO_TELEMETRY } from '@/lib/explorer/telemetry';

// The front door tour's events, in liveworkspace.app's own name (liveworkspace/docs/specs/006-media/tours.md
// "Telemetry").
export function IntroTelemetry({ children }: { children: ReactNode }) {
  return <TourTelemetryProvider value={INTRO_TELEMETRY}>{children}</TourTelemetryProvider>;
}
