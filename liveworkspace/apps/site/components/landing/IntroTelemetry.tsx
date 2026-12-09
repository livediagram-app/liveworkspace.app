'use client';

import { TourTelemetryProvider } from '@liveworkspace/marketing-site/components/tour/tour-telemetry';
import type { ReactNode } from 'react';
import { INTRO_TELEMETRY_LAZY } from '@/lib/intro-telemetry';

// The front door tour's events, in liveworkspace.app's own name (liveworkspace/docs/specs/006-media/tours.md
// "Telemetry").
export function IntroTelemetry({ children }: { children: ReactNode }) {
  return <TourTelemetryProvider value={INTRO_TELEMETRY_LAZY}>{children}</TourTelemetryProvider>;
}
