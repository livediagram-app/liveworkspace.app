'use client';

import { createContext, useContext, type ReactNode } from 'react';

// What a tour reports (liveworkspace/docs/specs/006-media/tours.md "Telemetry"), in the name of the app whose page it
// is on. Each app binds these to its own tracker with the events written out (its `Intro` category), so the
// dashboard's scan finds them in that app; this package only says when each happens. Unbound, nothing is sent.
export type TourTelemetry = {
  /** Somebody pressed to watch: a card, or one of the front door's chapters. */
  opened: (from: 'card' | 'chapter') => void;
  /** The video started. */
  played: () => void;
  /** A chapter was jumped to in the player. */
  chapter: () => void;
  /** Watched to the end. */
  ended: () => void;
  /** Shut before the end. */
  closed: () => void;
  /** It could not play. */
  refused: () => void;
};

const NONE: TourTelemetry = {
  opened: () => undefined,
  played: () => undefined,
  chapter: () => undefined,
  ended: () => undefined,
  closed: () => undefined,
  refused: () => undefined,
};

const TourTelemetryContext = createContext<TourTelemetry>(NONE);

export function TourTelemetryProvider({
  value,
  children,
}: {
  value: TourTelemetry;
  children: ReactNode;
}) {
  return <TourTelemetryContext value={value}>{children}</TourTelemetryContext>;
}

export const useTourTelemetry = () => useContext(TourTelemetryContext);
