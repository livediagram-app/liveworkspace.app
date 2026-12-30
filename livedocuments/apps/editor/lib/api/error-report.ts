// Error telemetry for the api client (docs/specs/017-telemetry/telemetry.md 'Error' category): the editors' one report
// (@liveworkspace/workbench/lib/api/error-report), bound to this api's route labels. It can't import lib/telemetry (an import cycle), so the
// editor's boot registers the reporters.
import { createErrorReport } from '@liveworkspace/workbench/lib/api/error-report';
import { apiRouteLabel } from '@livedocuments/api-schema';

export const {
  markReported,
  setApiErrorReporter,
  reportApiError,
  setApiWarningReporter,
  reportApiWarning,
  reportNoSessionToken,
  reportSaveFailure,
  reportNetworkError,
} = createErrorReport({ apiRouteLabel });
