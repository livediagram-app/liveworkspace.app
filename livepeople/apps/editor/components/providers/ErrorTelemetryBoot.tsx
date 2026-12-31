'use client';

import { pageViewPath } from '@livepeople/api-schema';
import { createClientErrorTracking } from '@liveworkspace/telemetry-client';
import {
  errorNameToken,
  errorPageToken,
  errorTypeToken,
} from '@liveworkspace/telemetry/error-tokens';
import { useEffect } from 'react';
import { setApiErrorReporter, setApiWarningReporter } from '@/lib/api/error-report';
import { track } from '@/lib/telemetry';

const install = createClientErrorTracking({
  pageViewPath,
  errorPageToken,
  errorTypeToken,
  errorNameToken,
});

/** Counts what goes wrong on the page and in its requests: the kind of error alone, never a message, address or name. */
export function ErrorTelemetryBoot() {
  useEffect(() => {
    install(track);
    setApiErrorReporter((type) => track('Error', 'Api', type));
    setApiWarningReporter((type) => track('Error', 'Warning', type));
  }, []);
  return null;
}
