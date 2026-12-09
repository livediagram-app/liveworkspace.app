'use client';

import { TourTelemetryProvider } from '@liveworkspace/marketing-site/components/tour/tour-telemetry';
import { INTRO_TELEMETRY } from '@livedocuments/ui';
import type { ReactNode } from 'react';

// The tour's events, in livedocuments's name, for every tour card on the page (liveworkspace/docs/specs/006-media/tours.md
// "Telemetry").
export function IntroTelemetry({ children }: { children: ReactNode }) {
  return <TourTelemetryProvider value={INTRO_TELEMETRY}>{children}</TourTelemetryProvider>;
}
