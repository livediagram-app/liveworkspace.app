import { createContext, useContext } from 'react';
import type { TelemetrySummary, TelemetryWindowKey } from '@liveworkspace/telemetry';
import { fmtDay } from './chart-utils';
import { methodsBegan, methodsComparable, type MethodsBegan } from './methods-began';

/** When an app's dashboard began to be counted by method, and which windows can be compared with the span before. */
export type MethodsCounted = {
  began: MethodsBegan;
  comparable: Readonly<Record<TelemetryWindowKey, boolean>>;
};

/** Worked out from the summary as the service sent it, before the retired events are dropped. */
export function methodsCounted(summary: TelemetrySummary): MethodsCounted {
  const began = methodsBegan(summary);
  const comparable = (active: TelemetryWindowKey) => methodsComparable(summary, active, began);
  return {
    began,
    comparable: {
      today: comparable('today'),
      last7: comparable('last7'),
      last30: comparable('last30'),
    },
  };
}

const MethodsCountedContext = createContext<MethodsCounted | null>(null);
export const MethodsCountedProvider = MethodsCountedContext.Provider;
export const useMethodsCounted = () => useContext(MethodsCountedContext);

/** The line that says when the count began, or null once every day shown was counted. */
export function methodsBeganNote(began: MethodsBegan): string | null {
  if (began === null) return null;
  return began === 'none'
    ? 'Nothing has been counted this way yet.'
    : `Counted this way since ${fmtDay(began)}, so earlier days have none.`;
}
