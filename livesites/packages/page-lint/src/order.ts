// The order a report prints in (LN18), shared in `@liveworkspace/diagram-lint`, over this product's codes in the
// spec's table order and their severities.
import { LINT_CODES, LINT_SEVERITIES, LINT_SEVERITY } from '@livesites/api-schema';
import { createSortFindings } from '@liveworkspace/diagram-lint/order';

export const sortFindings = createSortFindings({
  codes: LINT_CODES,
  severities: LINT_SEVERITIES,
  severity: LINT_SEVERITY,
});
